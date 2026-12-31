import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  ArrowUpRight,
  ImagePlus,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { askLunaAi, isAiConfigured } from "../utils/aiClient";
import { fileToDataUrl } from "../utils/imageHelper";

function SmartLink({ to, onClick, style, children }) {
  const location = useLocation();
  const hashIdx = to.indexOf("#");
  const isSamePlatformHash =
    hashIdx !== -1 &&
    to.startsWith("/platform#") &&
    (location.pathname === "/platform" || location.pathname === "/");

  if (isSamePlatformHash) {
    const hash = to.slice(hashIdx);
    return (
      <a href={hash} onClick={onClick} style={style}>
        {children}
      </a>
    );
  }

  return (
    <Link to={to} onClick={onClick} style={style}>
      {children}
    </Link>
  );
}

const TOKEN_RE =
  /(\[[^\]]+\]\(\/(?:store|portal|register-business|login|platform|super-admin)[^)\s]*\)|`?\/(?:store|portal|register-business|login|platform|super-admin)(?:[A-Za-z0-9\-_/?=&#%]*)(?=`|[\s.,!?;:)\]]|$))/g;

function renderMessageWithLinks(text = "", onNavigate) {
  const parts = [];
  let lastIndex = 0;
  let match;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const mdMatch = /^\[([^\]]+)\]\((\/[^)\s]+)\)$/.exec(token);
    if (mdMatch) {
      const [, label, href] = mdMatch;
      parts.push(
        <SmartLink
          key={`${match.index}-${href}`}
          to={href}
          onClick={onNavigate}
          style={{
            color: "#15803d",
            fontWeight: 700,
            textDecoration: "underline",
            textUnderlineOffset: "2px",
          }}
        >
          {label}
        </SmartLink>
      );
    } else {
      const href = token.replace(/^`/, "").replace(/[.,!?;:]+$/, "");
      const trailing = token.slice(token.replace(/^`/, "").length ? href.length + (token.startsWith("`") ? 1 : 0) : 0);
      parts.push(
        <SmartLink
          key={`${match.index}-${href}`}
          to={href}
          onClick={onNavigate}
          style={{
            color: "#15803d",
            fontWeight: 700,
            textDecoration: "underline",
            textUnderlineOffset: "2px",
          }}
        >
          {href}
        </SmartLink>
      );
      if (trailing) parts.push(trailing);
    }

    lastIndex = TOKEN_RE.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function cleanTextForSpeech(text = "") {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`?\/(?:store|portal|register-business|login|platform|super-admin)[^\s`]*/g, "")
    .replace(/[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function matchQuickLinks(quickLinks = [], userText = "", replyText = "") {
  if (!quickLinks.length) return [];
  const combined = `${userText} ${replyText}`.toLowerCase();
  const scored = [];

  for (const item of quickLinks) {
    if (!item?.to || !item?.label) continue;
    let score = 0;
    if (combined.includes(item.to.toLowerCase())) score += 5;
    if (combined.includes(item.label.toLowerCase())) score += 4;
    if (Array.isArray(item.keywords)) {
      for (const kw of item.keywords) {
        if (kw && combined.includes(kw.toLowerCase())) {
          score += 2;
        }
      }
    }
    if (score > 0) {
      scored.push({ ...item, score });
    }
  }

  const seen = new Set();
  return scored
    .sort((a, b) => b.score - a.score)
    .filter((item) => {
      if (seen.has(item.to)) return false;
      seen.add(item.to);
      return true;
    })
    .slice(0, 3);
}

export default function FloatingAiWidget({
  buttonLabel,
  title,
  subtitle,
  welcomeTitle,
  welcomeDesc,
  quickPrompts = [],
  quickLinks = [],
  placeholder,
  accentColor = "#18392f",
  context = {},
  resetKey = "",
  footerAction = null,
  renderSuggestions = null,
  onAssistantReply = null,
  renderActionResult = null,
  allowAttachments = false,
  onAttachmentsChange = null,
  extraBanner = null,
}) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(-1);

  const endRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const SpeechRec =
    typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const speechOutputSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stopSpeaking = () => {
    if (speechOutputSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIdx(-1);
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  useEffect(() => {
    setOpen(false);
    setMessages([]);
    setError("");
    setAttachments([]);
    onAttachmentsChange?.([]);
    stopListening();
    stopSpeaking();
  }, [resetKey]);

  useEffect(() => {
    if (!open) {
      stopListening();
      stopSpeaking();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, loading, open]);

  if (!isAiConfigured()) return null;

  const speakText = (rawText, idx = -1) => {
    if (!speechOutputSupported) return;
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = lang === "am" ? "am-ET" : lang === "ti" ? "ti-ET" : lang === "om" ? "om-ET" : "en-US";
    utter.rate = 1;
    utter.onend = () => setSpeakingIdx(-1);
    utter.onerror = () => setSpeakingIdx(-1);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  const handleFileSelect = async (e) => {
    const picked = Array.from(e.target.files || []).slice(0, 4);
    if (picked.length === 0) return;

    const added = [];
    for (const file of picked) {
      try {
        const previewUrl = await fileToDataUrl(file, 700, 700, 0.72);
        added.push({ file, previewUrl, name: file.name });
      } catch {
        // skip unreadable image
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => {
        const next = [...prev, ...added].slice(0, 4);
        onAttachmentsChange?.(next);
        return next;
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (index) => {
    setAttachments((prev) => {
      const next = prev.filter((_, i) => i !== index);
      onAttachmentsChange?.(next);
      return next;
    });
  };

  const sendMessage = async (rawText, { fromVoice = false } = {}) => {
    const turnAttachments = [...attachments];
    const clean = (rawText ?? input).trim() || (turnAttachments.length > 0 ? "Create a product using the attached image." : "");
    if (!clean || loading) return;

    const userMsg = {
      role: "user",
      text: clean,
      attachments: turnAttachments.map((a) => ({ previewUrl: a.previewUrl, name: a.name })),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setAttachments([]);
    onAttachmentsChange?.([]);
    setError("");
    setLoading(true);
    stopSpeaking();

    try {
      const enrichedContext = {
        ...context,
        attachedImageCountThisTurn: turnAttachments.length,
        availableLinks: quickLinks.map((l) => ({ label: l.label, path: l.to })),
        linkingRule:
          "Whenever recommending a registered business, registration, login, pricing, portal page, or store tool, include the exact internal path (such as /register-business or /store/slug) directly in your reply so the user can click it.",
      };
      const reply = await askLunaAi({
        mode: "storefront_assistant",
        messages: nextHistory.map((m) => ({
          role: m.role,
          text: m.attachments?.length ? `[Attached ${m.attachments.length} image(s)] ${m.text}` : m.text,
        })),
        context: enrichedContext,
      });
      const finalReply = reply || t("aiFallbackEmpty", "I couldn't find an answer right now.");
      const processed = onAssistantReply ? await onAssistantReply(finalReply, turnAttachments) : null;
      const visibleText = processed?.cleanText ?? finalReply;
      const newIndex = nextHistory.length;

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: visibleText,
          actionResult: processed?.actionResult ?? null,
        },
      ]);

      if (autoSpeak || fromVoice) {
        speakText(visibleText, newIndex);
      }
    } catch (err) {
      setError(err?.message || t("aiRequestError", "Could not reach AI assistant right now."));
    } finally {
      setLoading(false);
    }
  };

  const toggleListening = () => {
    if (!SpeechRec) {
      setError(t("voiceNotSupported", "Voice input is not supported in this browser. Try Chrome or Edge."));
      return;
    }

    if (listening) {
      stopListening();
      return;
    }

    setError("");
    stopSpeaking();
    const recognition = new SpeechRec();
    recognition.lang = lang === "am" ? "am-ET" : lang === "ti" ? "ti-ET" : lang === "om" ? "om-ET" : "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      setInput((finalTranscript || interim).trim());
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") {
        setError(t("micPermissionDenied", "Microphone permission was denied. Enable mic access in your browser."));
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setError(`Voice error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        sendMessage(spoken, { fromVoice: true });
      }
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  // The phone navigation bar opens the assistant with this event.
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener("luna:open-ai", openIt);
    return () => window.removeEventListener("luna:open-ai", openIt);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-launcher"
          onClick={() => setOpen(true)}
          aria-label={title}
          style={{
            position: "fixed",
            bottom: "22px",
            right: "22px",
            zIndex: 80,
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "12px 18px",
            borderRadius: "999px",
            border: "1px solid rgba(255,255,255,0.22)",
            background: `linear-gradient(135deg, ${accentColor} 0%, #0d1f19 100%)`,
            color: "#ffffff",
            fontSize: "13.5px",
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 12px 28px -6px rgba(13, 31, 25, 0.42)",
          }}
        >
          <Sparkles size={16} color="#fcd34d" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={title}
          className="luna-modal-pop"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 90,
            width: "min(390px, calc(100vw - 24px))",
            height: "min(550px, calc(100vh - 80px))",
            background: "#ffffff",
            borderRadius: "18px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 24px 60px -12px rgba(15, 23, 42, 0.28)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #0d1f19 100%)`,
              color: "#ffffff",
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "10px",
                  background: "rgba(252,211,77,0.16)",
                  color: "#fcd34d",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <Sparkles size={17} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "14px", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {title}
                </div>
                <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.75)" }}>{subtitle}</div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {speechOutputSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeak) {
                      stopSpeaking();
                    }
                    setAutoSpeak((v) => !v);
                  }}
                  title={autoSpeak ? t("aiVoiceReplyOn", "Voice replies ON") : t("aiVoiceReplyOff", "Voice replies OFF")}
                  aria-label="Toggle voice replies"
                  style={{
                    background: autoSpeak ? "rgba(252,211,77,0.22)" : "rgba(255,255,255,0.12)",
                    border: "none",
                    color: autoSpeak ? "#fcd34d" : "#ffffff",
                    width: "30px",
                    height: "30px",
                    borderRadius: "8px",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI assistant"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  border: "none",
                  color: "#ffffff",
                  width: "30px",
                  height: "30px",
                  borderRadius: "8px",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {extraBanner}

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "14px",
              background: "#f8fafc",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "12px 14px",
                fontSize: "13px",
                color: "#334155",
                lineHeight: 1.5,
              }}
            >
              <strong style={{ display: "block", color: "#0f172a", marginBottom: "4px" }}>{welcomeTitle}</strong>
              <span>{welcomeDesc}</span>

              {messages.length === 0 && quickPrompts.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "10px" }}>
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "999px",
                        border: "1px solid #cbd5e1",
                        background: "#f8fafc",
                        color: "#18392f",
                        fontSize: "11.5px",
                        fontWeight: 600,
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {messages.map((m, idx) => {
              const isUser = m.role === "user";
              const prevUserText = !isUser && idx > 0 ? messages[idx - 1]?.text || "" : "";
              const matchedQuick = !isUser ? matchQuickLinks(quickLinks, prevUserText, m.text) : [];
              const closePanel = () => setOpen(false);
              const isSpeakingThis = speakingIdx === idx;

              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    maxWidth: "88%",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  {isUser && m.attachments?.length > 0 && (
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {m.attachments.map((att, aIdx) => (
                        <img
                          key={aIdx}
                          src={att.previewUrl}
                          alt={att.name || "Attached"}
                          style={{
                            width: "56px",
                            height: "56px",
                            objectFit: "cover",
                            borderRadius: "10px",
                            border: "2px solid #ffffff",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      padding: "10px 13px",
                      borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                      background: isUser ? accentColor : "#ffffff",
                      color: isUser ? "#ffffff" : "#0f172a",
                      border: isUser ? "none" : "1px solid #e2e8f0",
                      fontSize: "13px",
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {isUser ? m.text : renderMessageWithLinks(m.text, closePanel)}

                    {!isUser && speechOutputSupported && (
                      <div style={{ marginTop: "6px", display: "flex", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          onClick={() => (isSpeakingThis ? stopSpeaking() : speakText(m.text, idx))}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            fontSize: "11px",
                            fontWeight: 600,
                            color: isSpeakingThis ? "#dc2626" : "#64748b",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          {isSpeakingThis ? <VolumeX size={12} /> : <Volume2 size={12} />}
                          <span>{isSpeakingThis ? t("stopSpeaking", "Stop") : t("listen", "Listen")}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {!isUser && renderSuggestions?.(m.text, closePanel)}

                  {!isUser && m.actionResult && renderActionResult?.(m.actionResult, closePanel)}

                  {!isUser && matchedQuick.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {matchedQuick.map((item) => (
                        <SmartLink
                          key={item.to}
                          to={item.to}
                          onClick={closePanel}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "4px 10px",
                            borderRadius: "8px",
                            background: "#f0fdf4",
                            border: "1px solid #bbf7d0",
                            color: "#166534",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            textDecoration: "none",
                          }}
                        >
                          <span>{item.label}</span>
                          <ArrowUpRight size={12} />
                        </SmartLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div
                style={{
                  alignSelf: "flex-start",
                  padding: "9px 12px",
                  borderRadius: "12px",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  fontSize: "12.5px",
                  color: "#64748b",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
                <span>{t("aiThinking", "Thinking…")}</span>
              </div>
            )}

            {error && (
              <div style={{ padding: "9px 12px", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "12px" }}>
                {error}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input & Attachment Bar */}
          <div style={{ borderTop: "1px solid #e2e8f0", background: "#ffffff", padding: "10px 12px" }}>
            {/* Staged image thumbnails */}
            {attachments.length > 0 && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                {attachments.map((att, i) => (
                  <div key={i} style={{ position: "relative", width: "48px", height: "48px" }}>
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachment(i)}
                      aria-label="Remove attached photo"
                      style={{
                        position: "absolute",
                        top: "-6px",
                        right: "-6px",
                        width: "18px",
                        height: "18px",
                        borderRadius: "50%",
                        border: "none",
                        background: "#0f172a",
                        color: "#ffffff",
                        display: "grid",
                        placeItems: "center",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {listening && (
              <div style={{ fontSize: "11.5px", color: "#dc2626", fontWeight: 700, marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#dc2626", display: "inline-block" }} />
                <span>{t("aiListening", "Listening… speak now (tap mic again to stop)")}</span>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "11.5px", color: "#64748b" }}>
              <span>{t("aiPoweredByLuna", "Luna AI Assistant")}</span>
              {typeof footerAction === "function" ? footerAction(() => setOpen(false)) : footerAction}
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              {allowAttachments && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileSelect}
                    style={{ display: "none" }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                    title={t("attachProductPhoto", "Attach product photo")}
                    aria-label="Attach product photo"
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      background: attachments.length > 0 ? "#f0fdf4" : "#f8fafc",
                      color: attachments.length > 0 ? "#16a34a" : "#334155",
                      display: "grid",
                      placeItems: "center",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <ImagePlus size={16} />
                  </button>
                </>
              )}

              {SpeechRec && (
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={loading}
                  title={listening ? t("stopVoice", "Stop listening") : t("startVoice", "Speak to AI")}
                  aria-label="Voice input"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    border: "1px solid",
                    borderColor: listening ? "#fca5a5" : "#cbd5e1",
                    background: listening ? "#fee2e2" : "#f8fafc",
                    color: listening ? "#dc2626" : "#334155",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {listening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
              )}

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={placeholder}
                disabled={loading}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "9px 11px",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                disabled={loading || (!input.trim() && attachments.length === 0)}
                aria-label="Send"
                style={{
                  width: "38px",
                  height: "36px",
                  borderRadius: "10px",
                  border: "none",
                  background: accentColor,
                  color: "#ffffff",
                  display: "grid",
                  placeItems: "center",
                  cursor: loading || (!input.trim() && attachments.length === 0) ? "not-allowed" : "pointer",
                  opacity: loading || (!input.trim() && attachments.length === 0) ? 0.55 : 1,
                  flexShrink: 0,
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
