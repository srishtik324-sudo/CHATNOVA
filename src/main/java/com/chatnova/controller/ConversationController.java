
package com.chatnova.controller;

import com.chatnova.model.ChatMessage;
import com.chatnova.repository.ChatMessageRepository;
import com.chatnova.repository.ConversationRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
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

    // Create a conversation for the logged-in user.
    @PostMapping
    public ResponseEntity<?> createConversation(
            @RequestBody(required = false) Map<String, Object> request,
            HttpSession session) {

        Object userIdObject = session.getAttribute("userId");

        if (!(userIdObject instanceof Number)) {
            return ResponseEntity.status(401)
                    .body(Map.of("error", "Please log in first."));
        }

        long userId = ((Number) userIdObject).longValue();

        String title = "New Chat";

        if (request != null && request.get("title") instanceof String) {
            title = makeTitle((String) request.get("title"));
        }

        long conversationId =
                conversationRepository.create(userId, title);

        return ResponseEntity.ok(
                Map.of(
                        "id", conversationId,
                        "title", title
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

    // Update a conversation title, checking ownership first.
    @PutMapping("/{conversationId}/title")
    public ResponseEntity<?> updateConversationTitle(
            @PathVariable long conversationId,
            @RequestBody Map<String, Object> request,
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

        Object titleObject = request.get("title");

        if (!(titleObject instanceof String)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "A valid title is required."));
        }

        String title = makeTitle((String) titleObject);

        conversationRepository.updateTitle(
                conversationId, userId, title
        );

        return ResponseEntity.ok(
                Map.of(
                        "id", conversationId,
                        "title", title
                )
        );
    }
// Clear messages but keep the conversation in history.
@DeleteMapping("/{conversationId}/messages")
@Transactional
public ResponseEntity<?> clearConversation(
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

    chatMessageRepository.deleteByConversationId(conversationId);

    return ResponseEntity.ok(
            Map.of("message", "Chat cleared successfully.")
    );
}
    // Delete a conversation only when it belongs to the logged-in user.
    @DeleteMapping("/{conversationId}")
    @Transactional
    public ResponseEntity<?> deleteConversation(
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

        chatMessageRepository.deleteByConversationId(conversationId);
        conversationRepository.delete(conversationId, userId);

        return ResponseEntity.ok(
                Map.of("message", "Conversation deleted.")
        );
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

    // Keep sidebar titles short and readable.
    private String makeTitle(String value) {
        if (value == null || value.isBlank()) {
            return "New Chat";
        }

        String cleaned = value.trim().replaceAll("\\s+", " ");

        if (cleaned.length() > 45) {
            return cleaned.substring(0, 42).trim() + "...";
        }

        return cleaned;
    }
}
