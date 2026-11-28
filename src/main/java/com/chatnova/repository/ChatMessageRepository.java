
package com.chatnova.repository;

import com.chatnova.model.ChatMessage;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class ChatMessageRepository {

    private final JdbcTemplate jdbcTemplate;

    public ChatMessageRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public int save(long conversationId, ChatMessage message) {
        String sql = """
            INSERT INTO chat_messages
                (conversation_id, user_message, bot_response)
            VALUES (?, ?, ?)
            """;

        return jdbcTemplate.update(
            sql,
            conversationId,
            message.getUserMessage(),
            message.getBotResponse()
        );
    }

    public int deleteByConversationId(long conversationId) {
        String sql = """
            DELETE FROM chat_messages
            WHERE conversation_id = ?
            """;

        return jdbcTemplate.update(sql, conversationId);
    }

    public List<ChatMessage> findByConversationId(long conversationId) {
        String sql = """
            SELECT id, user_message, bot_response
            FROM chat_messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            ChatMessage message = new ChatMessage(
                rs.getString("user_message"),
                rs.getString("bot_response")
            );

            message.setId(rs.getInt("id"));
            return message;
        }, conversationId);
    }
}
