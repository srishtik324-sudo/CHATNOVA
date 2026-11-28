
package com.chatnova.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;
import java.util.Map;

@Repository
public class ConversationRepository {

    private final JdbcTemplate jdbcTemplate;

    public ConversationRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // Create a conversation and safely return its generated ID
    public long create(long userId, String title) {

        String sql = """
            INSERT INTO conversations (user_id, title)
            VALUES (?, ?)
            """;

        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                sql,
                Statement.RETURN_GENERATED_KEYS
            );

            ps.setLong(1, userId);
            ps.setString(2, title);

            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();

        if (key == null) {
            throw new IllegalStateException(
                "Failed to generate conversation ID."
            );
        }

        return key.longValue();
    }

    // Get all conversations belonging to a user
    public List<Map<String, Object>> findByUserId(long userId) {

        String sql = """
            SELECT id, title, created_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
            """;

        return jdbcTemplate.queryForList(sql, userId);
    }

    // Check conversation ownership
    public boolean belongsToUser(
            long conversationId, long userId) {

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

    // Delete a conversation owned by the user
    public int delete(long conversationId, long userId) {

        String sql = """
            DELETE FROM conversations
            WHERE id = ? AND user_id = ?
            """;

        return jdbcTemplate.update(
            sql,
            conversationId,
            userId
        );
    }

    // Update conversation title
    public void updateTitle(
            long conversationId,
            long userId,
            String title) {

        String sql = """
            UPDATE conversations
            SET title = ?
            WHERE id = ? AND user_id = ?
            """;

        jdbcTemplate.update(
            sql,
            title,
            conversationId,
            userId
        );
    }
}
