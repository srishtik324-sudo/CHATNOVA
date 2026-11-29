
package com.chatnova.service;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.chatnova.repository.ConversationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

@Service
public class AIService implements ChatService {

    private static final int MAX_HISTORY_TURNS = 6;
    private static final int MAX_OLD_MESSAGE_CHARS = 2500;

    private static final String PRIMARY_MODEL = "gemini-3.8-flash";
    private static final String BACKUP_MODEL = "gemini-3.1-flash-lite";

    private static final String GROQ_MODEL = "openai/gpt-oss-20b";

    private static final int MAX_ATTEMPTS = 2;

    private final ChatMessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final ObjectMapper objectMapper;

    private final RestClient geminiClient;
    private final RestClient groqClient;

    private final String geminiApiKey;
    private final String groqApiKey;

    public AIService(
            ChatMessageRepository messageRepository,
            ConversationRepository conversationRepository,
            ObjectMapper objectMapper) {

        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.objectMapper = objectMapper;

        this.geminiApiKey = System.getenv("GEMINI_API_KEY");
        this.groqApiKey = System.getenv("GROQ_API_KEY");

        SimpleClientHttpRequestFactory geminiFactory =
                new SimpleClientHttpRequestFactory();

        geminiFactory.setConnectTimeout(Duration.ofSeconds(15));
        geminiFactory.setReadTimeout(Duration.ofSeconds(90));

        this.geminiClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com")
                .requestFactory(geminiFactory)
                .build();

        SimpleClientHttpRequestFactory groqFactory =
                new SimpleClientHttpRequestFactory();

        groqFactory.setConnectTimeout(Duration.ofSeconds(15));
        groqFactory.setReadTimeout(Duration.ofSeconds(90));

        this.groqClient = RestClient.builder()
                .baseUrl("https://api.groq.com/openai/v1")
                .requestFactory(groqFactory)
                .build();
    }

    @Override
    public String getResponse(
            long userId,
            long conversationId,
            String message) {

        try {
            if (!conversationRepository.belongsToUser(
                    conversationId, userId)) {

                throw new IllegalArgumentException(
                        "Conversation does not belong to this user.");
            }

            List<ChatMessage> history =
                    messageRepository.findByConversationId(
                            conversationId);

            JsonNode geminiRequest = buildGeminiRequest(
                    history, message);

            String response = callAIWithFallback(geminiRequest);

            if (response == null || response.isBlank()) {
                throw new IllegalStateException(
                        "AI returned an empty response.");
            }

            messageRepository.save(
                    conversationId,
                    new ChatMessage(message, response));

            return response;

        } catch (Exception e) {
            throw new RuntimeException(
                    "CHATNOVA AI failed: " + e.getMessage(), e);
        }
    }

    private JsonNode buildGeminiRequest(
            List<ChatMessage> history,
            String message) {

        var request = objectMapper.createObjectNode();

        var systemInstruction =
                request.putObject("systemInstruction");

        var systemParts =
                systemInstruction.putArray("parts");

        systemParts.addObject().put("text", """
                You are CHATNOVA, a helpful general-purpose AI assistant.

                Help users with programming, C, C++, Java, Python,
                JavaScript, mathematics, science, technology,
                college assignments, exam preparation and general
                knowledge.

                Give accurate, clear and understandable answers.
                Provide complete code when requested.
                Explain step by step when requested.
                Keep simple answers concise.
                Use previous messages only when relevant.
                Never invent facts. If unsure, say so.
                """);

        var contents = request.putArray("contents");

        int startIndex = Math.max(
                0, history.size() - MAX_HISTORY_TURNS);

        for (int i = startIndex; i < history.size(); i++) {

            ChatMessage item = history.get(i);

            var userContent = contents.addObject();
            userContent.put("role", "user");
            userContent.putArray("parts")
                    .addObject()
                    .put("text",
                            limitOldMessage(item.getUserMessage()));

            var modelContent = contents.addObject();
            modelContent.put("role", "model");
            modelContent.putArray("parts")
                    .addObject()
                    .put("text",
                            limitOldMessage(item.getBotResponse()));
        }

        var currentContent = contents.addObject();
        currentContent.put("role", "user");
        currentContent.putArray("parts")
                .addObject()
                .put("text", message);

        var generationConfig =
                request.putObject("generationConfig");

        generationConfig.put("temperature", 0.3);
        generationConfig.put("maxOutputTokens", 800);

        return request;
    }

    private String callAIWithFallback(JsonNode geminiRequest) {

        Exception geminiError;

        if (geminiApiKey != null && !geminiApiKey.isBlank()) {

            try {
                System.out.println("Trying Gemini primary model.");

                return callGeminiWithFallback(geminiRequest);

            } catch (Exception e) {
                geminiError = e;

                System.out.println(
                        "Gemini unavailable. Switching to Groq.");
            }

        } else {
            geminiError = new IllegalStateException(
                    "GEMINI_API_KEY is not configured.");
        }

        if (groqApiKey == null || groqApiKey.isBlank()) {
            throw new IllegalStateException(
                    "Gemini is unavailable and GROQ_API_KEY "
                            + "is not configured.",
                    geminiError);
        }

        try {
            System.out.println("Trying Groq backup model: " + GROQ_MODEL);

            return callGroq(geminiRequest);

        } catch (Exception groqError) {

            groqError.addSuppressed(geminiError);

            throw new IllegalStateException(
                    "Both Gemini and Groq are currently unavailable. "
                            + "Please try again later.",
                    groqError);
        }
    }

    private String callGeminiWithFallback(JsonNode request) {

        try {
            System.out.println(
                    "Trying primary model: " + PRIMARY_MODEL);

            return callGeminiModel(PRIMARY_MODEL, request);

        } catch (GeminiTemporaryException primaryError) {

            System.out.println(
                    "Primary model unavailable. Switching to backup: "
                            + BACKUP_MODEL);

            try {
                return callGeminiModel(BACKUP_MODEL, request);

            } catch (Exception backupError) {

                backupError.addSuppressed(primaryError);

                throw new IllegalStateException(
                        "Both Gemini models are unavailable.",
                        backupError);
            }
        }
    }

    private String callGeminiModel(
            String model,
            JsonNode request) {

        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {

            try {
                String result = geminiClient.post()
                        .uri("/v1beta/models/" + model
                                + ":generateContent")
                        .header("x-goog-api-key", geminiApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(request)
                        .exchange((req, res) -> {

                            byte[] bytes =
                                    res.getBody().readAllBytes();

                            String body = new String(
                                    bytes, StandardCharsets.UTF_8);

                            int status = res.getStatusCode().value();

                            if (status < 200 || status >= 300) {
                                throw new GeminiHttpException(
                                        status, body);
                            }

                            return body;
                        });

                // FIX: Extract only the actual AI answer from Gemini JSON.
                return extractGeminiText(result);

            } catch (GeminiHttpException e) {

                boolean temporary =
                        e.status == 429 ||
                        e.status == 500 ||
                        e.status == 502 ||
                        e.status == 503 ||
                        e.status == 504;

                if (!temporary) {
                    throw e;
                }

                if (attempt == MAX_ATTEMPTS) {
                    throw new GeminiTemporaryException(
                            model + " failed with HTTP " + e.status, e);
                }

                waitBeforeRetry(attempt);

            } catch (ResourceAccessException e) {

                if (attempt == MAX_ATTEMPTS) {
                    throw new GeminiTemporaryException(
                            model + " connection timed out.", e);
                }

                waitBeforeRetry(attempt);
            }
        }

        throw new GeminiTemporaryException(
                model + " failed after retries.");
    }

    // Extract plain answer text from Gemini API JSON response.
    private String extractGeminiText(String responseBody) {

        try {
            JsonNode json = objectMapper.readTree(responseBody);

            if (json.has("error")) {
                throw new IllegalStateException(
                        "Gemini API error: " +
                        json.path("error").path("message").asText()
                );
            }

            JsonNode parts = json
                    .path("candidates")
                    .path(0)
                    .path("content")
                    .path("parts");

            if (!parts.isArray()) {
                throw new IllegalStateException(
                        "Gemini response did not contain answer text."
                );
            }

            StringBuilder answer = new StringBuilder();

            for (JsonNode part : parts) {

                if (part.has("text")) {

                    String text = part.path("text").asText("");

                    if (!text.isBlank()) {

                        if (answer.length() > 0) {
                            answer.append("\n");
                        }

                        answer.append(text);
                    }
                }
            }

            String result = answer.toString().trim();

            if (result.isBlank()) {
                throw new IllegalStateException(
                        "Gemini returned an empty answer."
                );
            }

            // Clean malformed HTML entities in AI-generated text.
            result = result.replaceAll(
                    "(?i)\\\\&#x6e;",
                    "\n"
            );

            result = result.replaceAll(
                    "(?i)&#x20;",
                    " "
            );

            return result;

        } catch (Exception e) {

            throw new IllegalStateException(
                    "Could not extract Gemini answer: " + e.getMessage(),
                    e
            );
        }
    }

    private String callGroq(JsonNode geminiRequest) {

        var groqRequest = objectMapper.createObjectNode();

        groqRequest.put("model", GROQ_MODEL);
        groqRequest.put("max_completion_tokens", 1200);

        var messages = groqRequest.putArray("messages");

        String systemText = geminiRequest
                .path("systemInstruction")
                .path("parts")
                .path(0)
                .path("text")
                .asText("");

        messages.addObject()
                .put("role", "system")
                .put("content", systemText);

        JsonNode contents = geminiRequest.path("contents");

        if (contents.isArray()) {

            for (JsonNode content : contents) {

                String originalRole =
                        content.path("role").asText("user");

                String role = originalRole.equals("model")
                        ? "assistant"
                        : "user";

                StringBuilder text = new StringBuilder();

                JsonNode parts = content.path("parts");

                if (parts.isArray()) {
                    for (JsonNode part : parts) {
                        String partText =
                                part.path("text").asText("");

                        if (!partText.isBlank()) {
                            if (text.length() > 0) {
                                text.append("\n");
                            }
                            text.append(partText);
                        }
                    }
                }

                messages.addObject()
                        .put("role", role)
                        .put("content", text.toString());
            }
        }

        String result = groqClient.post()
                .uri("/chat/completions")
                .header("Authorization", "Bearer " + groqApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(groqRequest)
                .exchange((req, res) -> {

                    byte[] bytes =
                            res.getBody().readAllBytes();

                    String body = new String(
                            bytes, StandardCharsets.UTF_8);

                    int status = res.getStatusCode().value();

                    if (status < 200 || status >= 300) {
                        throw new GroqHttpException(status, body);
                    }

                    return body;
                });

        try {
            JsonNode json = objectMapper.readTree(result);

            String response = json.path("choices")
                    .path(0)
                    .path("message")
                    .path("content")
                    .asText("")
                    .trim();

            if (response.isBlank()) {
                throw new IllegalStateException(
                        "Groq returned an empty response.");
            }

            return response;

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Could not read Groq response.", e);
        }
    }

    private void waitBeforeRetry(int attempt) {

        try {
            Thread.sleep(1000L * attempt);

        } catch (InterruptedException e) {

            Thread.currentThread().interrupt();

            throw new IllegalStateException(
                    "AI retry interrupted.", e);
        }
    }

    private String limitOldMessage(String content) {

        if (content == null) {
            return "";
        }

        if (content.length() > MAX_OLD_MESSAGE_CHARS) {
            return content.substring(0, MAX_OLD_MESSAGE_CHARS)
                    + "\n[Older message shortened]";
        }

        return content;
    }

    private static class GeminiHttpException
            extends RuntimeException {

        private final int status;

        GeminiHttpException(int status, String body) {
            super("Gemini HTTP " + status + ": " + body);
            this.status = status;
        }
    }

    private static class GeminiTemporaryException
            extends RuntimeException {

        GeminiTemporaryException(String message) {
            super(message);
        }

        GeminiTemporaryException(
                String message, Throwable cause) {
            super(message, cause);
        }
    }

    private static class GroqHttpException
            extends RuntimeException {

        private final int status;

        GroqHttpException(int status, String body) {
            super("Groq HTTP " + status + ": " + body);
            this.status = status;
        }
    }
}
