package com.chatnova.service;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;

@Service
public class AIService implements ChatService {

    private final ChatMessageRepository repository;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public AIService(
            ChatMessageRepository repository,
            ObjectMapper objectMapper) {

        this.repository = repository;
        this.objectMapper = objectMapper;

        this.restClient = RestClient.builder()
                .baseUrl("http://localhost:11434")
                .build();
    }

    @Override
    public String getResponse(long conversationId, String message) {
        try {
            // Load previous messages from this conversation.
            List<ChatMessage> history =
                    repository.findByConversationId(conversationId);

            StringBuilder prompt = new StringBuilder();

            prompt.append(
                    "You are CHATNOVA, a helpful AI assistant. "
                    + "Answer clearly and naturally.\n\n"
            );

            for (ChatMessage item : history) {
                prompt.append("User: ")
                        .append(item.getUserMessage())
                        .append("\n");

                prompt.append("CHATNOVA: ")
                        .append(item.getBotResponse())
                        .append("\n\n");
            }

            prompt.append("User: ")
                    .append(message)
                    .append("\nCHATNOVA: ");

            String requestJson = objectMapper.createObjectNode()
                    .put("model", "llama3.2")
                    .put("prompt", prompt.toString())
                    .put("stream", false)
                    .toString();

            String result = restClient.post()
                    .uri("/api/generate")
                    .header("Content-Type", "application/json")
                    .body(requestJson)
                    .retrieve()
                    .body(String.class);

            JsonNode json = objectMapper.readTree(result);
            String response = json.path("response").asText("");

            if (response.isBlank()) {
                throw new IllegalStateException(
                        "Ollama returned an empty response"
                );
            }

            // Save the new exchange in the selected conversation.
            repository.save(
                    conversationId,
                    new ChatMessage(message, response)
            );

            return response;

        } catch (Exception e) {
            throw new RuntimeException(
                    "Local AI failed: " + e.getMessage(), e
            );
        }
    }
}