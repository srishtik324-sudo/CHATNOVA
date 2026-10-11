
const authScreen = document.getElementById("authScreen");
const appScreen = document.getElementById("appScreen");

const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const authForm = document.getElementById("authForm");
const nameField = document.getElementById("nameField");
const nameInput = document.getElementById("nameInput");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const authMessage = document.getElementById("authMessage");
const authSubmit = document.getElementById("authSubmit");

const userName = document.getElementById("userName");
const userEmail = document.getElementById("userEmail");
const userAvatar = document.getElementById("userAvatar");
const logoutBtn = document.getElementById("logoutBtn");

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatBox = document.getElementById("chatBox");
const clearBtn = document.getElementById("clearBtn");
const newChatBtn = document.getElementById("newChatBtn");
const historyList = document.getElementById("historyList");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebar = document.querySelector(".sidebar");

let authMode = "login";
let currentUser = null;
let currentConversationId = null;
let sendingMessage = false;
let creatingConversation = false;

function showAuthMessage(message, isError = true) {
    authMessage.textContent = message;
    authMessage.style.color = isError ? "#b42318" : "#26734d";
}

async function readResponse(response) {
    const text = await response.text();

    if (!text) {
        return {};
    }

    try {
        return JSON.parse(text);
    } catch {
        return { message: text };
    }
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: {
            ...(options.body instanceof FormData
                ? {}
                : {}),
            ...(options.headers || {})
        }
    });

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            data.error || data.message || "Request failed."
        );
    }

    return data;
}

function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === "signup";

    loginTab.classList.toggle("active", !isSignup);
    signupTab.classList.toggle("active", isSignup);
    nameField.hidden = !isSignup;
    nameInput.required = isSignup;

    passwordInput.autocomplete = isSignup
        ? "new-password"
        : "current-password";

    authSubmit.textContent = isSignup
        ? "Create my account"
        : "Log in to CHATNOVA";

    showAuthMessage("");
}

loginTab.addEventListener("click", () => setAuthMode("login"));
signupTab.addEventListener("click", () => setAuthMode("signup"));

authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAuthMessage("");

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const body = { email, password };

    if (authMode === "signup") {
        body.name = nameInput.value.trim();

        if (!body.name) {
            showAuthMessage("Please enter your name.");
            return;
        }

        if (password.length < 8) {
            showAuthMessage(
                "Password must contain at least 8 characters."
            );
            return;
        }
    }

    authSubmit.disabled = true;
    authSubmit.textContent = "Please wait...";

    try {
        const endpoint = authMode === "signup"
            ? "/api/auth/signup"
            : "/api/auth/login";

        const data = await apiRequest(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });

        if (authMode === "signup") {
            showAuthMessage(
                "Account created! Please log in.",
                false
            );

            setAuthMode("login");
            passwordInput.value = "";
        } else {
            await loadCurrentUser();
        }
    } catch (error) {
        showAuthMessage(
            error.message || "Unable to connect to the server."
        );
    } finally {
        authSubmit.disabled = false;
        authSubmit.textContent = authMode === "signup"
            ? "Create my account"
            : "Log in to CHATNOVA";
    }
});

function showApp() {
    if (!currentUser) {
        return;
    }

    userName.textContent = currentUser.name || "User";
    userEmail.textContent = currentUser.email || "";
    userAvatar.textContent =
        (currentUser.name || "U").charAt(0).toUpperCase();

    authScreen.hidden = true;
    appScreen.hidden = false;
}

async function loadCurrentUser() {
    currentUser = await apiRequest("/api/auth/me");
    showApp();

    await refreshHistory();
    await startNewChat();
}

function showWelcomePanel() {
    chatBox.innerHTML = "";

    const panel = document.createElement("div");
    panel.className = "welcome-panel";
    panel.id = "welcomePanel";

    const symbol = document.createElement("div");
    symbol.className = "welcome-symbol";
    symbol.textContent = "✧";

    const heading = document.createElement("h1");
    heading.textContent = "What shall we explore today?";

    const description = document.createElement("p");
    description.textContent =
        "Ask a question, learn something new, or bring an idea to life.";

    const suggestions = document.createElement("div");
    suggestions.className = "suggestion-list";

    const prompts = [
        [
            "📚",
            "Explain a topic",
            "Explain a difficult topic in simple words."
        ],
        [
            "💡",
            "Brainstorm ideas",
            "Help me brainstorm a creative project idea."
        ],
        [
            "✍️",
            "Write something",
            "Help me write a clear and professional email."
        ]
    ];

    prompts.forEach(([emoji, label, prompt]) => {
        const button = document.createElement("button");
        button.className = "suggestion";
        button.type = "button";

        const icon = document.createElement("span");
        icon.textContent = emoji;

        button.append(
            icon,
            document.createTextNode(" " + label)
        );

        button.addEventListener("click", () => {
            messageInput.value = prompt;
            sendMessage();
        });

        suggestions.appendChild(button);
    });

    panel.append(symbol, heading, description, suggestions);
    chatBox.appendChild(panel);
}

function addMessage(message, sender) {
    const messageDiv = document.createElement("div");

    messageDiv.className =
        "message " +
        (sender === "user" ? "user-message" : "bot-message");

    const label = document.createElement("strong");
    label.textContent = sender === "user"
        ? "You:"
        : "CHATNOVA:";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    messageDiv.append(label, paragraph);
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function getConversationId(item) {
    return item.id ?? item.ID ?? item.Id;
}

function getConversationTitle(item) {
    return item.title ?? item.TITLE ?? "New Chat";
}

async function refreshHistory() {
    if (!currentUser) {
        return;
    }

    try {
        const conversations = await apiRequest(
            "/api/conversations"
        );

        historyList.innerHTML = "";

        if (!Array.isArray(conversations) ||
            conversations.length === 0) {
            const empty = document.createElement("p");
            empty.className = "history-empty";
            empty.textContent = "Your conversations will appear here.";
            historyList.appendChild(empty);
            return;
        }

        conversations.forEach((conversation) => {
            const id = getConversationId(conversation);

            if (id == null) {
                return;
            }

            const button = document.createElement("button");
            button.type = "button";
            button.className = "history-item";
            button.textContent = getConversationTitle(conversation);
            button.dataset.conversationId = String(id);

            if (String(id) === String(currentConversationId)) {
                button.classList.add("active");
            }

            button.addEventListener("click", async () => {
                await openConversation(id);
            });

            historyList.appendChild(button);
        });
    } catch (error) {
        console.error("Unable to load chat history:", error);
    }
}

async function startNewChat() {
    if (!currentUser || creatingConversation) {
        return;
    }

    creatingConversation = true;
    newChatBtn.disabled = true;

    try {
        const conversation = await apiRequest(
            "/api/conversations",
            { method: "POST" }
        );

        currentConversationId = getConversationId(conversation);

        if (currentConversationId == null) {
            throw new Error("Server did not return a conversation ID.");
        }

        showWelcomePanel();
        messageInput.value = "";
        await refreshHistory();

        sidebar.classList.remove("sidebar-open");
        messageInput.focus();
    } catch (error) {
        addMessage(
            "Unable to create a new chat: " + error.message,
            "bot"
        );
        console.error("New chat error:", error);
    } finally {
        creatingConversation = false;
        newChatBtn.disabled = false;
    }
}

async function openConversation(conversationId) {
    if (sendingMessage) {
        return;
    }

    try {
         const messages = await apiRequest(
         `/api/conversations/${encodeURIComponent(conversationId)}/messages`
        );


        if (!Array.isArray(messages)) {
            throw new Error("Unexpected chat history format.");
        }

        currentConversationId = conversationId;
        chatBox.innerHTML = "";

        if (messages.length === 0) {
            showWelcomePanel();
        } else {
            messages.forEach((item) => {
                const userMessage =
                    item.userMessage ?? item.user_message ?? "";

                const botResponse =
                    item.botResponse ?? item.bot_response ?? "";

                addMessage(userMessage, "user");
                addMessage(botResponse, "bot");
            });
        }

        messageInput.value = "";
        await refreshHistory();

        sidebar.classList.remove("sidebar-open");
        messageInput.focus();
    } catch (error) {
        addMessage(
            "Unable to open this conversation: " + error.message,
            "bot"
        );
        console.error("Open conversation error:", error);
    }
}

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage();
});

async function sendMessage() {
    const message = messageInput.value.trim();

    if (!message || sendingMessage) {
        return;
    }

    if (!currentUser) {
        showAuthMessage("Please log in to continue.");
        return;
    }

    sendingMessage = true;

    const welcomePanel = document.getElementById("welcomePanel");
    welcomePanel?.remove();

    addMessage(message, "user");
    messageInput.value = "";

    const sendButton = document.getElementById("sendBtn");
    sendButton.disabled = true;

    try {
        // Create a conversation if one is not selected.
        if (currentConversationId == null) {
            const conversation = await apiRequest(
                "/api/conversations",
                { method: "POST" }
            );

            currentConversationId = getConversationId(conversation);

            if (currentConversationId == null) {
                throw new Error(
                    "Could not create a conversation. Please try again."
                );
            }
        }

        const data = await apiRequest("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message,
                conversationId: Number(currentConversationId)
            })
        });

        if (data.reply == null) {
            throw new Error("The server returned an empty reply.");
        }

        addMessage(String(data.reply), "bot");

        if (data.conversationId != null) {
            currentConversationId = data.conversationId;
        }

        await refreshHistory();
    } catch (error) {
        addMessage(
            error.message ||
            "Server se connection nahi ho pa raha. Please try again.",
            "bot"
        );

        console.error("Chat error:", error);
    } finally {
        sendingMessage = false;
        sendButton.disabled = false;
        messageInput.focus();
    }
}

clearBtn.addEventListener("click", startNewChat);
newChatBtn.addEventListener("click", startNewChat);

logoutBtn.addEventListener("click", async () => {
    try {
        await apiRequest("/api/auth/logout", {
            method: "POST"
        });
    } catch (error) {
        console.error("Logout error:", error);
    }

    currentUser = null;
    currentConversationId = null;
    historyList.innerHTML = "";
    chatBox.innerHTML = "";

    appScreen.hidden = true;
    authScreen.hidden = false;

    authForm.reset();
    setAuthMode("login");
});

mobileMenuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("sidebar-open");
});

// Restore an existing login session when the page is refreshed.
(async function checkSession() {
    try {
        const response = await fetch("/api/auth/me", {
            credentials: "same-origin"
        });

        if (response.ok) {
            currentUser = await response.json();
            showApp();

            await refreshHistory();

            // Start a fresh chat on page load.
            await startNewChat();
        } else {
            authScreen.hidden = false;
            appScreen.hidden = true;
        }
    } catch (error) {
        console.error("Session check error:", error);

        authScreen.hidden = false;
        appScreen.hidden = true;

        showAuthMessage(
            "Server se connect nahi ho pa raha. Please check that CHATNOVA is running."
        );
    }
})();
