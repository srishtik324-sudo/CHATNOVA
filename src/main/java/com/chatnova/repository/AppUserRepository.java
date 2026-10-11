
package com.chatnova.repository;

import com.chatnova.model.AppUser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class AppUserRepository {

    private final JdbcTemplate jdbcTemplate;

    public AppUserRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public int save(AppUser user) {
        String sql = """
            INSERT INTO app_users
                (name, email, password_hash)
            VALUES (?, ?, ?)
            """;

        return jdbcTemplate.update(
            sql,
            user.getName(),
            user.getEmail(),
            user.getPasswordHash()
        );
    }

    public Optional<AppUser> findByEmail(String email) {
        String sql = """
            SELECT id, name, email, password_hash
            FROM app_users
            WHERE email = ?
            """;

        return jdbcTemplate.query(
            sql,
            rs -> {
                if (!rs.next()) {
                    return Optional.empty();
                }

                AppUser user = new AppUser(
                    rs.getLong("id"),
                    rs.getString("name"),
                    rs.getString("email"),
                    rs.getString("password_hash")
                );

                return Optional.of(user);
            },
            email
        );
    }
}
