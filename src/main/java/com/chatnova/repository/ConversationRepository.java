
package com.chatnova.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

@Repository
public class ConversationRepository {

    private final JdbcTemplate jdbcTemplate;

    public ConversationRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public long create(long userId, String title) {
        String sql = """
            INSERT INTO conversations (user_id, title)
            VALUES (?, ?)
            """;

        jdbcTemplate.update(sql, userId, title);

        return jdbcTemplate.queryForObject(
            "SELECT MAX(id) FROM conversations WHERE user_id = ?",
            Long.class,
            userId
        );
    }

    public List<Map<String, Object>> findByUserId(long userId) {
        String sql = """
            SELECT id, title, created_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
            """;

        return jdbcTemplate.queryForList(sql, userId);
    }

    public boolean belongsToUser(long conversationId, long userId) {
        Integer count = jdbcTemplate.queryForObject(
            """
            SELECT COUNT(*)
            FROM conversations
            WHERE id = ? AND user_id = ?
            """,
            Integer.class,
            conversationId,
            userId
        );

        return count != null && count > 0;
    }
}
