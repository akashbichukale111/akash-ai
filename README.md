# 🚀 Akash AI Pro — v6.0

**Enterprise-grade AI Chatbot with 3-Engine Smart Routing**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2-6DB33F?logo=springboot&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.2-4479A1?logo=mysql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Kafka](https://img.shields.io/badge/Kafka-Streaming-231F20?logo=apachekafka&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-Fast%20Inference-F55036)
![OpenRouter](https://img.shields.io/badge/OpenRouter-Qwen%20Coder-8A2BE2)
![Tavily](https://img.shields.io/badge/Tavily-Web%20Search-14B8A6)
![License](https://img.shields.io/badge/License-MIT-lightgrey)

---

## 📖 Overview

Akash AI Pro is a full-stack AI assistant that automatically **routes every message to the best engine** for the job — code goes to a coding-specialist model, general chat goes to an ultra-fast model, live questions go through real web search, and image requests go to a free image generator. No manual model-picking needed; the app detects intent from keywords and routes automatically.

---

## 🧭 Architecture & Request Flow

```mermaid
flowchart TD
    U["👤 User types a message"] --> UI["⚛️ React Frontend<br/>(AkashAI-COMPLETE.jsx)"]

    UI --> RD{"🧠 detectRoute()<br/>keyword matcher"}

    RD -->|"code, debug, api, react, sql..."| CODE["⚡ OpenRouter API<br/>Qwen-2.5-Coder-32B"]
    RD -->|"latest, news, today, price..."| SEARCH["🔍 Tavily Search API"]
    RD -->|"draw, generate image, visualize..."| IMG["🖼️ Pollinations AI<br/>(free, no key)"]
    RD -->|"everything else"| GEN["🚀 Groq API<br/>Llama 3.3 70B / DeepSeek R1 / Mixtral"]

    SEARCH --> SYN["Groq synthesizes<br/>search results into an answer"]
    SYN --> OUT["💬 Response rendered in chat"]
    CODE --> OUT
    IMG --> OUT
    GEN --> OUT

    UI -. "not wired yet" .-> BE["☕ Spring Boot Backend<br/>(scaffold only)"]
    BE --> DB[("🗄️ MySQL")]
    BE --> CACHE[("⚡ Redis")]
    BE --> KAFKA[("📨 Kafka")]
```

> **Note:** Right now the React app calls OpenRouter / Groq / Tavily **directly from the browser**. The Spring Boot + MySQL + Redis + Kafka backend exists in the repo but isn't yet wired into this flow — see [Recommended Fix](#-recommended-architecture-fix) below.

### 🎬 Live animated version

![Live architecture demo](./docs/akash-ai-architecture.gif)

This GIF plays automatically on GitHub, LinkedIn, and anywhere images are supported — no click needed. For the fully interactive browser version with hover effects:

➡️ **[Open `docs/akash-ai-architecture.html`](./docs/akash-ai-architecture.html)** in any browser.

---

## ✨ Features

| Category | Details |
|---|---|
| 💬 Smart routing | Auto-detects code / search / image / general intent |
| 🌐 Multi-language | English, Hindi, Marathi, German, French, Spanish, Japanese, Chinese |
| 🎙️ Voice | Speech-to-text input + text-to-speech playback |
| 🔍 Live search | Tavily-powered real-time web answers with sources |
| 🖼️ Image generation | Pollinations AI, HD, no API key required |
| 📎 File attachments | Attach files for context-aware replies |
| 📥 Export | Download full chat as Markdown |
| 🗂️ Sessions | Multiple chat sessions, searchable history |
| ⚙️ Model picker | Switch between Groq models from the sidebar |

---

## 🗂️ Project Structure

```
akash-ai/
├── backend/                     # Spring Boot (Java 17)
│   ├── src/main/java/...AkashAIApplication.java
│   ├── src/main/resources/application.yml
│   └── pom.xml
├── frontend/                    # React app
│   ├── src/
│   │   ├── AkashAI-COMPLETE.jsx # Main app component
│   │   ├── akash-ai.css
│   │   └── index.js
│   ├── public/index.html
│   └── .env                     # ⚠️ NEVER commit this file
├── docker-compose.yml           # MySQL + Redis (backend/frontend commented out)
└── README.md
```

---

## ⚙️ Prerequisites

- Node.js 18+ and npm
- Java 17 + Maven
- Docker + Docker Compose (for MySQL & Redis)
- API keys: [OpenRouter](https://openrouter.ai), [Groq](https://console.groq.com), [Tavily](https://tavily.com)

---

## 🚀 Setup & Run

### 1. Environment variables
Copy your keys into `frontend/.env` (this file must stay out of git):
```
VITE_OPENROUTER_API_KEY=your_key_here
VITE_GROQ_API_KEY=your_key_here
VITE_TAVILY_API_KEY=your_key_here
```

### 2. Start supporting services (MySQL + Redis)
```bash
docker-compose up -d mysql redis
```

### 3. Run the backend (optional right now — not yet connected to chat flow)
```bash
cd backend
mvn spring-boot:run
```

### 4. Run the frontend
```bash
cd frontend
npm install
npm start
```

The app opens at `http://localhost:3000` (or the port your dev server prints).

---

## 🔒 Recommended Architecture Fix

Client-side API calls with `VITE_*` keys get bundled into the JavaScript sent to every visitor's browser — anyone can read them from DevTools → Network/Sources. Since a Spring Boot backend already exists in this repo, the safer setup is:

1. Move the OpenRouter / Groq / Tavily calls **into the Spring Boot backend** as REST endpoints (e.g. `/api/chat`, `/api/search`, `/api/image`).
2. Store the API keys only in the backend's environment (never prefixed with `VITE_`/`REACT_APP_`).
3. The React frontend calls **your own backend**, not the third-party APIs directly.
4. Rotate the three keys that were exposed during development before deploying anywhere public.

---

## 🧩 Tech Stack

**Frontend:** React 18, inline CSS-in-JS, Web Speech API
**Backend:** Spring Boot 3.2, Spring Data JPA, Spring Security, JWT (jjwt), Spring Kafka
**Data layer:** MySQL 8.2, Redis 7
**AI providers:** OpenRouter (Qwen-2.5-Coder-32B), Groq (Llama 3.3 / DeepSeek R1 / Mixtral), Tavily, Pollinations AI

---

## 📌 Status

- ✅ Frontend chat UI — working, feature-complete
- ✅ Smart routing logic — working
- ⚠️ Backend — scaffolded, not yet connected to chat flow
- ⚠️ API keys — currently client-side, needs backend proxy before production/public deploy

---

## 📄 License

MIT — free to use and modify.
