# CHATNOVA AI

**CHATNOVA** is an AI-powered chatbot web application built using Java Spring Boot, JavaScript, HTML, CSS, and Ollama.

It provides a simple and user-friendly interface where users can create accounts, chat with an AI assistant, and access their previous conversations.

## Features

- User Registration and Login
- AI-powered conversations using Ollama
- Persistent chat history
- Create new conversations
- Delete individual conversations
- Clear current conversation
- Markdown formatting in AI responses
- Formatted code blocks
- Responsive user interface
- H2 database integration

## Technologies Used

| Technology | Purpose |
|---|---|
| Java 21 | Backend programming |
| Spring Boot 3.5.6 | Backend framework |
| Spring Security | Authentication and security |
| JDBC | Database operations |
| H2 Database | Data storage |
| HTML | Webpage structure |
| CSS | Styling and responsive design |
| JavaScript | Frontend functionality |
| Ollama | Local AI integration |
| Llama 3.2 | AI language model |
| Maven | Build management |

## Project Requirements

Before running CHATNOVA, install:

1. Java 21 or compatible configured JDK
2. Apache Maven
3. Ollama
4. Llama 3.2 model

## Installation and Setup

### 1. Clone or Download the Project

Download the CHATNOVA project and open its root folder in VS Code.

### 2. Install the AI Model

Open a terminal and execute:

```bash
ollama pull llama3.2
```

### 3. Start Ollama

```bash
ollama serve
```

Keep Ollama running while using CHATNOVA.

### 4. Run the Spring Boot Application

Open another terminal in the project root directory and execute:

```bash
mvn spring-boot:run
```

### 5. Open CHATNOVA

Open your browser and visit:

```text
http://localhost:8081
```

Create an account or log in to start chatting.

## Database

CHATNOVA uses an H2 file-based database.

Database configuration:

```properties
spring.datasource.url=jdbc:h2:file:./data/chatnova;AUTO_SERVER=TRUE
spring.datasource.username=sa
spring.datasource.password=
spring.jpa.hibernate.ddl-auto=update
```

User accounts, conversations, and chat messages are stored in the database.

## Project Structure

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
├── data/
├── pom.xml
└── README.md
```

## Future Improvements

- Internet search integration
- Document upload and question answering
- Voice input and output
- Improved AI response handling
- Additional security improvements

## Developers

**Designed & Developed by:**

Srishti Kumari, Aditya Tomar & Armaan Farooqui

---

**CHATNOVA AI — Your Smart AI Assistant.**