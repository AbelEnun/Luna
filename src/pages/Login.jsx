import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link, Navigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight, Sparkles, Mail, Lock, User, ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import FirebaseEmailVerification from "../components/FirebaseEmailVerification";

export default function Login() {
  const {
    user,
    isSuperAdmin,
    myBusinessSlug,
    loading,
    google,
    login,
    signup,
    resetPassword,
    sendVerificationEmail,
    reloadAndCheckVerified,
    logout,
  } = useAuth();
  const { t } = useLanguage();
  const nav = useNavigate();
  const loc = useLocation();
  const returnTo = loc.state?.from;

  const [mode, setMode] = useState("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [verificationPending, setVerificationPending] = useState(false);

  useEffect(() => {
    if (user && !loading) {
      if (verificationPending) return;

      if (returnTo && returnTo !== "/") {
        if (isSuperAdmin && returnTo.startsWith("/portal")) {
          nav("/super-admin", { replace: true });
        } else {
          nav(returnTo, { replace: true });
        }
      } else if (isSuperAdmin) {
        nav("/super-admin", { replace: true });
      } else if (myBusinessSlug) {
        nav(`/portal/${myBusinessSlug}`, { replace: true });
      } else {
        nav("/", { replace: true });
      }
    }
  }, [user, isSuperAdmin, loading, returnTo, myBusinessSlug, nav, verificationPending]);

  async function handleResetPassword() {
    if (!email) {
      setErr("Please enter your email address first to reset your password.");
      return;
    }
    setErr("");
    setMessage("");
    setBusy(true);
    try {
      await resetPassword(email);
      setMessage(`Password reset link sent to ${email}. Check your inbox!`);
    } catch (e) {
      setErr(String(e.code || e.message).replace("auth/", "").replace(/-/g, " "));
    } finally {
      setBusy(false);
    }
  }

  async function run(fn) {
    setErr("");
    setMessage("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(String(e.code || e.message).replace("auth/", "").replace(/-/g, " "));
    } finally {
      setBusy(false);
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setErr("");
    setMessage("");

    if (mode === "in") {
      run(() => login(email, password));
    } else {
      if (!name.trim()) {
        setErr("Please enter your full name.");
        return;
      }
      if (!email.trim() || !email.includes("@")) {
        setErr("Please enter a valid email address.");
        return;
      }
      if (password.length < 6) {
        setErr("Password must be at least 6 characters.");
        return;
      }

      setBusy(true);
      setVerificationPending(true);
      try {
        await signup(name.trim(), email.trim(), password);
        await sendVerificationEmail();
      } catch (e) {
        setVerificationPending(false);
        setErr(String(e.code || e.message).replace("auth/", "").replace(/-/g, " "));
      } finally {
        setBusy(false);
      }
    }
  }

  function handleEmailVerified() {
    setVerificationPending(false);
    if (returnTo && returnTo !== "/") {
      nav(returnTo, { replace: true });
    } else if (isSuperAdmin) {
      nav("/super-admin", { replace: true });
    } else if (myBusinessSlug) {
      nav(`/portal/${myBusinessSlug}`, { replace: true });
    } else {
      nav("/", { replace: true });
    }
  }

  if (user && loading && !verificationPending) {
    return (
      <main className="auth-shell" style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", color: "#18392f" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "#0d1f19",
              color: "#fcd34d",
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: "20px",
              margin: "0 auto 12px",
            }}
          >
            L
          </div>
          <p style={{ margin: 0, fontSize: "13px", color: "#64748b", fontWeight: 600 }}>
            {t("processing", "Signing you in…")}
          </p>
        </div>
      </main>
    );
  }

  if (user && !loading && !verificationPending) {
    if (returnTo && returnTo !== "/") {
      const target = isSuperAdmin && returnTo.startsWith("/portal") ? "/super-admin" : returnTo;
      return <Navigate to={target} replace />;
    }
    if (isSuperAdmin) return <Navigate to="/super-admin" replace />;
    if (myBusinessSlug) return <Navigate to={`/portal/${myBusinessSlug}`} replace />;
    return <Navigate to="/" replace />;
  }

  const inputStyle = {
    width: "100%",
    padding: "9px 12px 9px 36px",
    borderRadius: "9px",
    border: "1.5px solid #e2e8f0",
    fontSize: "13.5px",
    outline: "none",
    boxSizing: "border-box",
    background: "#f8fafc",
    color: "#0f172a",
  };

  return (
    <div className="auth-shell">
      {/* Left Fixed Luxury Panel */}
      <aside className="auth-left">
        <div className="luna-moon-orb" aria-hidden="true" />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          <Link to="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "11px" }}>
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                background: "rgba(252,211,77,0.16)",
                border: "1px solid rgba(252,211,77,0.34)",
                display: "grid",
                placeItems: "center",
                fontSize: "18px",
                fontWeight: 800,
                color: "#fcd34d",
              }}
            >
              L
            </div>
            <div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: "16px" }}>Luna</div>
              <div style={{ color: "rgba(255,255,255,0.48)", fontSize: "10.5px", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Business Platform
              </div>
            </div>
          </Link>

          <Link
            to="/platform"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              color: "rgba(255,255,255,0.75)",
              fontSize: "12.5px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={14} /> {t("home", "Home")}
          </Link>
        </div>

        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "rgba(252,211,77,0.12)",
              border: "1px solid rgba(252,211,77,0.28)",
              borderRadius: "99px",
              padding: "4px 12px",
              fontSize: "11px",
              color: "#fcd34d",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "18px",
            }}
          >
            <Sparkles size={11} /> Modern Small Business OS
          </div>
          <h2
            style={{
              color: "#fff",
              fontSize: "clamp(26px, 2.8vw, 34px)",
              fontWeight: 600,
              lineHeight: 1.18,
              margin: "0 0 14px",
              fontFamily: "var(--display, serif)",
            }}
          >
            Your business &amp; storefront,{" "}
            <span style={{ color: "#fcd34d" }}>all in one place.</span>
          </h2>
          <p style={{ color: "rgba(255,255,255,0.68)", fontSize: "14px", lineHeight: 1.6, margin: "0 0 24px" }}>
            Orders, inventory, live customer chat, and branded storefronts — built for electronics shops, boutiques, cafés &amp; services.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {[
              "Instant public storefront (/store/:slug)",
              "Auto stock sync & order pipeline",
              "Real-time 1-on-1 customer chat",
              "30-day free trial · 0% commission",
            ].map((feat) => (
              <div key={feat} style={{ display: "flex", alignItems: "center", gap: "9px", color: "rgba(255,255,255,0.84)", fontSize: "13.5px" }}>
                <span
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    background: "rgba(134,239,172,0.2)",
                    border: "1px solid rgba(134,239,172,0.4)",
                    display: "grid",
                    placeItems: "center",
                    color: "#86efac",
                    fontSize: "10px",
                    flexShrink: 0,
                  }}
                >
                  ✓
                </span>
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ color: "rgba(255,255,255,0.42)", fontSize: "12px" }}>
          © {new Date().getFullYear()} Luna. All rights reserved.
        </div>
      </aside>

      {/* Right Non-Scrolling Form Pane */}
      <main className="auth-right">
        <div className="auth-center" style={{ maxWidth: "430px" }}>
          {/* Compact Top Bar on Mobile / Tablet */}
          <div className="auth-mobile-bar">
            <Link to="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: "#0d1f19",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "15px",
                  fontWeight: 800,
                  color: "#fcd34d",
                }}
              >
                L
              </div>
              <strong style={{ color: "#0d1f19", fontSize: "16px" }}>Luna</strong>
            </Link>
            <LanguageSwitcher />
          </div>

          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              padding: "clamp(20px, 3vw, 30px)",
              boxShadow: "0 12px 32px -10px rgba(15, 23, 42, 0.1)",
              border: "1px solid #e2e8f0",
            }}
          >
            {verificationPending ? (
              <FirebaseEmailVerification
                email={user?.email || email}
                title="Verify Your Email Address"
                subtitle="Google Firebase has sent a verification email to:"
                onVerified={handleEmailVerified}
                onCancel={async () => {
                  setVerificationPending(false);
                  await logout();
                  setMode("in");
                }}
              />
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px", marginBottom: "18px" }}>
                  <div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: "99px",
                        padding: "3px 9px",
                        fontSize: "10.5px",
                        color: "#15803d",
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        marginBottom: "8px",
                      }}
                    >
                      <Sparkles size={10} />
                      {mode === "in" ? t("welcomeBack", "Welcome back") : t("getStarted", "Get Started")}
                    </div>
                    <h1 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(22px, 2.6vw, 26px)", fontWeight: 700, margin: "0 0 4px", color: "#0d1f19" }}>
                      {mode === "in" ? t("signIn", "Sign in to your account") : t("createAccount", "Create your account")}
                    </h1>
                    <p style={{ color: "#64748b", fontSize: "13px", margin: 0 }}>
                      {mode === "in"
                        ? t("authSubtitle", "Access your storefront, reservations, or business portal.")
                        : t("signUpSubtitle", "Join Luna to save favorites or manage your business.")}
                    </p>
                  </div>
                  <div className="hide-xs">
                    <LanguageSwitcher />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => run(google)}
                  disabled={busy}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1.5px solid #e2e8f0",
                    background: "#ffffff",
                    cursor: busy ? "not-allowed" : "pointer",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    color: "#334155",
                    marginBottom: "14px",
                  }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  {t("continueWithGoogle", "Continue with Google")}
                </button>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                  <div style={{ flex: 1, height: "1px", background: "#f1f5f9" }} />
                  <span style={{ color: "#94a3b8", fontSize: "11.5px", fontWeight: 600 }}>{t("orUseEmail", "or with email")}</span>
                  <div style={{ flex: 1, height: "1px", background: "#f1f5f9" }} />
                </div>

                <form onSubmit={handleFormSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {mode === "up" && (
                    <div>
                      <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                        {t("fullName", "Full Name")}
                      </label>
                      <div style={{ position: "relative" }}>
                        <User size={15} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }} />
                        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sara K." required style={inputStyle} />
                      </div>
                    </div>
                  )}

                  <div>
                    <label style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                      {t("emailAddress", "Email Address")}
                    </label>
                    <div style={{ position: "relative" }}>
                      <Mail size={15} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }} />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required style={inputStyle} />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                      <label style={{ fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>{t("password", "Password")}</label>
                      {mode === "in" && (
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          disabled={busy}
                          style={{ fontSize: "12px", color: "#18392f", background: "none", border: "none", cursor: "pointer", padding: 0, fontWeight: 600 }}
                        >
                          {t("forgotPassword", "Forgot password?")}
                        </button>
                      )}
                    </div>
                    <div style={{ position: "relative" }}>
                      <Lock size={15} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }} />
                      <input
                        type={showPw ? "text" : "password"}
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        style={{ ...inputStyle, paddingRight: "40px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? "Hide password" : "Show password"}
                        style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", padding: 0, display: "flex" }}
                      >
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {message && (
                    <div style={{ padding: "9px 12px", borderRadius: "9px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", fontSize: "12.5px", lineHeight: 1.45 }}>
                      {message}
                    </div>
                  )}

                  {err && (
                    <div style={{ padding: "9px 12px", borderRadius: "9px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#dc2626", fontSize: "12.5px", lineHeight: 1.45 }}>
                      {err}
                      {err.toLowerCase().includes("email already in use") && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("in");
                            setErr("");
                          }}
                          style={{ display: "block", marginTop: "6px", fontSize: "12px", color: "#dc2626", background: "none", border: "1px solid #fca5a5", borderRadius: "6px", padding: "3px 9px", cursor: "pointer", fontWeight: 600 }}
                        >
                          Switch to Sign In →
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className={busy ? "" : "luna-btn-sheen"}
                    style={{
                      width: "100%",
                      padding: "11px",
                      borderRadius: "10px",
                      background: busy ? "#94a3b8" : "linear-gradient(135deg, #0d1f19 0%, #18392f 100%)",
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: "14px",
                      border: "none",
                      cursor: busy ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      boxShadow: busy ? "none" : "0 6px 16px rgba(13,31,25,0.28)",
                    }}
                  >
                    {busy ? t("processing", "Processing…") : (
                      <>
                        {mode === "in" ? t("signIn", "Sign In") : "Create Account & Verify Email"}
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>

                <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid #f1f5f9", textAlign: "center" }}>
                  <p style={{ margin: "0 0 6px", fontSize: "13px", color: "#64748b" }}>
                    {mode === "in" ? t("needCustomerAccount", "Don't have an account?") : t("alreadyRegistered", "Already have an account?")}{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode(mode === "in" ? "up" : "in");
                        setVerificationPending(false);
                        setErr("");
                        setMessage("");
                      }}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "#0d1f19", fontWeight: 700, fontSize: "13px", padding: 0 }}
                    >
                      {mode === "in" ? t("createAccount", "Create an account") : t("signIn", "Sign in")}
                    </button>
                  </p>
                  <p style={{ margin: 0, fontSize: "12px", color: "#94a3b8" }}>
                    {t("boutiqueOwnerPrompt", "Are you a business owner?")}{" "}
                    <Link to="/register-business" style={{ color: "#18392f", fontWeight: 700, textDecoration: "none", fontSize: "12px" }}>
                      {t("registerBusinessHere", "Launch your store →")}
                    </Link>
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
