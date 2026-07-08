/**
 * AKASH AI PRO — v6.0
 * Smart Routing:
 *   ⚡ Code  → Qwen-2.5-Coder-32B (OpenRouter)
 *   🚀 Fast  → Llama-3.3-70B / DeepSeek-R1 (Groq)
 *   🔍 Search → Tavily Real Web Search
 *   🖼️ Image  → Pollinations AI
 */

import React, {
  useState, useRef, useEffect, useCallback, useMemo,
} from "react";

// ─── API Keys (injected from .env) ───────────────────────────────────────────
const OPENROUTER_KEY =
  import.meta.env?.VITE_OPENROUTER_API_KEY ||
  process.env?.REACT_APP_OPENROUTER_API_KEY || "";
const GROQ_KEY =
  import.meta.env?.VITE_GROQ_API_KEY ||
  process.env?.REACT_APP_GROQ_API_KEY || "";
const TAVILY_KEY =
  import.meta.env?.VITE_TAVILY_API_KEY ||
  process.env?.REACT_APP_TAVILY_API_KEY || "";

// ─── Models ──────────────────────────────────────────────────────────────────
const GROQ_MODELS = {
  "llama-3.3-70b-versatile": "🦙 Llama 3.3 70B",
  "deepseek-r1-distill-llama-70b": "🧠 DeepSeek R1",
  "llama3-8b-8192": "⚡ Llama 3 8B (Fast)",
  "mixtral-8x7b-32768": "🌪 Mixtral 8x7B",
};
const QWEN_MODEL = "qwen/qwen-2.5-coder-32b-instruct";

// ─── Languages ───────────────────────────────────────────────────────────────
const LANGUAGES = {
  english:  { label: "English",  code: "en-US", flag: "🇬🇧" },
  hindi:    { label: "हिंदी",    code: "hi-IN", flag: "🇮🇳" },
  marathi:  { label: "मराठी",   code: "mr-IN", flag: "🇮🇳" },
  german:   { label: "Deutsch",  code: "de-DE", flag: "🇩🇪" },
  french:   { label: "Français", code: "fr-FR", flag: "🇫🇷" },
  spanish:  { label: "Español",  code: "es-ES", flag: "🇪🇸" },
  japanese: { label: "日本語",   code: "ja-JP", flag: "🇯🇵" },
  chinese:  { label: "中文",     code: "zh-CN", flag: "🇨🇳" },
};

// ─── Keyword Detection ────────────────────────────────────────────────────────
const CODE_RX = /\b(code|function|class|debug|error|fix|implement|write|build|create|api|sql|python|java|javascript|typescript|rust|golang|script|algorithm|regex|snippet|refactor|optimize|test|unit.?test|spring|react|fastapi|express|docker|kubernetes|yaml|json|xml|html|css|bash|shell|cli|endpoint|controller|repository|service|component)\b/i;
const IMAGE_RX = /\b(generate image|create image|draw|illustrate|picture of|image of|visualize|art of|show me a)\b/i;
const SEARCH_RX = /\b(search|latest|today|current|news|2024|2025|2026|recent|live|trending|who is|what happened|price of|weather)\b/i;

const QUICK_PROMPTS = [
  { label: "⚡ Spring Boot", text: "Generate a production-ready Spring Boot REST API with exception handling, Swagger docs, and pagination" },
  { label: "🐍 FastAPI",     text: "Create a Python FastAPI app with async endpoints, Pydantic models, and JWT auth middleware" },
  { label: "🗄️ MySQL Schema", text: "Design a scalable MySQL schema for a multi-tenant SaaS with proper indexes and foreign keys" },
  { label: "☸️ K8s Deploy",  text: "Write a production Kubernetes deployment YAML with HPA, resource limits, and liveness probes" },
  { label: "⚛️ React Hook",  text: "Build a custom React hook for infinite scroll with debouncing, error boundaries, and loading states" },
  { label: "🔍 Web Search",  text: "Search latest AI news today and summarize key developments" },
  { label: "📊 System Design", text: "Design a scalable microservices architecture for a ride-sharing app like Uber" },
  { label: "🧪 Unit Tests",  text: "Write comprehensive Jest unit tests with mocks for a user authentication service" },
];

// ─── Utilities ────────────────────────────────────────────────────────────────
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

function detectRoute(text) {
  if (IMAGE_RX.test(text))  return "image";
  if (CODE_RX.test(text))   return "code";
  if (SEARCH_RX.test(text)) return "search";
  return "general";
}

async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload  = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// ─── API Callers ──────────────────────────────────────────────────────────────
async function callGroq(userMessage, history, systemPrompt, model) {
  if (!GROQ_KEY) throw new Error("Missing Groq API key (VITE_GROQ_API_KEY)");
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.slice(-14).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: typeof m.content === "string" ? m.content : "",
    })),
    { role: "user", content: userMessage },
  ];
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 8192 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Groq error ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response from Groq");
  return text;
}

async function callQwen(userMessage, history, systemPrompt) {
  if (!OPENROUTER_KEY) throw new Error("Missing OpenRouter API key (VITE_OPENROUTER_API_KEY)");
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.slice(-12).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: typeof m.content === "string" ? m.content : "",
    })),
    { role: "user", content: userMessage },
  ];
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "HTTP-Referer": "https://akash-ai.app",
      "X-Title": "Akash AI Pro",
    },
    body: JSON.stringify({ model: QWEN_MODEL, messages, temperature: 0.15, max_tokens: 8192 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `OpenRouter error ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response from Qwen");
  return text;
}

async function callTavily(query) {
  if (!TAVILY_KEY) throw new Error("Missing Tavily API key (VITE_TAVILY_API_KEY)");
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: TAVILY_KEY,
      query,
      search_depth: "advanced",
      include_answer: true,
      include_raw_content: false,
      max_results: 6,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || `Tavily error ${res.status}`);
  }
  return await res.json();
}

async function generateImage(prompt) {
  const enc = encodeURIComponent(`${prompt}, ultra HD, professional digital art, cinematic, 8k`);
  const seed = Math.floor(Math.random() * 9_999_999);
  return `https://image.pollinations.ai/prompt/${enc}?width=832&height=512&seed=${seed}&nologo=true&enhance=true`;
}

// ─── Markdown Parser ──────────────────────────────────────────────────────────
function parseMarkdown(content) {
  const parts = [];
  const rx = /```(\w*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = rx.exec(content)) !== null) {
    if (m.index > last) parts.push({ type: "text", content: content.slice(last, m.index) });
    parts.push({ type: "code", lang: m[1] || "text", content: m[2].trim() });
    last = m.index + m[0].length;
  }
  if (last < content.length) parts.push({ type: "text", content: content.slice(last) });
  return parts;
}

function mdToHtml(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`\n]+)`/g, '<code class="ic">$1</code>')
    .replace(/^### (.*)/gm, "<h3>$1</h3>")
    .replace(/^## (.*)/gm,  "<h2>$1</h2>")
    .replace(/^# (.*)/gm,   "<h1>$1</h1>")
    .replace(/^\s*[-•]\s(.+)/gm, "<li>$1</li>")
    .replace(/(<li>.*?<\/li>(\n|$))+/gs, "<ul>$&</ul>")
    .replace(/\n{2,}/g, "<br/><br/>")
    .replace(/\n/g, "<br/>");
}

// ─── Sub-Components ───────────────────────────────────────────────────────────
function Dots() {
  return (
    <div style={{ display: "flex", gap: 5, padding: "4px 0" }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{
          width: 7, height: 7, borderRadius: "50%",
          background: "#a78bfa",
          display: "inline-block",
          animation: `bounce 1.2s ${i * 0.2}s ease-in-out infinite`,
        }}/>
      ))}
    </div>
  );
}

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}
      style={{
        padding: "3px 10px", borderRadius: 6, cursor: "pointer", fontSize: 11,
        border: "1px solid rgba(255,255,255,0.1)",
        background: copied ? "rgba(16,185,129,0.15)" : "rgba(255,255,255,0.05)",
        color: copied ? "#10b981" : "#94a3b8",
        transition: "all 0.2s",
      }}
    >
      {copied ? "✅ Copied" : "📋 Copy"}
    </button>
  );
}

function CodeBlock({ lang, content }) {
  const LC = {
    java: "#f89820", python: "#3b82f6", javascript: "#f7df1e", typescript: "#3178c6",
    sql: "#00b4d8", yaml: "#ff6b6b", bash: "#4ade80", shell: "#4ade80",
    go: "#00add8", rust: "#f74c00", text: "#94a3b8",
  };
  return (
    <div style={{ borderRadius: 12, overflow: "hidden", margin: "10px 0", border: "1px solid rgba(255,255,255,0.07)", background: "#0d1117" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 14px", background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: LC[lang] || "#94a3b8" }}>{lang}</span>
        <CopyBtn text={content} />
      </div>
      <pre style={{ margin: 0, padding: "14px 16px", overflowX: "auto", fontSize: 12.5, lineHeight: 1.65, color: "#e6edf3", fontFamily: "'JetBrains Mono','Fira Code',monospace" }}>
        <code>{content}</code>
      </pre>
    </div>
  );
}

function SearchResults({ results, answer }) {
  return (
    <div>
      {answer && (
        <div style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontSize: 13.5, lineHeight: 1.7, color: "#e2e8f0" }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "#818cf8", marginBottom: 6 }}>📋 Summary</div>
          {answer}
        </div>
      )}
      {results?.map((r, i) => (
        <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: 8, padding: "9px 12px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 9, textDecoration: "none", transition: "all 0.18s" }}
          onMouseEnter={e => e.currentTarget.style.borderColor = "rgba(99,102,241,0.35)"}
          onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)"}
        >
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "#818cf8", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>🔗 {r.title}</div>
          <div style={{ fontSize: 11.5, color: "#94a3b8", lineHeight: 1.5 }}>{r.content?.slice(0, 130)}…</div>
        </a>
      ))}
    </div>
  );
}

function RouteTag({ route }) {
  const MAP = {
    code:    { bg: "rgba(59,130,246,0.12)",  color: "#60a5fa", border: "rgba(59,130,246,0.25)",  label: "⚡ Qwen Coder" },
    general: { bg: "rgba(168,85,247,0.12)",  color: "#c084fc", border: "rgba(168,85,247,0.25)",  label: "🚀 Groq Fast" },
    search:  { bg: "rgba(20,184,166,0.12)",  color: "#2dd4bf", border: "rgba(20,184,166,0.25)",  label: "🔍 Tavily Search" },
    image:   { bg: "rgba(251,191,36,0.12)",  color: "#fbbf24", border: "rgba(251,191,36,0.25)",  label: "🖼️ Pollinations" },
  };
  const s = MAP[route] || MAP.general;
  return (
    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 10, background: s.bg, color: s.color, border: `1px solid ${s.border}`, fontWeight: 600 }}>
      {s.label}
    </span>
  );
}

function Message({ msg, onSpeak, speaking, onImprove }) {
  const isUser = msg.role === "user";
  const parts  = useMemo(() => (msg.role === "assistant" && msg.content ? parseMarkdown(msg.content) : null), [msg.content, msg.role]);

  return (
    <div style={{ display: "flex", gap: 12, flexDirection: isUser ? "row-reverse" : "row", alignItems: "flex-start", maxWidth: 880, marginLeft: isUser ? "auto" : 0, width: "100%", animation: "fadeIn 0.22s ease" }}>
      <div style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, background: isUser ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "rgba(99,102,241,0.1)", border: isUser ? "none" : "1px solid rgba(99,102,241,0.18)" }}>
        {isUser ? "👤" : "🤖"}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          background: isUser ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : msg.isError ? "rgba(239,68,68,0.07)" : "rgba(20,20,46,0.95)",
          borderRadius: isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
          padding: "13px 16px",
          border: isUser ? "none" : msg.isError ? "1px solid rgba(239,68,68,0.22)" : "1px solid rgba(99,102,241,0.13)",
          boxShadow: isUser ? "0 4px 18px rgba(99,102,241,0.28)" : "0 2px 14px rgba(0,0,0,0.3)",
          backdropFilter: "blur(12px)",
        }}>
          {isUser ? (
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: "#fff", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{msg.content}</p>
          ) : msg.imageUrl ? (
            <div>
              <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#94a3b8" }}>Here's your generated image:</p>
              <img src={msg.imageUrl} alt="Generated" style={{ maxWidth: "100%", borderRadius: 10, border: "1px solid rgba(99,102,241,0.2)" }} onError={(e) => { e.target.style.display="none"; }} />
            </div>
          ) : msg.searchData ? (
            <div>
              <SearchResults results={msg.searchData.results} answer={msg.searchData.answer} />
              {msg.content && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)", fontSize: 13.5, lineHeight: 1.7, color: "#e2e8f0" }}>
                  {parts?.map((p, i) => p.type === "code" ? <CodeBlock key={i} lang={p.lang} content={p.content} /> : <span key={i} dangerouslySetInnerHTML={{ __html: mdToHtml(p.content) }} />)}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 14, lineHeight: 1.75, color: "#e2e8f0" }}>
              {parts?.map((p, i) => p.type === "code" ? <CodeBlock key={i} lang={p.lang} content={p.content} /> : <span key={i} dangerouslySetInnerHTML={{ __html: mdToHtml(p.content) }} />)}
            </div>
          )}
          {msg.attachmentNames?.length > 0 && (
            <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 4 }}>
              {msg.attachmentNames.map((n, i) => (
                <span key={i} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 20, background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)" }}>📎 {n}</span>
              ))}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, color: "rgba(148,163,184,0.5)" }}>{fmtTime(msg.ts)}</span>
            {msg.route && <RouteTag route={msg.route} />}
            {msg.latency && <span style={{ fontSize: 10, color: "rgba(148,163,184,0.4)" }}>{msg.latency}ms</span>}
            {!isUser && !msg.imageUrl && (
              <>
                <CopyBtn text={msg.content || ""} />
                <button onClick={() => onSpeak(msg)} style={{ background: speaking === msg.id ? "rgba(239,68,68,0.12)" : "transparent", border: "none", color: speaking === msg.id ? "#ef4444" : "#64748b", fontSize: 11, cursor: "pointer", padding: "3px 8px", borderRadius: 6 }}>
                  {speaking === msg.id ? "⏹ Stop" : "🔊 Speak"}
                </button>
                <button onClick={() => onImprove(msg.content || "")} style={{ background: "transparent", border: "none", color: "#64748b", fontSize: 11, cursor: "pointer", padding: "3px 8px", borderRadius: 6 }}>🔄 Improve</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function AkashAIPro() {
  const missingKeys = useMemo(() => {
    const m = [];
    if (!OPENROUTER_KEY) m.push("OpenRouter (VITE_OPENROUTER_API_KEY)");
    if (!GROQ_KEY)       m.push("Groq (VITE_GROQ_API_KEY)");
    if (!TAVILY_KEY)     m.push("Tavily (VITE_TAVILY_API_KEY)");
    return m;
  }, []);

  const WELCOME = `🚀 **Welcome to Akash AI Pro — v6.0**

Powered by **three specialized AI engines** for maximum performance:

| Route | Engine | Best For |
|---|---|---|
| ⚡ Code | Qwen-2.5-Coder-32B | Any programming task |
| 🚀 General | Groq Llama 3.3 70B | Analysis, writing, Q&A |
| 🔍 Search | Tavily Real-time | News, facts, live data |
| 🖼️ Image | Pollinations AI | Image generation |

**New in v6:** Real web search via Tavily • Groq ultra-fast inference • Model selector • Latency tracking • Enhanced code blocks

Try a quick prompt below or ask me anything!`;

  const [messages, setMessages] = useState([{ id: uid(), role: "assistant", ts: new Date(), content: WELCOME }]);
  const [input,       setInput]       = useState("");
  const [loading,     setLoading]     = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [language,    setLanguage]    = useState("english");
  const [webSearch,   setWebSearch]   = useState(true);
  const [speaking,    setSpeaking]    = useState(null);
  const [listening,   setListening]   = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sessions,    setSessions]    = useState([{ id: "s1", name: "New Chat", active: true }]);
  const [groqModel,   setGroqModel]   = useState("llama-3.3-70b-versatile");
  const [showInfo,    setShowInfo]    = useState(false);
  const [confirmClear,setConfirmClear]= useState(false);
  const [thinkingLabel, setThinkingLabel] = useState("Thinking…");

  const bottomRef   = useRef(null);
  const textRef     = useRef(null);
  const fileRef     = useRef(null);
  const recogRef    = useRef(null);
  const infoPanelRef= useRef(null);

  const t = LANGUAGES[language];

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  useEffect(() => {
    if (textRef.current) {
      textRef.current.style.height = "auto";
      textRef.current.style.height = Math.min(textRef.current.scrollHeight, 160) + "px";
    }
  }, [input]);

  useEffect(() => {
    const h = (e) => { if (showInfo && infoPanelRef.current && !infoPanelRef.current.contains(e.target)) setShowInfo(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showInfo]);

  const systemPrompt = useMemo(() => (
    `You are Akash AI Pro, an elite enterprise software and knowledge assistant. Language: ${t.label}. ` +
    `Respond in ${language === "english" ? "English" : `${t.label} (keep code/technical terms in English)`}. ` +
    `For code: write production-ready, well-commented code with error handling. ` +
    `For analysis: be structured, precise, and insightful. Format responses with markdown.`
  ), [language, t]);

  const history = useMemo(() => messages.filter((m) => !m.imageUrl && !m.searchData), [messages]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text && attachments.length === 0) return;
    if (loading) return;

    const userMsg = { id: uid(), role: "user", ts: new Date(), content: text, attachmentNames: attachments.map((a) => a.name) };
    setMessages((p) => [...p, userMsg]);
    setInput("");
    const pendingAttachments = [...attachments];
    setAttachments([]);
    setLoading(true);

    const THINKING_MSGS = { code: "Generating code…", search: "Searching the web…", image: "Creating image…", general: "Thinking…" };
    const route = detectRoute(text);
    setThinkingLabel(THINKING_MSGS[route] || "Thinking…");

    try {
      const t0 = Date.now();
      let responseText = "";
      let imageUrl     = null;
      let searchData   = null;

      if (route === "image") {
        imageUrl = await generateImage(text);

      } else if (route === "search" && webSearch && pendingAttachments.length === 0) {
        // Tavily → summarize with Groq
        const tv = await callTavily(text);
        searchData = { results: tv.results || [], answer: tv.answer || "" };
        const context = tv.results?.map((r, i) => `[${i+1}] ${r.title}\n${r.content}`).join("\n\n") || "";
        const synthesisPrompt = `Using these search results, answer the user query "${text}" accurately and comprehensively:\n\n${context}`;
        responseText = await callGroq(synthesisPrompt, [], systemPrompt, groqModel);

      } else if (route === "code" && pendingAttachments.length === 0) {
        responseText = await callQwen(text, history, systemPrompt);

      } else {
        // Groq handles general + file prompts (text description for files)
        let prompt = text;
        if (pendingAttachments.length > 0) {
          prompt += `\n\n[User attached: ${pendingAttachments.map((a) => a.name).join(", ")}. Analyze based on file names and context.]`;
        }
        responseText = await callGroq(prompt, history, systemPrompt, groqModel);
      }

      const latency = Date.now() - t0;
      setMessages((p) => [...p, {
        id: uid(), role: "assistant", ts: new Date(),
        content: responseText, imageUrl, searchData,
        route: route === "image" ? "image" : route,
        latency,
      }]);
    } catch (err) {
      setMessages((p) => [...p, {
        id: uid(), role: "assistant", ts: new Date(), isError: true,
        content: `❌ **Error:** ${err.message}\n\nCheck your API keys in the .env file and ensure they're valid.`,
      }]);
    } finally {
      setLoading(false);
    }
  }, [input, attachments, loading, history, systemPrompt, webSearch, groqModel]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files);
    const processed = await Promise.all(files.map(async (f) => ({
      name: f.name, mimeType: f.type, base64: await fileToBase64(f),
    })));
    setAttachments((p) => [...p, ...processed]);
    e.target.value = "";
  };

  const handleSpeak = (msg) => {
    if (!window.speechSynthesis) return;
    if (speaking === msg.id) { window.speechSynthesis.cancel(); setSpeaking(null); return; }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(
      (msg.content || "").replace(/```[\s\S]*?```/g, "code block").replace(/[#*_`[\]]/g, "").slice(0, 2000)
    );
    utt.lang = t.code;
    utt.onstart = () => setSpeaking(msg.id);
    utt.onend = utt.onerror = () => setSpeaking(null);
    window.speechSynthesis.speak(utt);
  };

  const handleListen = () => {
    if (!window.SpeechRecognition && !window.webkitSpeechRecognition) { alert("Speech recognition not supported in this browser"); return; }
    if (listening) { recogRef.current?.stop(); setListening(false); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    recogRef.current = r;
    r.lang = t.code; r.continuous = false; r.interimResults = true;
    r.onstart  = () => setListening(true);
    r.onend    = () => setListening(false);
    r.onerror  = () => setListening(false);
    r.onresult = (e) => {
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal) final += e.results[i][0].transcript + " ";
      if (final) setInput((p) => p + final);
    };
    r.start();
  };

  const exportChat = () => {
    const txt = messages.map((m) => `[${m.role === "user" ? "You" : "Akash AI Pro"}] ${fmtTime(m.ts)}\n${m.content || ""}`).join("\n\n---\n\n");
    const blob = new Blob([`# Akash AI Pro Export — ${new Date().toLocaleString()}\n\n${txt}`], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `akash-ai-pro-${Date.now()}.md`;
    a.click();
  };

  const newChat = () => {
    setSessions((p) => [...p.map((s) => ({ ...s, active: false })), { id: uid(), name: `Chat ${p.length + 1}`, active: true }]);
    setMessages([messages[0]]);
  };

  const filtered = searchQuery
    ? messages.filter((m) => (m.content || "").toLowerCase().includes(searchQuery.toLowerCase()))
    : messages;

  // ── Palette ──────────────────────────────────────────────────────────────────
  const BG       = "#07071a";
  const SIDEBAR  = "#0a0a1e";
  const HEADER   = "rgba(10,10,30,0.95)";
  const BORDER   = "rgba(99,102,241,0.13)";
  const TEXT     = "#e2e8f0";
  const MUTED    = "#64748b";
  const ACCENT   = "#6366f1";
  const INPUT_BG = "rgba(15,15,40,0.9)";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        html,body,#root{height:100%;font-family:'Inter',-apple-system,sans-serif}

        @keyframes bounce {
          0%,100%{transform:translateY(0);opacity:.45}
          50%{transform:translateY(-7px);opacity:1}
        }
        @keyframes fadeIn {
          from{opacity:0;transform:translateY(8px)}
          to{opacity:1;transform:translateY(0)}
        }
        @keyframes pulse {
          0%,100%{opacity:1}50%{opacity:.3}
        }
        @keyframes shimmer {
          0%{background-position:-200% center}
          100%{background-position:200% center}
        }

        ::-webkit-scrollbar{width:3px;height:3px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,.2);border-radius:4px}
        ::-webkit-scrollbar-track{background:transparent}

        .hov-row:hover{background:rgba(99,102,241,.08)!important}
        .hov-btn:hover{background:rgba(99,102,241,.1)!important;color:#818cf8!important}
        .hov-chip:hover{background:rgba(99,102,241,.12)!important;border-color:rgba(99,102,241,.4)!important;color:#818cf8!important}

        strong{font-weight:700} em{font-style:italic}
        h1{font-size:17px;font-weight:700;margin:6px 0 3px;color:#c4b5fd}
        h2{font-size:15px;font-weight:700;margin:5px 0 3px;color:#c4b5fd}
        h3{font-size:14px;font-weight:700;margin:4px 0 2px;color:#c4b5fd}
        ul{padding-left:18px;margin:4px 0}li{margin:2px 0}
        table{border-collapse:collapse;width:100%;margin:8px 0;font-size:12.5px}
        th,td{border:1px solid rgba(255,255,255,0.08);padding:6px 10px;text-align:left}
        th{background:rgba(99,102,241,0.1);color:#a78bfa;font-weight:600}
        tr:nth-child(even) td{background:rgba(255,255,255,0.02)}

        .ic{background:rgba(99,102,241,.18);padding:1px 6px;border-radius:4px;font-family:'JetBrains Mono',monospace;font-size:12px;color:#a78bfa}

        select option{background:#12122a;color:#e2e8f0}
      `}</style>

      <div style={{ display: "flex", height: "100vh", background: BG, color: TEXT, overflow: "hidden" }}>

        {/* ── Sidebar ──────────────────────────────────────────────────────── */}
        <div style={{
          width: sidebarOpen ? 264 : 0, minWidth: sidebarOpen ? 264 : 0,
          background: SIDEBAR,
          borderRight: `1px solid ${BORDER}`,
          display: "flex", flexDirection: "column",
          overflow: "hidden",
          transition: "all 0.3s cubic-bezier(.4,0,.2,1)",
          flexShrink: 0,
          boxShadow: "2px 0 24px rgba(0,0,0,.4)",
        }}>
          {/* Logo */}
          <div style={{ padding: "18px 16px 14px", borderBottom: `1px solid ${BORDER}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: "linear-gradient(135deg,#6366f1,#8b5cf6,#a78bfa)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, boxShadow: "0 4px 16px rgba(99,102,241,.45)" }}>🚀</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 17, letterSpacing: 1.5, background: "linear-gradient(135deg,#818cf8,#c4b5fd)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>AKASH AI</div>
                <div style={{ fontSize: 10, color: MUTED, letterSpacing: 0.5 }}>Pro v6.0 · Enterprise</div>
              </div>
            </div>
            <button onClick={newChat} style={{
              width: "100%", padding: "9px 0", borderRadius: 10,
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              border: "none", color: "#fff", fontWeight: 700, fontSize: 13,
              cursor: "pointer", boxShadow: "0 4px 14px rgba(99,102,241,.35)",
              transition: "opacity 0.2s",
            }}>
              ✏️ New Chat
            </button>
          </div>

          {/* Sidebar Content */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages…"
              style={{
                width: "100%", padding: "7px 12px", borderRadius: 9,
                border: `1px solid ${BORDER}`, background: "rgba(255,255,255,.04)",
                color: TEXT, fontSize: 12, outline: "none", marginBottom: 14,
              }}
            />

            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: MUTED, marginBottom: 7 }}>Sessions</div>
            {sessions.map((s) => (
              <div key={s.id} className="hov-row" style={{
                padding: "8px 10px", borderRadius: 8, fontSize: 13, cursor: "pointer", marginBottom: 3,
                background: s.active ? "rgba(99,102,241,.14)" : "transparent",
                color: s.active ? "#818cf8" : TEXT, display: "flex", alignItems: "center", gap: 7,
              }}>
                💬 {s.name}
              </div>
            ))}

            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: MUTED, margin: "16px 0 7px" }}>Quick Prompts</div>
            {QUICK_PROMPTS.map((p, i) => (
              <div key={i} className="hov-row" onClick={() => setInput(p.text)} style={{
                padding: "7px 10px", borderRadius: 8, fontSize: 12, cursor: "pointer",
                marginBottom: 3, color: MUTED,
              }}>
                {p.label}
              </div>
            ))}

            {/* Model Selector */}
            <div style={{ marginTop: 20, padding: "12px", background: "rgba(99,102,241,.06)", borderRadius: 10, border: `1px solid ${BORDER}` }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: MUTED, marginBottom: 8 }}>🚀 Groq Model</div>
              {Object.entries(GROQ_MODELS).map(([k, v]) => (
                <div key={k} onClick={() => setGroqModel(k)} className="hov-row" style={{
                  padding: "6px 8px", borderRadius: 7, fontSize: 12, cursor: "pointer", marginBottom: 3,
                  background: groqModel === k ? "rgba(99,102,241,.2)" : "transparent",
                  color: groqModel === k ? "#818cf8" : MUTED,
                  border: groqModel === k ? `1px solid rgba(99,102,241,.3)` : "1px solid transparent",
                }}>
                  {v}
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar Footer */}
          <div style={{ padding: "10px 14px", borderTop: `1px solid ${BORDER}` }}>
            <button className="hov-btn" onClick={exportChat} style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "none", background: "transparent", color: MUTED, fontSize: 12, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 7, marginBottom: 3 }}>
              📥 Export Chat
            </button>
            <button className="hov-btn" onClick={() => setConfirmClear(true)} style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "none", background: "transparent", color: "#ef4444", fontSize: 12, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 7 }}>
              🗑️ Clear History
            </button>
          </div>
        </div>

        {/* ── Main Area ────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* Missing keys banner */}
          {missingKeys.length > 0 && (
            <div style={{ background: "rgba(239,68,68,0.1)", borderBottom: "1px solid rgba(239,68,68,0.25)", color: "#fca5a5", fontSize: 12.5, padding: "8px 18px", flexShrink: 0 }}>
              ⚠️ Missing API key(s): <strong>{missingKeys.join(", ")}</strong>. Add to your <code className="ic">.env</code> and restart.
            </div>
          )}

          {/* Header */}
          <div style={{
            background: HEADER, borderBottom: `1px solid ${BORDER}`, height: 62,
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "0 18px", flexShrink: 0, backdropFilter: "blur(16px)",
            boxShadow: "0 1px 24px rgba(0,0,0,.35)",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button onClick={() => setSidebarOpen((s) => !s)} style={{ width: 34, height: 34, borderRadius: 8, border: "none", background: "rgba(255,255,255,.05)", color: TEXT, cursor: "pointer", fontSize: 16 }}>☰</button>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 8px #10b981", animation: "pulse 2.2s infinite" }} />
                <span style={{ fontSize: 12, color: "#10b981", fontWeight: 600 }}>Online</span>
              </div>
            </div>

            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: 1.2, background: "linear-gradient(90deg,#818cf8,#c4b5fd,#818cf8)", backgroundSize: "200% auto", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", animation: "shimmer 4s linear infinite" }}>
              AKASH AI PRO — Enterprise Intelligence
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                onClick={() => setWebSearch((s) => !s)}
                style={{
                  padding: "5px 11px", borderRadius: 8, fontSize: 12, cursor: "pointer", fontWeight: 600,
                  border: `1px solid ${webSearch ? "rgba(99,102,241,.4)" : BORDER}`,
                  background: webSearch ? "rgba(99,102,241,.12)" : "transparent",
                  color: webSearch ? "#818cf8" : MUTED,
                  transition: "all 0.2s",
                }}
              >
                {webSearch ? "🔍 Search ON" : "🔍 Search OFF"}
              </button>

              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                style={{ padding: "5px 9px", borderRadius: 8, border: `1px solid ${BORDER}`, background: "rgba(255,255,255,.05)", color: TEXT, fontSize: 12, cursor: "pointer", outline: "none" }}
              >
                {Object.entries(LANGUAGES).map(([k, v]) => (
                  <option key={k} value={k}>{v.flag} {v.label}</option>
                ))}
              </select>

              <div ref={infoPanelRef} style={{ position: "relative" }}>
                <button onClick={() => setShowInfo((s) => !s)} style={{ width: 34, height: 34, borderRadius: 8, border: "none", background: "rgba(255,255,255,.05)", color: TEXT, cursor: "pointer", fontSize: 16 }}>⚙️</button>
                {showInfo && (
                  <div style={{
                    position: "absolute", top: 42, right: 0, width: 270,
                    background: "#0c0c22", border: `1px solid ${BORDER}`,
                    borderRadius: 14, padding: 16, zIndex: 1000,
                    boxShadow: "0 20px 60px rgba(0,0,0,.6)",
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: MUTED, marginBottom: 10 }}>Routing Info</div>
                    <div style={{ fontSize: 12, lineHeight: 1.8, color: TEXT }}>
                      <div style={{ marginBottom: 6 }}><span style={{ color: "#60a5fa", fontWeight: 700 }}>⚡ Code → Qwen-2.5-Coder-32B</span><br /><span style={{ color: MUTED }}>OpenRouter · max 8192 tokens</span></div>
                      <div style={{ marginBottom: 6 }}><span style={{ color: "#c084fc", fontWeight: 700 }}>🚀 General → {GROQ_MODELS[groqModel]}</span><br /><span style={{ color: MUTED }}>Groq · ultra-fast inference</span></div>
                      <div style={{ marginBottom: 6 }}><span style={{ color: "#2dd4bf", fontWeight: 700 }}>🔍 Search → Tavily Advanced</span><br /><span style={{ color: MUTED }}>6 results · synthesized by Groq</span></div>
                      <div><span style={{ color: "#fbbf24", fontWeight: 700 }}>🖼️ Image → Pollinations AI</span><br /><span style={{ color: MUTED }}>HD · say "generate image of…"</span></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px 8px", display: "flex", flexDirection: "column", gap: 16 }}>
            {filtered.map((msg) => (
              <Message
                key={msg.id} msg={msg}
                onSpeak={handleSpeak} speaking={speaking}
                onImprove={(c) => setInput(`Please improve, expand, and enhance this response:\n\n${c.slice(0, 400)}…`)}
              />
            ))}
            {loading && (
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", animation: "fadeIn 0.22s ease" }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(99,102,241,.1)", border: "1px solid rgba(99,102,241,.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0 }}>🤖</div>
                <div style={{ padding: "13px 16px", background: "rgba(20,20,46,0.95)", borderRadius: "4px 16px 16px 16px", border: "1px solid rgba(99,102,241,.13)", backdropFilter: "blur(12px)" }}>
                  <div style={{ fontSize: 12, color: "#818cf8", marginBottom: 6, fontWeight: 600 }}>{thinkingLabel}</div>
                  <Dots />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Area */}
          <div style={{ borderTop: `1px solid ${BORDER}`, background: HEADER, padding: "10px 18px 14px", flexShrink: 0, backdropFilter: "blur(16px)" }}>
            {attachments.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                {attachments.map((a, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 20, fontSize: 12, background: "rgba(99,102,241,.1)", border: `1px solid ${BORDER}`, color: "#818cf8" }}>
                    📎 {a.name}
                    <button onClick={() => setAttachments((p) => p.filter((_, j) => j !== i))} style={{ background: "none", border: "none", cursor: "pointer", color: MUTED, fontSize: 13 }}>✕</button>
                  </div>
                ))}
              </div>
            )}

            {listening && (
              <div style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 7 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444", animation: "pulse 0.8s infinite" }} />
                <span style={{ fontSize: 12, color: "#ef4444" }}>Listening… speak now</span>
                <button onClick={handleListen} style={{ fontSize: 11, color: "#ef4444", background: "none", border: "none", cursor: "pointer" }}>Stop</button>
              </div>
            )}

            <div style={{
              display: "flex", alignItems: "flex-end", gap: 8,
              background: INPUT_BG, borderRadius: 14,
              border: `1.5px solid ${BORDER}`,
              padding: "6px 8px 6px 12px",
              boxShadow: "inset 0 2px 10px rgba(0,0,0,.25)",
              backdropFilter: "blur(12px)",
            }}>
              <label htmlFor="ak-file" style={{ width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 8, cursor: "pointer", fontSize: 18, color: MUTED, flexShrink: 0 }} title="Attach file">📎</label>
              <input id="ak-file" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.csv,.json,.md,.py,.js,.ts,.java" onChange={handleFiles} style={{ display: "none" }} ref={fileRef} />

              <textarea
                ref={textRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Ask anything — code, search, analysis… (${t.flag} ${t.label})`}
                disabled={loading}
                rows={1}
                style={{ flex: 1, border: "none", background: "transparent", outline: "none", color: TEXT, fontSize: 14, lineHeight: 1.6, resize: "none", minHeight: 36, maxHeight: 160, padding: "6px 0", fontFamily: "inherit" }}
              />

              <button onClick={handleListen} style={{ width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 8, border: "none", background: listening ? "rgba(239,68,68,.12)" : "transparent", color: listening ? "#ef4444" : MUTED, cursor: "pointer", fontSize: 16, flexShrink: 0 }}>
                {listening ? "⏹" : "🎤"}
              </button>

              <button
                onClick={handleSend}
                disabled={(!input.trim() && attachments.length === 0) || loading}
                style={{
                  width: 40, height: 40, borderRadius: 11, border: "none", flexShrink: 0,
                  background: (!input.trim() && attachments.length === 0) || loading ? "rgba(99,102,241,.2)" : "linear-gradient(135deg,#6366f1,#8b5cf6)",
                  color: "#fff",
                  cursor: (!input.trim() && attachments.length === 0) || loading ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
                  boxShadow: loading ? "none" : "0 4px 14px rgba(99,102,241,.4)",
                  transition: "all 0.2s",
                }}
              >
                {loading ? "⏳" : "➤"}
              </button>
            </div>

            {/* Quick Prompt Chips */}
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              {QUICK_PROMPTS.map((p, i) => (
                <button key={i} className="hov-chip" onClick={() => setInput(p.text)} style={{
                  padding: "4px 10px", borderRadius: 20, fontSize: 11, cursor: "pointer",
                  border: `1px solid ${BORDER}`, background: "transparent", color: MUTED,
                  transition: "all 0.2s",
                }}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Clear Confirm Modal */}
      {confirmClear && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
          <div style={{ background: "#0c0c22", border: "1px solid rgba(239,68,68,0.28)", borderRadius: 16, padding: "24px 28px", width: 300, boxShadow: "0 24px 60px rgba(0,0,0,.65)", animation: "fadeIn 0.2s ease" }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, marginBottom: 8 }}>🗑️ Clear History?</div>
            <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.6 }}>All messages will be permanently removed. This cannot be undone.</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setConfirmClear(false)} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#94a3b8", fontSize: 13, cursor: "pointer" }}>Cancel</button>
              <button onClick={() => { setMessages([messages[0]]); setConfirmClear(false); }} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: "none", background: "rgba(239,68,68,0.85)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Clear All</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
