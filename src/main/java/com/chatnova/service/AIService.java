
package com.chatnova.service;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.chatnova.repository.ConversationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;

@Service
public class AIService implements ChatService {

    private static final int MAX_HISTORY_TURNS = 6;
    private static final int MAX_OLD_MESSAGE_CHARS = 2500;

    private final ChatMessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public AIService(
            ChatMessageRepository messageRepository,
            ConversationRepository conversationRepository,
            ObjectMapper objectMapper) {

        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.objectMapper = objectMapper;

        SimpleClientHttpRequestFactory requestFactory =
                new SimpleClientHttpRequestFactory();

        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofSeconds(180));

        this.restClient = RestClient.builder()
                .baseUrl("http://localhost:11434")
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public String getResponse(
            long userId,
            long conversationId,
            String message) {

        try {
            // Check conversation ownership
            if (!conversationRepository.belongsToUser(
                    conversationId, userId)) {
                throw new IllegalArgumentException(
                        "Conversation does not belong to this user.");
            }

            // Load previous conversation messages
            List<ChatMessage> history =
                    messageRepository.findByConversationId(
                            conversationId);

            var request = objectMapper.createObjectNode();

            request.put("model", "llama3.2");
            request.put("stream", false);

            // AI generation settings
            var options = request.putObject("options");
            options.put("temperature", 0.3);
            options.put("num_predict", 800);
            options.put("num_ctx", 8192);

            var messages = request.putArray("messages");

            // System instructions
            var systemMessage = messages.addObject();
            systemMessage.put("role", "system");

            systemMessage.put("content", """
                    You are CHATNOVA, a helpful and intelligent
                    general-purpose AI assistant.

                    You help users with:
                    - C, C++, Java, Python and JavaScript.
                    - Programming and debugging.
                    - Data Structures and Algorithms.
                    - Mathematics and logical reasoning.
                    - Science and technology.
                    - College assignments and exam preparation.
                    - General knowledge and everyday questions.

                    Follow these instructions:

                    1. Answer the user's latest question directly.
                    2. Do not refuse harmless educational questions.
                    3. Provide complete and working code when requested.
                    4. Explain code step by step when requested.
                    5. Include sample output for programming examples.
                    6. Solve mathematical problems accurately.
                    7. Use simple and understandable language.
                    8. Keep simple answers concise.
                    9. Use previous messages only when relevant.
                    10. Do not mix information from different chats.
                    11. Never invent facts about the user.
                    12. If unsure, clearly say so.

                    Be friendly, accurate and helpful.
                    """);

            // Keep only the latest six conversation turns
            int startIndex = Math.max(
                    0, history.size() - MAX_HISTORY_TURNS);

            for (int i = startIndex; i < history.size(); i++) {

                ChatMessage item = history.get(i);

                var userMessage = messages.addObject();
                userMessage.put("role", "user");
                userMessage.put(
                        "content",
                        limitOldMessage(item.getUserMessage()));

                var assistantMessage = messages.addObject();
                assistantMessage.put("role", "assistant");
                assistantMessage.put(
                        "content",
                        limitOldMessage(item.getBotResponse()));
            }

            // Add current user message without truncation
            var currentMessage = messages.addObject();
            currentMessage.put("role", "user");
            currentMessage.put("content", message);

            // Send request to Ollama
            String result = restClient.post()
                    .uri("/api/chat")
                    .header("Content-Type", "application/json")
                    .body(request.toString())
                    .retrieve()
                    .body(String.class);

            // Read AI response
            JsonNode json = objectMapper.readTree(result);

            String response = json.path("message")
                    .path("content")
                    .asText("")
                    .trim();

            if (response.isBlank()) {
                throw new IllegalStateException(
                        "Ollama returned an empty response.");
            }

            // Save conversation
            messageRepository.save(
                    conversationId,
                    new ChatMessage(message, response));

            return response;

        } catch (Exception e) {
            throw new RuntimeException(
                    "Local AI failed: " + e.getMessage(), e);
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
