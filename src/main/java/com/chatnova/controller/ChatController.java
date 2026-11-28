
package com.chatnova.controller;

import com.chatnova.repository.ConversationRepository;
import com.chatnova.service.ChatService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ChatController {

    private final ChatService chatService;
    private final ConversationRepository conversationRepository;

    public ChatController(
            ChatService chatService,
            ConversationRepository conversationRepository) {

        this.chatService = chatService;
        this.conversationRepository = conversationRepository;
    }

    @PostMapping("/chat")
    public ResponseEntity<?> chat(
            @RequestBody Map<String, Object> request,
            HttpSession session) {

        Object userIdObject = session.getAttribute("userId");

        if (!(userIdObject instanceof Number)) {
            return ResponseEntity.status(401)
                    .body(Map.of("error", "Please log in first."));
        }

        long userId = ((Number) userIdObject).longValue();

        Object messageObject = request.get("message");
        Object conversationIdObject = request.get("conversationId");

        if (!(messageObject instanceof String)
                || ((String) messageObject).isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Please enter a message."));
        }

        if (!(conversationIdObject instanceof Number)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error",
                            "A valid conversation ID is required."));
        }

        String message = ((String) messageObject).trim();
        long conversationId =
                ((Number) conversationIdObject).longValue();

        if (!conversationRepository.belongsToUser(
                conversationId, userId)) {
            return ResponseEntity.status(403)
                    .body(Map.of("error",
                            "You cannot access this conversation."));
        }

        try {
            String reply = chatService.getResponse(
                    userId, conversationId, message);

            return ResponseEntity.ok(
                    Map.of(
                            "reply", reply,
                            "conversationId", conversationId
                    )
            );

        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of(
                            "error",
                            "AI response failed. Please check that Ollama is running."
                    ));
        }
    }
}
