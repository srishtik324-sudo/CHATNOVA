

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

    private static final String PRIMARY_MODEL =
            "gemini-3.8-flash";

    private static final String BACKUP_MODEL =
            "gemini-3.1-flash-lite";

    private static final int MAX_ATTEMPTS = 2;

    private final ChatMessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final String apiKey;

    public AIService(
            ChatMessageRepository messageRepository,
            ConversationRepository conversationRepository,
            ObjectMapper objectMapper) {

        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.objectMapper = objectMapper;
        this.apiKey = System.getenv("GEMINI_API_KEY");

        SimpleClientHttpRequestFactory requestFactory =
                new SimpleClientHttpRequestFactory();

        requestFactory.setConnectTimeout(Duration.ofSeconds(15));
        requestFactory.setReadTimeout(Duration.ofSeconds(90));

        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com")
                .requestFactory(requestFactory)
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

            if (apiKey == null || apiKey.isBlank()) {
                throw new IllegalStateException(
                        "GEMINI_API_KEY is not configured.");
            }

            List<ChatMessage> history =
                    messageRepository.findByConversationId(
                            conversationId);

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

            String result = callGeminiWithFallback(request);

            JsonNode json = objectMapper.readTree(result);

            JsonNode parts = json.path("candidates")
                    .path(0)
                    .path("content")
                    .path("parts");

            StringBuilder responseBuilder = new StringBuilder();

            if (parts.isArray()) {
                for (JsonNode part : parts) {
                    String text = part.path("text").asText("");

                    if (!text.isBlank()) {
                        responseBuilder.append(text);
                    }
                }
            }

            String response = responseBuilder.toString().trim();

            if (response.isBlank()) {
                throw new IllegalStateException(
                        "Gemini returned an empty response.");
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

    private String callGeminiWithFallback(JsonNode request) {

        try {
            System.out.println(
                    "Trying primary model: " + PRIMARY_MODEL);

            return callModelWithRetry(PRIMARY_MODEL, request);

        } catch (GeminiTemporaryException primaryError) {

            System.out.println(
                    "Primary model unavailable. Switching to backup: "
                            + BACKUP_MODEL);

            try {
                return callModelWithRetry(BACKUP_MODEL, request);

            } catch (Exception backupError) {

                backupError.addSuppressed(primaryError);

                throw new IllegalStateException(
                        "Both Gemini models are temporarily unavailable. "
                                + "Please try again later.",
                        backupError);
            }
        }
    }

    private String callModelWithRetry(
            String model,
            JsonNode request) {

        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {

            try {
                return restClient.post()
                        .uri("/v1beta/models/" + model
                                + ":generateContent")
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(request)
                        .exchange((req, res) -> {

                            byte[] bytes = res.getBody().readAllBytes();

                            String responseBody = new String(
                                    bytes, StandardCharsets.UTF_8);

                            int status = res.getStatusCode().value();

                            if (status < 200 || status >= 300) {
                                throw new GeminiHttpException(
                                        status, responseBody);
                            }

                            return responseBody;
                        });

            } catch (GeminiHttpException e) {

                boolean temporaryError =
                        e.status == 429 ||
                        e.status == 500 ||
                        e.status == 502 ||
                        e.status == 503 ||
                        e.status == 504;

                if (!temporaryError) {
                    throw e;
                }

                if (attempt == MAX_ATTEMPTS) {
                    throw new GeminiTemporaryException(
                            model + " failed with HTTP "
                                    + e.status, e);
                }

                System.out.println(
                        model + " temporary HTTP error. Retry "
                                + (attempt + 1));

                waitBeforeRetry(attempt);

            } catch (ResourceAccessException e) {

                if (attempt == MAX_ATTEMPTS) {
                    throw new GeminiTemporaryException(
                            model + " connection timed out.", e);
                }

                System.out.println(
                        model + " connection timeout. Retry "
                                + (attempt + 1));

                waitBeforeRetry(attempt);
            }
        }

        throw new GeminiTemporaryException(
                model + " failed after retries.");
    }

    private void waitBeforeRetry(int attempt) {

        try {
            Thread.sleep(1000L * attempt);

        } catch (InterruptedException e) {

            Thread.currentThread().interrupt();

            throw new IllegalStateException(
                    "Gemini retry interrupted.", e);
        }
    }

    private static class GeminiHttpException
            extends RuntimeException {

        private final int status;

        GeminiHttpException(int status, String responseBody) {
            super("Gemini HTTP " + status + ": " + responseBody);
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
}
