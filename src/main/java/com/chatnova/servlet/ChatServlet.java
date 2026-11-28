
package com.chatnova.servlet;

import com.chatnova.repository.ConversationRepository;
import com.chatnova.service.ChatService;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.context.support.WebApplicationContextUtils;

import java.io.IOException;

@WebServlet(name = "chatServlet", urlPatterns = "/servlet/chat")
public class ChatServlet extends HttpServlet {

    private ChatService chatService;
    private ConversationRepository conversationRepository;

    @Override
    public void init() {
        WebApplicationContext context =
                WebApplicationContextUtils
                        .getRequiredWebApplicationContext(
                                getServletContext()
                        );

        this.chatService = context.getBean(ChatService.class);
        this.conversationRepository =
                context.getBean(ConversationRepository.class);
    }

    @Override
    protected void doPost(
            HttpServletRequest request,
            HttpServletResponse response
    ) throws IOException {

        response.setContentType("text/plain;charset=UTF-8");

        HttpSession session = request.getSession(false);

        if (session == null
                || !(session.getAttribute("userId") instanceof Number)) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.getWriter().write("Please log in first.");
            return;
        }

        long userId = ((Number) session.getAttribute("userId"))
                .longValue();

        String message = request.getParameter("message");
        String conversationIdValue =
                request.getParameter("conversationId");

        if (message == null || message.isBlank()) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.getWriter().write("Please enter a message.");
            return;
        }

        if (conversationIdValue == null
                || conversationIdValue.isBlank()) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.getWriter().write("Conversation ID is required.");
            return;
        }

        try {
            long conversationId = Long.parseLong(conversationIdValue);

            if (!conversationRepository.belongsToUser(
                    conversationId, userId)) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.getWriter().write(
                        "You cannot access this conversation.");
                return;
            }

            String reply = chatService.getResponse(
                    userId, conversationId, message.trim());

            response.getWriter().write(reply);

        } catch (NumberFormatException e) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.getWriter().write("Invalid conversation ID.");

        } catch (Exception e) {
            getServletContext().log("ChatServlet request failed", e);

            response.setStatus(
                    HttpServletResponse.SC_INTERNAL_SERVER_ERROR);

            response.getWriter().write(
                    "Unable to process your message.");
        }
    }
}
