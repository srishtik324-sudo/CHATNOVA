
package com.chatnova.controller;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.chatnova.repository.ConversationRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;

    public ConversationController(
            ConversationRepository conversationRepository,
            ChatMessageRepository chatMessageRepository) {

        this.conversationRepository = conversationRepository;
        this.chatMessageRepository = chatMessageRepository;
    }

    // Create a new conversation for the logged-in user.
    @PostMapping
    public ResponseEntity<?> createConversation(HttpSession session) {

        Object userIdObject = session.getAttribute("userId");

        if (!(userIdObject instanceof Number)) {
            return ResponseEntity.status(401)
                    .body(Map.of("error", "Please log in first."));
        }

        long userId = ((Number) userIdObject).longValue();

        long conversationId =
                conversationRepository.create(userId, "New Chat");

        return ResponseEntity.ok(
                Map.of(
                        "id", conversationId,
                        "title", "New Chat"
                )
        );
    }

    // Return only the logged-in user's conversations.
    @GetMapping
    public ResponseEntity<?> getConversations(HttpSession session) {

        Object userIdObject = session.getAttribute("userId");

        if (!(userIdObject instanceof Number)) {
            return ResponseEntity.status(401)
                    .body(Map.of("error", "Please log in first."));
        }

        long userId = ((Number) userIdObject).longValue();

        List<Map<String, Object>> conversations =
                conversationRepository.findByUserId(userId);

        return ResponseEntity.ok(conversations);
    }

    // Load messages from a conversation owned by the logged-in user.
    @GetMapping("/{conversationId}/messages")
    public ResponseEntity<?> getMessages(
            @PathVariable long conversationId,
            HttpSession session) {

        Object userIdObject = session.getAttribute("userId");

        if (!(userIdObject instanceof Number)) {
            return ResponseEntity.status(401)
                    .body(Map.of("error", "Please log in first."));
        }

        long userId = ((Number) userIdObject).longValue();

        if (!conversationRepository.belongsToUser(
                conversationId, userId)) {

            return ResponseEntity.status(403)
                    .body(Map.of(
                            "error",
                            "You cannot access this conversation."
                    ));
        }

        List<ChatMessage> messages =
                chatMessageRepository.findByConversationId(
                        conversationId
                );

        return ResponseEntity.ok(messages);
    }
}
