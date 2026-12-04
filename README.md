# CHATNOVA AI – Your Smart AI Assistant

**CHATNOVA AI** is an AI-powered chatbot web application developed using Java Spring Boot, JavaScript, HTML, and CSS. It provides an interactive platform where users can communicate with an AI assistant, manage conversations, and access their previous chat history.

CHATNOVA is designed to provide an accessible and user-friendly AI experience with secure authentication, persistent data storage, and intelligent AI-powered responses.

## 🌐 Live Application

**Live Website:** https://chatnova-6jyd.onrender.com

**GitHub Repository:** https://github.com/srishtik324-sudo/CHATNOVA

## ✨ Features

- **User Authentication:** Secure user registration and login.
- **AI-Powered Conversations:** Intelligent responses using Google Gemini AI.
- **AI Fallback Support:** Groq integration as an additional AI provider.
- **Persistent Chat History:** Conversations are saved and can be accessed later.
- **New Chat:** Start separate conversations whenever required.
- **Delete Conversations:** Delete individual chat conversations.
- **Clear Chat:** Clear the current conversation.
- **Markdown Support:** Properly formatted AI responses.
- **Code Formatting:** Readable code blocks for programming-related answers.
- **Responsive UI:** User-friendly interface for desktop and mobile devices.
- **Database Integration:** Persistent storage using PostgreSQL.
- **Session Management:** Secure handling of authenticated user sessions.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Java 21 | Backend programming |
| Spring Boot 3.5.6 | Backend framework |
| Spring Security | Authentication and security |
| JDBC | Database connectivity |
| PostgreSQL (Neon) | Persistent data storage |
| HTML5 | Webpage structure |
| CSS3 | Styling and responsive design |
| JavaScript | Frontend functionality |
| Google Gemini AI | Primary AI integration |
| Groq API | Additional AI provider / fallback |
| Maven | Build management |
| Render | Application deployment |
| Git & GitHub | Version control and source code management |

## 🏗️ System Architecture

CHATNOVA follows a client-server architecture.

1. **Frontend Layer:** HTML, CSS, and JavaScript provide the user interface.
2. **Backend Layer:** Java Spring Boot handles application logic and API requests.
3. **Security Layer:** Spring Security manages authentication and session security.
4. **AI Integration Layer:** Gemini AI generates responses, with Groq as an additional provider.
5. **Database Layer:** PostgreSQL stores user accounts, conversations, and chat messages.
6. **Deployment Layer:** Render hosts the web application.

## 📋 Project Requirements

To run CHATNOVA locally, install:

1. Java Development Kit (JDK) 21
2. Apache Maven
3. Git
4. A PostgreSQL database (Neon or another compatible PostgreSQL instance)
5. Valid AI API credentials for the configured providers

## 🚀 Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/srishtik324-sudo/CHATNOVA.git
```

Navigate to the project directory:

```bash
cd CHATNOVA
```

### 2. Configure Environment Variables

Configure the required database connection details and AI API credentials.

The Gemini API key is provided through:

```text
GEMINI_API_KEY
```

Also configure the Groq API credential and PostgreSQL connection settings according to the application's configuration.

**Important:** Never upload API keys, passwords, or other sensitive credentials to GitHub.

### 3. Build the Application

```bash
mvn clean install
```

### 4. Run the Spring Boot Application

```bash
mvn spring-boot:run
```

### 5. Open CHATNOVA

Visit the following address in your browser:

```text
http://localhost:8081
```

Register an account or log in to start using CHATNOVA.

## 🗄️ Database

CHATNOVA uses **PostgreSQL hosted on Neon** for persistent data storage.

The database stores:

- User account information
- Conversation details
- Chat messages
- AI-generated responses

The application uses JDBC for database operations and Spring Security for authentication-related functionality.

## 🧪 Testing and Validation

The following application functionalities should be verified during testing:

| Test Case | Expected Result |
|---|---|
| User Registration | New account is created |
| User Login | Valid user can log in |
| Invalid Login | Authentication is rejected |
| New Conversation | New chat is created |
| AI Response | AI-generated response is displayed |
| Chat History | Previous conversations are accessible |
| Delete Conversation | Selected conversation is deleted |
| Clear Chat | Current conversation is cleared |
| Database Persistence | Saved data remains available |
| Responsive Interface | Interface adapts to different screen sizes |

## 📁 Project Structure

```text
CHATNOVA/
│
├── src/
│   └── main/
│       ├── java/
│       │   └── com/chatnova/
│       │       ├── controller/
│       │       ├── model/
│       │       ├── repository/
│       │       ├── service/
│       │       └── config/
│       │
│       └── resources/
│           ├── static/
│           │   ├── index.html
│           │   ├── style.css
│           │   └── script.js
│           │
│           └── application.properties
│
├── pom.xml
└── README.md
```

## 💡 Future Enhancements

- Internet search integration
- Document upload and question answering
- Voice input and output
- Enhanced AI response capabilities
- Additional security improvements

## 👨‍💻 Developers

**Designed & Developed by:**

- Srishti Kumari
- Aditya Tomar
- Armaan Farooqui

## 📌 Conclusion

CHATNOVA AI demonstrates the integration of modern web technologies, Java-based backend development, database management, authentication, and artificial intelligence.

The project aims to provide a simple, accessible, and intelligent chatbot experience for learning, programming assistance, and everyday queries.

---

**CHATNOVA AI — Your Smart AI Assistant.**
