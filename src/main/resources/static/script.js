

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


// AUTHENTICATION

function showAuthMessage(message, isError = true) {
    authMessage.textContent = message;
    authMessage.style.color = isError ? "#b42318" : "#26734d";
}

async function readResponse(response) {
    const text = await response.text();

    if (!text) return {};

    try {
        return JSON.parse(text);
    } catch {
        return { message: text };
    }
}


// CSRF SECURITY

function getCsrfToken() {
    const cookie = document.cookie
        .split(";")
        .map(item => item.trim())
        .find(item => item.startsWith("XSRF-TOKEN="));

    if (!cookie) return null;

    return decodeURIComponent(
        cookie.substring("XSRF-TOKEN=".length)
    );
}

async function apiRequest(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();

    const headers = {
        ...(options.headers || {})
    };

    const safeMethods = ["GET", "HEAD", "OPTIONS", "TRACE"];

    if (!safeMethods.includes(method)) {
        const csrfToken = getCsrfToken();

        if (!csrfToken) {
            throw new Error(
                "Security token missing. Please refresh the page and try again."
            );
        }

        headers["X-XSRF-TOKEN"] = csrfToken;
    }

    const response = await fetch(url, {
        ...options,
        method,
        credentials: "same-origin",
        headers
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

        await apiRequest(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        if (authMode === "signup") {
            setAuthMode("login");
            passwordInput.value = "";

            showAuthMessage(
                "Account created! Please log in.",
                false
            );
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
    if (!currentUser) return;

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

    currentConversationId = null;
    showWelcomePanel();
}


// WELCOME SCREEN

function showWelcomePanel() {
    removeTypingIndicator();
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

        button.append(icon, document.createTextNode(" " + label));

        button.addEventListener("click", () => {
            messageInput.value = prompt;
            sendMessage();
        });

        suggestions.appendChild(button);
    });

    panel.append(symbol, heading, description, suggestions);
    chatBox.appendChild(panel);
}


// MARKDOWN FORMATTING

// Decode encoded characters returned by AI
function decodeAIText(text) {
    let result = String(text ?? "");

    // Fix malformed encoded line breaks
    result = result.replace(
        /\\&#x6e;\s*\*&#x20;/gi,
        "\n* "
    );

    result = result.replace(
        /\\&#x6e;/gi,
        "\n"
    );

    // Decode hexadecimal HTML entities
    result = result.replace(
        /&#x([0-9a-f]+);/gi,
        (match, hex) => {
            try {
                return String.fromCodePoint(parseInt(hex, 16));
            } catch {
                return match;
            }
        }
    );

    // Decode decimal HTML entities
    result = result.replace(
        /&#([0-9]+);/g,
        (match, decimal) => {
            try {
                return String.fromCodePoint(parseInt(decimal, 10));
            } catch {
                return match;
            }
        }
    );

    // Decode common named entities
    const entities = {
        "&amp;": "&",
        "&quot;": '"',
        "&apos;": "'",
        "&lt;": "<",
        "&gt;": ">",
        "&nbsp;": " "
    };

    result = result.replace(
        /&amp;|&quot;|&apos;|&lt;|&gt;|&nbsp;/gi,
        entity => entities[entity.toLowerCase()] || entity
    );

    return result;
}


// Extract text from Gemini JSON if accidentally returned
function extractAIText(text) {
    const cleaned = decodeAIText(text).trim();

    if (
        cleaned.startsWith("{") &&
        cleaned.includes('"candidates"')
    ) {
        try {
            const json = JSON.parse(cleaned);
            const parts = json.candidates?.[0]?.content?.parts;

            if (Array.isArray(parts)) {
                return parts
                    .map(part => part.text || "")
                    .filter(Boolean)
                    .join("\n");
            }
        } catch (error) {
            console.warn(
                "Could not parse raw AI JSON:",
                error
            );
        }
    }

    return cleaned;
}


// Render inline Markdown safely
function renderInlineMarkdown(text, parent) {
    const pattern =
        /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;

    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
        parent.appendChild(
            document.createTextNode(
                text.slice(lastIndex, match.index)
            )
        );

        const token = match[0];
        let element;

        if (token.startsWith("`")) {
            element = document.createElement("code");
            element.textContent = token.slice(1, -1);

        } else if (token.startsWith("**")) {
            element = document.createElement("strong");
            element.textContent = token.slice(2, -2);

        } else if (token.startsWith("*")) {
            element = document.createElement("em");
            element.textContent = token.slice(1, -1);

        } else {
            element = document.createElement("a");
            element.textContent = match[2];
            element.href = match[3];
            element.target = "_blank";
            element.rel = "noopener noreferrer";
        }

        parent.appendChild(element);
        lastIndex = pattern.lastIndex;
    }

    parent.appendChild(
        document.createTextNode(text.slice(lastIndex))
    );
}


// Render complete Markdown response
function renderMarkdown(container, text) {
    const cleanedText = extractAIText(text);

    const lines = cleanedText
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .split("\n");

    let codeBlock = null;
    let list = null;
    let listType = null;
    let paragraphLines = [];

    function closeList() {
        if (list) {
            container.appendChild(list);
            list = null;
            listType = null;
        }
    }

    function closeParagraph() {
        if (paragraphLines.length === 0) return;

        const paragraph = document.createElement("p");

        renderInlineMarkdown(
            paragraphLines.join(" "),
            paragraph
        );

        container.appendChild(paragraph);
        paragraphLines = [];
    }

    function flushText() {
        closeParagraph();
        closeList();
    }

    lines.forEach((line) => {
        // Code block
        if (line.trim().startsWith("```")) {
            closeParagraph();
            closeList();

            if (!codeBlock) {
                codeBlock = document.createElement("pre");

                const code = document.createElement("code");
                codeBlock.appendChild(code);
            } else {
                container.appendChild(codeBlock);
                codeBlock = null;
            }

            return;
        }

        if (codeBlock) {
            codeBlock.firstChild.textContent += line + "\n";
            return;
        }

        // Headings
        const heading = line.match(/^(#{1,3})\s+(.+)$/);

        if (heading) {
            flushText();

            const element = document.createElement(
                "h" + heading[1].length
            );

            renderInlineMarkdown(heading[2], element);
            container.appendChild(element);

            return;
        }

        // Horizontal divider
        if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) {
            flushText();
            container.appendChild(document.createElement("hr"));
            return;
        }

        // Bullet and numbered lists
        const bullet = line.match(/^\s*[-*+]\s+(.+)$/);
        const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);

        if (bullet || numbered) {
            closeParagraph();

            const type = bullet ? "ul" : "ol";

            if (listType !== type) {
                closeList();

                list = document.createElement(type);
                listType = type;
            }

            const item = document.createElement("li");

            renderInlineMarkdown(
                (bullet || numbered)[1],
                item
            );

            list.appendChild(item);
            return;
        }

        // Empty line
        if (!line.trim()) {
            flushText();
            return;
        }

        closeList();
        paragraphLines.push(line.trim());
    });

    closeParagraph();
    closeList();

    if (codeBlock) {
        container.appendChild(codeBlock);
    }
}


// ADD CHAT MESSAGES

function addMessage(message, sender) {
    const messageDiv = document.createElement("div");

    messageDiv.className = "message " +
        (sender === "user" ? "user-message" : "bot-message");

    const label = document.createElement("strong");

    label.textContent = sender === "user"
        ? "You:"
        : "CHATNOVA:";

    const content = document.createElement("div");
    content.className = "message-content";

    if (sender === "user") {
        const paragraph = document.createElement("p");
        paragraph.textContent = message;

        content.appendChild(paragraph);
    } else {
        renderMarkdown(content, message);
    }

    messageDiv.append(label, content);

    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}


// TYPING INDICATOR

function showTypingIndicator() {
    removeTypingIndicator();

    const indicator = document.createElement("div");

    indicator.id = "typingIndicator";
    indicator.className =
        "message bot-message typing-indicator";

    indicator.setAttribute("role", "status");
    indicator.setAttribute(
        "aria-label",
        "CHATNOVA is thinking"
    );

    const label = document.createElement("strong");
    label.textContent = "CHATNOVA:";

    const dots = document.createElement("span");
    dots.className = "typing-dots";

    for (let i = 0; i < 3; i++) {
        dots.appendChild(document.createElement("span"));
    }

    indicator.append(label, dots);

    chatBox.appendChild(indicator);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTypingIndicator() {
    document.getElementById("typingIndicator")?.remove();
}


// CONVERSATION HELPERS

function getConversationId(item) {
    return item?.id ?? item?.ID ?? item?.Id;
}

function getConversationTitle(item) {
    return item?.title ?? item?.TITLE ?? "New Chat";
}

function makeConversationTitle(message) {
    const cleaned = message.replace(/\s+/g, " ").trim();

    if (!cleaned) return "New Chat";

    return cleaned.length > 45
        ? cleaned.slice(0, 42).trimEnd() + "..."
        : cleaned;
}


// CHAT HISTORY

async function refreshHistory() {
    if (!currentUser) return;

    try {
        const conversations = await apiRequest("/api/conversations");

        historyList.innerHTML = "";

        if (
            !Array.isArray(conversations) ||
            conversations.length === 0
        ) {
            const empty = document.createElement("p");

            empty.className = "history-empty";
            empty.textContent =
                "Your conversations will appear here.";

            historyList.appendChild(empty);
            return;
        }

        conversations.forEach((conversation) => {
            const id = getConversationId(conversation);

            if (id == null) return;

            const row = document.createElement("div");
            row.className = "history-row";

            const button = document.createElement("button");

            button.type = "button";
            button.className = "history-item";
            button.textContent =
                getConversationTitle(conversation);

            button.dataset.conversationId = String(id);

            if (
                String(id) === String(currentConversationId)
            ) {
                button.classList.add("active");
            }

            button.addEventListener("click", () => {
                openConversation(id);
            });

            const deleteButton =
                document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "history-delete";
            deleteButton.textContent = "\u00d7";
            deleteButton.title = "Delete conversation";

            deleteButton.setAttribute(
                "aria-label",
                "Delete conversation"
            );

            deleteButton.addEventListener("click", (event) => {
                event.stopPropagation();
                deleteConversation(id);
            });

            row.append(button, deleteButton);
            historyList.appendChild(row);
        });

    } catch (error) {
        console.error(
            "Unable to load chat history:",
            error
        );
    }
}


// NEW CHAT

async function startNewChat() {
    if (
        !currentUser ||
        sendingMessage ||
        creatingConversation
    ) {
        return;
    }

    currentConversationId = null;
    messageInput.value = "";

    showWelcomePanel();

    await refreshHistory();

    sidebar?.classList.remove("sidebar-open");
    messageInput.focus();
}


// DELETE CONVERSATION

async function deleteConversation(conversationId) {
    if (
        !currentUser ||
        sendingMessage ||
        creatingConversation
    ) {
        return;
    }

    if (conversationId == null) return;

    const confirmed = window.confirm(
        "Delete this conversation? This cannot be undone."
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/api/conversations/${encodeURIComponent(conversationId)}`,
            { method: "DELETE" }
        );

        if (
            String(currentConversationId) ===
            String(conversationId)
        ) {
            currentConversationId = null;
            messageInput.value = "";
            showWelcomePanel();
        }

        await refreshHistory();

        sidebar?.classList.remove("sidebar-open");

    } catch (error) {
        window.alert(
            error.message ||
            "Unable to delete this conversation."
        );

        console.error(
            "Delete conversation error:",
            error
        );
    }
}


// CLEAR CHAT

async function clearCurrentChat() {
    if (
        !currentUser ||
        sendingMessage ||
        creatingConversation
    ) {
        return;
    }

    if (currentConversationId == null) return;

    const confirmed = window.confirm(
        "Clear all messages from this conversation?"
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/api/conversations/${encodeURIComponent(currentConversationId)}/messages`,
            { method: "DELETE" }
        );

        messageInput.value = "";

        showWelcomePanel();

        await refreshHistory();

    } catch (error) {
        window.alert(
            error.message || "Unable to clear this chat."
        );

        console.error(
            "Clear chat error:",
            error
        );
    }
}


// OPEN OLD CONVERSATION

async function openConversation(conversationId) {
    if (sendingMessage || creatingConversation) return;

    try {
        const messages = await apiRequest(
            `/api/conversations/${encodeURIComponent(conversationId)}/messages`
        );

        if (!Array.isArray(messages)) {
            throw new Error(
                "Unexpected chat history format."
            );
        }

        currentConversationId = conversationId;
        chatBox.innerHTML = "";

        if (messages.length === 0) {
            showWelcomePanel();
        } else {
            messages.forEach((item) => {
                const userMessage =
                    item.userMessage ??
                    item.user_message ??
                    "";

                const botResponse =
                    item.botResponse ??
                    item.bot_response ??
                    "";

                if (userMessage) {
                    addMessage(userMessage, "user");
                }

                if (botResponse) {
                    addMessage(botResponse, "bot");
                }
            });
        }

        messageInput.value = "";

        await refreshHistory();

        sidebar?.classList.remove("sidebar-open");
        messageInput.focus();

    } catch (error) {
        addMessage(
            "Unable to open this conversation: " +
            error.message,
            "bot"
        );

        console.error(
            "Open conversation error:",
            error
        );
    }
}


// SEND MESSAGE

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage();
});

async function sendMessage() {
    const message = messageInput.value.trim();

    if (
        !message ||
        sendingMessage ||
        creatingConversation
    ) {
        return;
    }

    if (!currentUser) {
        showAuthMessage(
            "Please log in to continue."
        );
        return;
    }

    sendingMessage = true;

    document.getElementById("welcomePanel")?.remove();

    addMessage(message, "user");

    messageInput.value = "";

    showTypingIndicator();

    const sendButton =
        document.getElementById("sendBtn");

    if (sendButton) {
        sendButton.disabled = true;
    }

    try {
        if (currentConversationId == null) {
            creatingConversation = true;

            const conversation = await apiRequest(
                "/api/conversations",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title: makeConversationTitle(message)
                    })
                }
            );

            currentConversationId =
                getConversationId(conversation);

            if (currentConversationId == null) {
                throw new Error(
                    "Could not create a conversation. Please try again."
                );
            }

            await refreshHistory();
        }

        const data = await apiRequest(
            "/api/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message,
                    conversationId:
                        Number(currentConversationId)
                })
            }
        );

        if (data.reply == null) {
            throw new Error(
                "The server returned an empty reply."
            );
        }

        removeTypingIndicator();

        addMessage(extractAIText(data.reply), "bot");

        if (data.conversationId != null) {
            currentConversationId = data.conversationId;
        }

        await refreshHistory();

    } catch (error) {
        removeTypingIndicator();

        addMessage(
            error.message ||
            "Server se connection nahi ho pa raha. Please try again.",
            "bot"
        );

        console.error("Chat error:", error);

    } finally {
        removeTypingIndicator();

        creatingConversation = false;
        sendingMessage = false;

        if (sendButton) {
            sendButton.disabled = false;
        }

        messageInput.focus();
    }
}


// BUTTON EVENTS

clearBtn.addEventListener(
    "click",
    clearCurrentChat
);

newChatBtn.addEventListener(
    "click",
    startNewChat
);


// LOGOUT

logoutBtn.addEventListener("click", async () => {
    try {
        await apiRequest(
            "/api/auth/logout",
            { method: "POST" }
        );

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


// MOBILE SIDEBAR

mobileMenuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("sidebar-open");
});

document.addEventListener("click", (event) => {
    if (window.innerWidth > 760 || !sidebar) {
        return;
    }

    const clickedInsideSidebar =
        sidebar.contains(event.target);

    const clickedMenuButton =
        mobileMenuBtn.contains(event.target);

    if (
        !clickedInsideSidebar &&
        !clickedMenuButton
    ) {
        sidebar.classList.remove("sidebar-open");
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        sidebar?.classList.remove("sidebar-open");
    }
});

window.addEventListener("resize", () => {
    if (window.innerWidth > 760) {
        sidebar?.classList.remove("sidebar-open");
    }
});


// RESTORE LOGIN SESSION AFTER PAGE REFRESH

(async function checkSession() {
    try {
        const currentUserData = await apiRequest("/api/auth/me");

        currentUser = currentUserData;

        showApp();

        await refreshHistory();
        await startNewChat();

    } catch (error) {
        currentUser = null;

        authScreen.hidden = false;
        appScreen.hidden = true;

        if (
            error.message &&
            !error.message.includes("401") &&
            !error.message.includes("Unauthorized")
        ) {
            console.error(
                "Session check error:",
                error
            );
        }
    }
})();
