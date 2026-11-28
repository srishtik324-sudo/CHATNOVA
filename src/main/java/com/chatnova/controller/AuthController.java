
package com.chatnova.controller;

import com.chatnova.model.AppUser;
import com.chatnova.repository.AppUserRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthController(
            AppUserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    // SIGN UP
    @PostMapping("/signup")
    public ResponseEntity<?> signup(
            @RequestBody Map<String, String> body) {

        String name = body.getOrDefault("name", "").trim();
        String email = body.getOrDefault("email", "")
                .trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        if (name.isBlank()
                || !EMAIL_PATTERN.matcher(email).matches()
                || password.length() < 8) {

            return ResponseEntity.badRequest().body(Map.of(
                    "message",
                    "Enter a name, valid email, and password of at least 8 characters."
            ));
        }

        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    Map.of(
                            "message",
                            "An account with this email already exists."
                    )
            );
        }

        AppUser user = new AppUser(
                null,
                name,
                email,
                passwordEncoder.encode(password)
        );

        userRepository.save(user);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message",
                        "Account created successfully. Please log in."
                )
        );
    }

    // LOGIN AND CREATE SECURE SESSION
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> body,
            HttpServletRequest request,
            HttpSession session) {

        String email = body.getOrDefault("email", "")
                .trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        var user = userRepository.findByEmail(email);

        if (user.isEmpty()
                || !passwordEncoder.matches(
                        password,
                        user.get().getPasswordHash())) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", "Invalid email or password.")
            );
        }

        // Change session ID after successful authentication
        request.changeSessionId();

        // Store logged-in user's details
        session.setAttribute("userId", user.get().getId());
        session.setAttribute("userName", user.get().getName());
        session.setAttribute("userEmail", user.get().getEmail());

        return ResponseEntity.ok(Map.of(
                "message", "Login successful!",
                "name", user.get().getName(),
                "email", user.get().getEmail()
        ));
    }

    // CHECK CURRENT LOGIN
    @GetMapping("/me")
    public ResponseEntity<?> currentUser(HttpSession session) {

        Object userId = session.getAttribute("userId");

        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", "Please log in first.")
            );
        }

        return ResponseEntity.ok(Map.of(
                "id", userId,
                "name", session.getAttribute("userName"),
                "email", session.getAttribute("userEmail")
        ));
    }

    // LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpSession session) {

        session.invalidate();

        return ResponseEntity.ok(
                Map.of("message", "Logged out successfully.")
        );
    }
}
