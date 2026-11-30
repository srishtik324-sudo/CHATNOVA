
/* =====================================================
   CHATNOVA — MAIN APPLICATION SCRIPT
   Theme • Authentication • Chat • History • Markdown
===================================================== */

"use strict";

/* =====================================================
   1. DOM ELEMENTS
===================================================== */

const $ = (id) => document.getElementById(id);

const authScreen = $("authScreen");
const appScreen = $("appScreen");

const loginTab = $("loginTab");
const signupTab = $("signupTab");
const authForm = $("authForm");
const nameField = $("nameField");
const nameInput = $("nameInput");
const emailInput = $("emailInput");
const passwordInput = $("passwordInput");
const authMessage = $("authMessage");
const authSubmit = $("authSubmit");

const userName = $("userName");
const userEmail = $("userEmail");
const userAvatar = $("userAvatar");

const logoutBtn = $("logoutBtn");
const chatForm = $("chatForm");
const messageInput = $("messageInput");
const chatBox = $("chatBox");
const clearBtn = $("clearBtn");
const newChatBtn = $("newChatBtn");
const historyList = $("historyList");
const mobileMenuBtn = $("mobileMenuBtn");
const sendBtn = $("sendBtn");

const authThemeToggle = $("authThemeToggle");
const appThemeToggle = $("appThemeToggle");

/* =====================================================
   2. APPLICATION STATE
===================================================== */

let isSignup = false;
let currentUser = null;
let currentConversationId = null;
let conversations = [];
let isSending = false;

/* =====================================================
   3. THEME MANAGEMENT
===================================================== */

function applyTheme(theme) {
    const selectedTheme = theme === "dark" ? "dark" : "light";

    document.documentElement.dataset.theme = selectedTheme;

    try {
        localStorage.setItem("chatnova-theme", selectedTheme);
    } catch (error) {
        console.warn("Theme preference could not be saved.");
    }

    const icon = selectedTheme === "dark" ? "☀" : "☾";

    const label = selectedTheme === "dark"
        ? "Switch to light mode"
        : "Switch to dark mode";

    [authThemeToggle, appThemeToggle].forEach((button) => {
        if (!button) return;

        button.textContent = icon;
        button.setAttribute("aria-label", label);
        button.setAttribute("title", label);
    });
}

function initializeTheme() {
    let savedTheme = "light";

    try {
        savedTheme = localStorage.getItem("chatnova-theme") || "light";
    } catch (error) {
        console.warn("Using default theme.");
    }

    applyTheme(savedTheme);
}

function toggleTheme() {
    const currentTheme =
        document.documentElement.dataset.theme || "light";

    applyTheme(currentTheme === "dark" ? "light" : "dark");
}

authThemeToggle?.addEventListener("click", toggleTheme);
appThemeToggle?.addEventListener("click", toggleTheme);

initializeTheme();

/* =====================================================
   4. API + CSRF SUPPORT
===================================================== */

function getCsrfToken() {
    const cookie = document.cookie
        .split("; ")
        .find((item) => item.startsWith("XSRF-TOKEN="));

    return cookie
        ? decodeURIComponent(cookie.substring("XSRF-TOKEN=".length))
        : "";
}

async function apiRequest(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();

    const headers = {
        ...(options.headers || {})
    };

    if (options.body && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)) {
        const csrfToken = getCsrfToken();

        if (csrfToken) {
            headers["X-XSRF-TOKEN"] = csrfToken;
        }
    }

    const response = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: "same-origin"
    });

    const responseText = await response.text();

    let data = {};

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = { message: responseText };
        }
    }

    if (!response.ok) {
        throw new Error(
            data.error ||
            data.message ||
            `Request failed (${response.status})`
        );
    }

    return data;
}

/* =====================================================
   5. AUTHENTICATION
===================================================== */

function setAuthMode(signup) {
    isSignup = signup;

    if (nameField) {
        nameField.hidden = !signup;
    }

    loginTab?.classList.toggle("active", !signup);
    signupTab?.classList.toggle("active", signup);

    if (authSubmit) {
        authSubmit.textContent = signup ? "Create Account" : "Login";
    }

    if (authMessage) {
        authMessage.textContent = "";
    }
}

loginTab?.addEventListener("click", () => setAuthMode(false));
signupTab?.addEventListener("click", () => setAuthMode(true));

function showAuthMessage(message) {
    if (authMessage) {
        authMessage.textContent = message || "";
    }
}

function showAuthScreen() {
    if (authScreen) authScreen.hidden = false;
    if (appScreen) appScreen.hidden = true;
}

function showAppScreen() {
    if (authScreen) authScreen.hidden = true;
    if (appScreen) appScreen.hidden = false;
}

function updateUserDetails(user) {
    currentUser = user;

    const name = user.name || user.userName || "User";
    const email = user.email || user.userEmail || "";

    if (userName) userName.textContent = name;
    if (userEmail) userEmail.textContent = email;

    if (userAvatar) {
        userAvatar.textContent = name.charAt(0).toUpperCase();
    }
}

authForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    showAuthMessage("");

    const name = nameInput?.value.trim() || "";
    const email = emailInput?.value.trim() || "";
    const password = passwordInput?.value || "";

    if (!email || !password) {
        showAuthMessage("Please enter your email and password.");
        return;
    }

    if (isSignup && !name) {
        showAuthMessage("Please enter your name.");
        return;
    }

    if (isSignup && password.length < 8) {
        showAuthMessage("Password must be at least 8 characters.");
        return;
    }

    const originalText = authSubmit?.textContent;

    if (authSubmit) {
        authSubmit.disabled = true;
        authSubmit.textContent = "Please wait...";
    }

    try {
        const endpoint = isSignup
            ? "/api/auth/signup"
            : "/api/auth/login";

        const body = isSignup
            ? { name, email, password }
            : { email, password };

        const data = await apiRequest(endpoint, {
            method: "POST",
            body: JSON.stringify(body)
        });

        await loadCurrentUser(data);

    } catch (error) {
        showAuthMessage(error.message || "Authentication failed.");

    } finally {
        if (authSubmit) {
            authSubmit.disabled = false;
            authSubmit.textContent = originalText ||
                (isSignup ? "Create Account" : "Login");
        }
    }
});

async function loadCurrentUser(fallback = {}) {
    try {
        const data = await apiRequest("/api/auth/me");
        const user = data.user || data;

        if (user && (user.name || user.email || user.userId)) {
            updateUserDetails(user);
        } else {
            updateUserDetails(fallback);
        }

        showAppScreen();
        await loadConversations();

    } catch (error) {
        if (fallback && (fallback.name || fallback.email)) {
            updateUserDetails(fallback);
            showAppScreen();
            await loadConversations();
        } else {
            showAuthScreen();
        }
    }
}

async function checkSession() {
    try {
        const data = await apiRequest("/api/auth/me");
        const user = data.user || data;

        if (user && (user.name || user.email || user.userId)) {
            updateUserDetails(user);
            showAppScreen();
            await loadConversations();
            return;
        }

    } catch (error) {
        // No active session.
    }

    showAuthScreen();
}

logoutBtn?.addEventListener("click", async () => {
    try {
        await apiRequest("/api/auth/logout", {
            method: "POST"
        });

    } catch (error) {
        console.warn("Logout request:", error.message);
    }

    currentUser = null;
    currentConversationId = null;
    conversations = [];

    showAuthScreen();
    setAuthMode(false);

    if (authForm) authForm.reset();
    if (chatBox) chatBox.replaceChildren();
});

/* =====================================================
   6. CONVERSATION HISTORY
===================================================== */

async function loadConversations() {
    if (!historyList) return;

    try {
        const data = await apiRequest("/api/conversations");

        conversations = Array.isArray(data)
            ? data
            : (data.conversations || []);

        renderConversationHistory();

    } catch (error) {
        console.error("Could not load conversations:", error);
        conversations = [];
        renderConversationHistory();
    }
}

function getConversationId(conversation) {
    return conversation.id ??
        conversation.ID ??
        conversation.Id ??
        conversation.conversationId;
}

function getConversationTitle(conversation) {
    const title =
        conversation.title ??
        conversation.TITLE ??
        conversation.Title ??
        conversation.name ??
        "New Chat";

    return String(title).trim() || "New Chat";
}

function renderConversationHistory() {
    if (!historyList) return;

    historyList.replaceChildren();

    if (!conversations.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "Your conversations will appear here.";

        historyList.appendChild(empty);
        return;
    }

    conversations.forEach((conversation) => {
        const id = getConversationId(conversation);

        if (id == null) return;

        const row = document.createElement("div");
        row.className = "history-row";

        const item = document.createElement("button");
        item.type = "button";
        item.className = "history-item";

        if (String(id) === String(currentConversationId)) {
            item.classList.add("active");
        }

        item.textContent = getConversationTitle(conversation);
        item.title = item.textContent;

        item.addEventListener("click", () => {
            openConversation(id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "history-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";
        deleteButton.setAttribute(
            "aria-label",
            "Delete conversation"
        );

        deleteButton.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteConversation(id);
        });

        row.append(item, deleteButton);
        historyList.appendChild(row);
    });
}

/* =====================================================
   7. CHAT CREATION
===================================================== */

function showWelcomePanel() {
    if (!chatBox) return;

    chatBox.replaceChildren();

    const welcome = document.createElement("div");
    welcome.className = "welcome-panel";

    const symbol = document.createElement("div");
    symbol.className = "welcome-symbol";
    symbol.textContent = "✦";

    const heading = document.createElement("h1");
    heading.textContent = "What can I help you with?";

    const paragraph = document.createElement("p");
    paragraph.textContent =
        "Ask questions, learn concepts, write code, or explore new ideas.";

    const suggestions = document.createElement("div");
    suggestions.className = "suggestion-list";

    const suggestionData = [
        { icon: "⌨️", text: "Help me write a C++ program" },
        { icon: "📚", text: "Explain a difficult topic simply" },
        { icon: "💡", text: "Give me some project ideas" }
    ];

    suggestionData.forEach((suggestion) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "suggestion";

        const icon = document.createElement("span");
        icon.textContent = suggestion.icon;

        const text = document.createElement("span");
        text.textContent = suggestion.text;

        button.append(icon, text);

        button.addEventListener("click", () => {
            if (messageInput) {
                messageInput.value = suggestion.text;
                messageInput.focus();
            }
        });

        suggestions.appendChild(button);
    });

    welcome.append(symbol, heading, paragraph, suggestions);
    chatBox.appendChild(welcome);
}

async function createConversation(title = "New Chat") {
    const cleanTitle = String(title).trim().slice(0, 45) || "New Chat";

    const data = await apiRequest("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ title: cleanTitle })
    });

    const id = getConversationId(data);

    if (id == null) {
        throw new Error("Could not create a new conversation.");
    }

    currentConversationId = id;

    await loadConversations();

    return id;
}

async function startNewChat() {
    currentConversationId = null;

    renderConversationHistory();
    showWelcomePanel();

    if (messageInput) {
        messageInput.value = "";
        messageInput.focus();
    }

    closeMobileSidebar();
}

newChatBtn?.addEventListener("click", startNewChat);

/* =====================================================
   8. DELETE + CLEAR CHAT
===================================================== */

async function deleteConversation(id) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/api/conversations/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        if (String(currentConversationId) === String(id)) {
            currentConversationId = null;
            showWelcomePanel();
        }

        await loadConversations();

    } catch (error) {
        alert(error.message || "Could not delete conversation.");
    }
}

async function clearCurrentChat() {
    if (!currentConversationId) {
        showWelcomePanel();
        return;
    }

    const confirmed = window.confirm(
        "Clear all messages in this conversation?"
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/api/conversations/${encodeURIComponent(currentConversationId)}/messages`,
            { method: "DELETE" }
        );

        showWelcomePanel();
        await loadConversations();

    } catch (error) {
        alert(error.message || "Could not clear this conversation.");
    }
}

clearBtn?.addEventListener("click", clearCurrentChat);

/* =====================================================
   9. SAFE INLINE MARKDOWN
===================================================== */

function appendInlineMarkdown(container, text) {
    const pattern =
        /(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_)/g;

    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            container.appendChild(
                document.createTextNode(
                    text.slice(lastIndex, match.index)
                )
            );
        }

        if (match[2] && match[3]) {
            const link = document.createElement("a");
            link.textContent = match[2];
            link.href = match[3];
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            container.appendChild(link);

        } else if (match[4]) {
            const code = document.createElement("code");
            code.textContent = match[4];
            container.appendChild(code);

        } else if (match[5] || match[6]) {
            const bold = document.createElement("strong");
            bold.textContent = match[5] || match[6];
            container.appendChild(bold);

        } else if (match[7] || match[8]) {
            const italic = document.createElement("em");
            italic.textContent = match[7] || match[8];
            container.appendChild(italic);
        }

        lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
        container.appendChild(
            document.createTextNode(text.slice(lastIndex))
        );
    }
}

/* =====================================================
   10. CODE SYNTAX HIGHLIGHTING
===================================================== */

const languageKeywords = {
    javascript: /\b(const|let|var|function|return|if|else|for|while|class|new|this|async|await|try|catch|throw|import|export|from|default|true|false|null|undefined|typeof|instanceof|switch|case|break|continue|of|in)\b/,
    python: /\b(def|class|return|if|elif|else|for|while|in|import|from|as|try|except|finally|with|pass|break|continue|lambda|and|or|not|is|True|False|None|async|await|yield|raise)\b/,
    java: /\b(public|private|protected|static|void|class|interface|extends|implements|return|if|else|for|while|new|this|super|try|catch|finally|throw|throws|import|package|final|abstract|int|double|float|char|boolean|long|short|byte|String|true|false|null)\b/,
    cpp: /\b(int|float|double|char|bool|void|long|short|unsigned|signed|string|auto|const|static|class|struct|public|private|protected|return|if|else|for|while|do|switch|case|break|continue|using|namespace|include|new|delete|true|false|nullptr|try|catch|throw|virtual|override|template|typename)\b/,
    sql: /\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|JOIN|LEFT|RIGHT|INNER|ON|AS|ORDER|BY|GROUP|HAVING|LIMIT|DISTINCT|AND|OR|NOT|NULL|PRIMARY|KEY|FOREIGN|REFERENCES|INT|VARCHAR|COUNT|SUM|AVG)\b/i
};

const typeKeywords =
    /\b(String|Integer|Double|Boolean|Array|Object|List|Map|Set|Scanner|System|Math|Promise|Date|Number|Console|Vector|Node|File|Exception)\b/;

function highlightCode(codeElement, source, language) {
    const lang = (language || "").toLowerCase();

    let keywordPattern = null;

    if (["cpp", "c++", "c", "h", "hpp"].includes(lang)) {
        keywordPattern = languageKeywords.cpp;
    } else if (lang === "java") {
        keywordPattern = languageKeywords.java;
    } else if (["py", "python"].includes(lang)) {
        keywordPattern = languageKeywords.python;
    } else if (["js", "javascript", "ts", "typescript"].includes(lang)) {
        keywordPattern = languageKeywords.javascript;
    } else if (lang === "sql") {
        keywordPattern = languageKeywords.sql;
    }

    const tokenPattern =
        /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*|\s+|.)/g;

    let match;

    while ((match = tokenPattern.exec(source)) !== null) {
        const token = match[0];

        let className = "";

        if (/^(\/\/|#|\/\*)/.test(token)) {
            className = "code-comment";

        } else if (/^["'`]/.test(token)) {
            className = "code-string";

        } else if (/^\d/.test(token)) {
            className = "code-number";

        } else if (/^[A-Za-z_$][\w$]*$/.test(token)) {
            if (keywordPattern && keywordPattern.test(token)) {
                className = "code-keyword";
            } else if (typeKeywords.test(token)) {
                className = "code-type";
            } else if (/^[A-Za-z_$][\w$]*(?=\s*\()/.test(token)) {
                className = "code-function";
            }

        } else if (/^[+\-*/%=<>!&|^~?:]+$/.test(token)) {
            className = "code-operator";
        }

        if (className) {
            const span = document.createElement("span");
            span.className = className;
            span.textContent = token;
            codeElement.appendChild(span);

        } else {
            codeElement.appendChild(
                document.createTextNode(token)
            );
        }
    }
}

/* =====================================================
   11. CODE BLOCK + COPY BUTTON
===================================================== */

async function copyCode(button, code) {
    const originalText = button.textContent;

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(code);

        } else {
            const textarea = document.createElement("textarea");
            textarea.value = code;
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";

            document.body.appendChild(textarea);
            textarea.select();

            const copied = document.execCommand("copy");
            textarea.remove();

            if (!copied) {
                throw new Error("Copy command failed.");
            }
        }

        button.textContent = "Copied!";

    } catch (error) {
        button.textContent = "Copy failed";
    }

    setTimeout(() => {
        button.textContent = originalText;
    }, 1600);
}

function createCodeBlock(source, language = "") {
    const pre = document.createElement("pre");

    const toolbar = document.createElement("div");
    toolbar.className = "code-toolbar";

    const languageLabel = document.createElement("span");
    languageLabel.className = "code-language";
    languageLabel.textContent = language || "code";

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-code-btn";
    copyButton.textContent = "Copy Code";

    copyButton.addEventListener("click", () => {
        copyCode(copyButton, source);
    });

    toolbar.append(languageLabel, copyButton);

    const code = document.createElement("code");

    highlightCode(code, source, language);

    pre.append(toolbar, code);

    return pre;
}

/* =====================================================
   12. MARKDOWN BLOCK RENDERER
===================================================== */

function renderMarkdown(container, markdown) {
    const lines = String(markdown || "")
        .replace(/\r\n/g, "\n")
        .split("\n");

    let paragraphLines = [];
    let listElement = null;
    let listType = null;
    let inCodeBlock = false;
    let codeLanguage = "";
    let codeLines = [];

    function flushParagraph() {
        if (!paragraphLines.length) return;

        const paragraph = document.createElement("p");

        appendInlineMarkdown(
            paragraph,
            paragraphLines.join(" ")
        );

        container.appendChild(paragraph);
        paragraphLines = [];
    }

    function flushList() {
        listElement = null;
        listType = null;
    }

    function flushCode() {
        if (!inCodeBlock) return;

        container.appendChild(
            createCodeBlock(codeLines.join("\n"), codeLanguage)
        );

        codeLines = [];
        codeLanguage = "";
        inCodeBlock = false;
    }

    for (const line of lines) {
        const fence = line.match(/^\s*```([\w+#.-]*)\s*$/);

        if (fence) {
            flushParagraph();
            flushList();

            if (inCodeBlock) {
                flushCode();
            } else {
                inCodeBlock = true;
                codeLanguage = fence[1] || "";
            }

            continue;
        }

        if (inCodeBlock) {
            codeLines.push(line);
            continue;
        }

        if (!line.trim()) {
            flushParagraph();
            flushList();
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)$/);

        if (heading) {
            flushParagraph();
            flushList();

            const level = heading[1].length;
            const element = document.createElement(`h${level}`);

            appendInlineMarkdown(element, heading[2]);
            container.appendChild(element);
            continue;
        }

        if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
            flushParagraph();
            flushList();

            container.appendChild(
                document.createElement("hr")
            );

            continue;
        }

        const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
        const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

        if (unordered || ordered) {
            flushParagraph();

            const type = unordered ? "ul" : "ol";

            if (!listElement || listType !== type) {
                flushList();

                listElement = document.createElement(type);
                listType = type;

                container.appendChild(listElement);
            }

            const item = document.createElement("li");

            appendInlineMarkdown(
                item,
                (unordered || ordered)[1]
            );

            listElement.appendChild(item);
            continue;
        }

        flushList();
        paragraphLines.push(line.trim());
    }

    flushParagraph();
    flushList();

    if (inCodeBlock) {
        flushCode();
    }
}

/* =====================================================
   13. AI RESPONSE EXTRACTION
===================================================== */

function decodeAIText(value) {
    if (typeof value !== "string") return value ?? "";

    return value
        .replace(/\r\n/g, "\n")
        .replace(/\\n/g, "\n")
        .replace(/\\t/g, "\t");
}

function extractAIText(data) {
    if (typeof data === "string") {
        return decodeAIText(data);
    }

    if (!data || typeof data !== "object") {
        return "I couldn't generate a response. Please try again.";
    }

    const possibleFields = [
        data.reply,
        data.response,
        data.message,
        data.botResponse,
        data.bot_response,
        data.content
    ];

    for (const value of possibleFields) {
        if (typeof value === "string" && value.trim()) {
            return decodeAIText(value);
        }
    }

    return "I couldn't generate a response. Please try again.";
}

/* =====================================================
   14. ADD CHAT MESSAGE
===================================================== */

function addMessage(text, sender = "bot") {
    if (!chatBox) return null;

    const message = document.createElement("div");

    message.className = sender === "user"
        ? "message user-message"
        : "message bot-message";

    const label = document.createElement("strong");
    label.textContent = sender === "user" ? "You" : "CHATNOVA";

    const content = document.createElement("div");
    content.className = "message-content";

    if (sender === "user") {
        content.textContent = String(text ?? "");
    } else {
        renderMarkdown(content, String(text ?? ""));
    }

    message.append(label, content);
    chatBox.appendChild(message);

    chatBox.scrollTop = chatBox.scrollHeight;

    if (sender !== "user" && window.MathJax?.typesetPromise) {
        window.MathJax.typesetPromise([content]).catch(() => {});
    }

    return message;
}

/* =====================================================
   15. TYPING INDICATOR
===================================================== */

function showTypingIndicator() {
    if (!chatBox) return null;

    const wrapper = document.createElement("div");
    wrapper.className = "message bot-message typing-indicator";
    wrapper.id = "chatnovaTyping";

    const label = document.createElement("strong");
    label.textContent = "CHATNOVA";

    const dots = document.createElement("div");
    dots.className = "typing-dots";

    for (let i = 0; i < 3; i++) {
        dots.appendChild(document.createElement("span"));
    }

    wrapper.append(label, dots);
    chatBox.appendChild(wrapper);

    chatBox.scrollTop = chatBox.scrollHeight;

    return wrapper;
}

function removeTypingIndicator() {
    $("chatnovaTyping")?.remove();
}

/* =====================================================
   16. SEND MESSAGE
===================================================== */

async function sendMessage(text) {
    if (isSending || !text.trim()) return;

    isSending = true;

    if (sendBtn) sendBtn.disabled = true;
    if (messageInput) messageInput.disabled = true;

    try {
        if (!currentConversationId) {
            await createConversation(
                text.trim().slice(0, 45) || "New Chat"
            );
        }

        addMessage(text, "user");

        if (messageInput) {
            messageInput.value = "";
        }

        const typing = showTypingIndicator();

        try {
            const data = await apiRequest("/api/chat", {
                method: "POST",
                body: JSON.stringify({
                    message: text,
                    conversationId: Number(currentConversationId)
                })
            });

            typing?.remove();

            const reply = extractAIText(data);

            addMessage(reply, "bot");

            if (data.conversationId != null) {
                currentConversationId = data.conversationId;
            }

            await loadConversations();

        } catch (error) {
            typing?.remove();

            addMessage(
                "Sorry, something went wrong: " + error.message,
                "bot"
            );
        }

    } catch (error) {
        removeTypingIndicator();

        addMessage(
            "I couldn't start this conversation: " + error.message,
            "bot"
        );

    } finally {
        isSending = false;

        if (sendBtn) sendBtn.disabled = false;

        if (messageInput) {
            messageInput.disabled = false;
            messageInput.focus();
        }
    }
}

chatForm?.addEventListener("submit", (event) => {
    event.preventDefault();

    const text = messageInput?.value.trim() || "";

    if (text) {
        sendMessage(text);
    }
});

/* =====================================================
   17. OPEN EXISTING CONVERSATION
===================================================== */

async function openConversation(id) {
    currentConversationId = id;

    renderConversationHistory();
    closeMobileSidebar();

    if (!chatBox) return;

    chatBox.replaceChildren();

    try {
        const data = await apiRequest(
            `/api/conversations/${encodeURIComponent(id)}/messages`
        );

        const messages = Array.isArray(data)
            ? data
            : (data.messages || []);

        if (!messages.length) {
            showWelcomePanel();
            return;
        }

        messages.forEach((item) => {
            const userText =
                item.userMessage ?? item.user_message;

            const botText =
                item.botResponse ?? item.bot_response;

            if (userText != null) {
                addMessage(userText, "user");
            }

            if (botText != null) {
                addMessage(botText, "bot");
            }
        });

        chatBox.scrollTop = chatBox.scrollHeight;

    } catch (error) {
        addMessage(
            "Could not load this conversation: " + error.message,
            "bot"
        );
    }
}

/* =====================================================
   18. MOBILE SIDEBAR
===================================================== */

function closeMobileSidebar() {
    document.querySelector(".sidebar")?.classList.remove("sidebar-open");
}

mobileMenuBtn?.addEventListener("click", () => {
    document.querySelector(".sidebar")?.classList.toggle("sidebar-open");
});

document.addEventListener("click", (event) => {
    const sidebar = document.querySelector(".sidebar");

    if (!sidebar || window.innerWidth > 760) return;

    if (
        sidebar.classList.contains("sidebar-open") &&
        !sidebar.contains(event.target) &&
        !mobileMenuBtn?.contains(event.target)
    ) {
        closeMobileSidebar();
    }
});

/* =====================================================
   19. KEYBOARD SUPPORT
===================================================== */

messageInput?.addEventListener("keydown", (event) => {
    if (
        event.key === "Enter" &&
        !event.shiftKey &&
        window.innerWidth > 600
    ) {
        event.preventDefault();
        chatForm?.requestSubmit();
    }
});

/* =====================================================
   20. START APPLICATION
===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    initializeTheme();
    setAuthMode(false);
    checkSession();
});
