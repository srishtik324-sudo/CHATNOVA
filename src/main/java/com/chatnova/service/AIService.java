
package com.chatnova.service;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.chatnova.repository.ConversationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;

@Service
public class AIService implements ChatService {

    private static final int MAX_HISTORY_TURNS = 6;
    private static final int MAX_OLD_MESSAGE_CHARS = 2500;
    private static final String MODEL = "gemini-2.5-flash";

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
        requestFactory.setReadTimeout(Duration.ofSeconds(120));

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

            // System instructions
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

            // Previous conversation history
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

            // Current user message
            var currentContent = contents.addObject();
            currentContent.put("role", "user");
            currentContent.putArray("parts")
                    .addObject()
                    .put("text", message);

            // Generation settings
            var generationConfig =
                    request.putObject("generationConfig");

            generationConfig.put("temperature", 0.3);
            generationConfig.put("maxOutputTokens", 800);

            // Call Gemini API
            String result = restClient.post()
                    .uri("/v1beta/models/" + MODEL + ":generateContent")
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(String.class);

            // Read Gemini response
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

            // Save conversation in database
            messageRepository.save(
                    conversationId,
                    new ChatMessage(message, response));

            return response;

        } catch (Exception e) {
            throw new RuntimeException(
                    "Gemini AI failed: " + e.getMessage(), e);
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
