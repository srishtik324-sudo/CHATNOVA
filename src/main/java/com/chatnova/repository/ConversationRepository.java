
package com.chatnova.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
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

        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                sql, new String[]{"id"}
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

    public List<Map<String, Object>> findByUserId(long userId) {
        String sql = """
            SELECT
                c.id AS "id",
                CASE
                    WHEN c.title IS NULL
                         OR TRIM(c.title) = ''
                         OR c.title = 'New Chat'
                    THEN COALESCE(
                        (
                            SELECT m.user_message
                            FROM chat_messages m
                            WHERE m.conversation_id = c.id
                            ORDER BY m.id ASC
                            LIMIT 1
                        ),
                        'New Chat'
                    )
                    ELSE c.title
                END AS "title",
                c.created_at AS "created_at"
            FROM conversations c
            WHERE c.user_id = ?
            ORDER BY c.created_at DESC, c.id DESC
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

    public int delete(long conversationId, long userId) {
        String sql = """
            DELETE FROM conversations
            WHERE id = ? AND user_id = ?
            """;

        return jdbcTemplate.update(sql, conversationId, userId);
    }

    public void updateTitle(
            long conversationId,
            long userId,
            String title) {

        String sql = """
            UPDATE conversations
            SET title = ?
            WHERE id = ? AND user_id = ?
            """;

        jdbcTemplate.update(sql, title, conversationId, userId);
    }
}
