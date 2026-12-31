import { useState, useEffect } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  EmailAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  ArrowLeft,
  BadgeCheck,
  Building,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import { auth, db, googleProvider } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useLanguage } from "../context/LanguageContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AccountSettings() {
  const {
    user,
    userData,
    isSuperAdmin,
    myBusiness,
    loading,
    logout,
    resetPassword,
    sendVerificationEmail,
    reloadAndCheckVerified,
    refreshUserData,
  } = useAuth();
  const { show } = useToast();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const fromStore = location.state?.fromStore || "";
  const storeName = location.state?.storeName || fromStore;
  const showLunaLinks = !fromStore || location.state?.fromLuna === true;

  const [displayName, setDisplayName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    if (user || userData) {
      setDisplayName(user?.displayName || userData?.name || "");
    }
  }, [user, userData]);

  if (loading) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8f6f1" }}>
        <p className="muted">{t("loading", "Loading…")}</p>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: "/account" }} replace />;
  }

  const providers = (user.providerData || []).map((p) => p.providerId);
  const hasPasswordProvider = providers.includes("password");
  const hasGoogleProvider = providers.includes("google.com");
  const initial = (user.displayName || user.email || "U").trim().charAt(0).toUpperCase();

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      show(t("enterDisplayName", "Please enter your display name."), "error");
      return;
    }

    setProfileBusy(true);
    try {
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: cleanName });
      }
      await setDoc(
        doc(db, "users", user.uid),
        {
          name: cleanName,
          email: user.email || "",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await refreshUserData();
      show(t("profileUpdated", "Profile name updated."));
    } catch (err) {
      show(err?.message || t("profileUpdateFailed", "Could not update profile."), "error");
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    const targetEmail = newEmail.trim();
    if (!targetEmail || targetEmail.toLowerCase() === (user.email || "").toLowerCase()) {
      show(t("enterDifferentEmail", "Enter a new email address different from your current one."), "error");
      return;
    }
    if (!emailPassword) {
      show(t("enterCurrentPassword", "Please enter your current password to confirm this change."), "error");
      return;
    }

    setEmailBusy(true);
    setEmailNotice("");
    try {
      const cred = EmailAuthProvider.credential(user.email, emailPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await verifyBeforeUpdateEmail(auth.currentUser, targetEmail);
      setEmailPassword("");
      setNewEmail("");
      const msg = t(
        "emailVerificationChangeSent",
        `Verification link sent to ${targetEmail}. Open that email and click the link to finish switching your login email.`
      );
      setEmailNotice(msg);
      show(t("verificationEmailSentShort", "Verification link sent to your new email."));
    } catch (err) {
      show(err?.message || t("emailChangeFailed", "Could not start email update."), "error");
    } finally {
      setEmailBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      show(t("passwordMinLength", "New password must be at least 6 characters."), "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      show(t("passwordsDoNotMatch", "New passwords do not match."), "error");
      return;
    }

    setPasswordBusy(true);
    try {
      if (hasPasswordProvider) {
        if (!currentPassword) {
          show(t("enterCurrentPassword", "Please enter your current password."), "error");
          setPasswordBusy(false);
          return;
        }
        const cred = EmailAuthProvider.credential(user.email, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, cred);
        await updatePassword(auth.currentUser, newPassword);
        show(t("passwordUpdatedSuccess", "Password updated successfully."));
      } else {
        const cred = EmailAuthProvider.credential(user.email, newPassword);
        try {
          await linkWithCredential(auth.currentUser, cred);
        } catch (linkErr) {
          if (linkErr?.code === "auth/requires-recent-login" && hasGoogleProvider) {
            await reauthenticateWithPopup(auth.currentUser, googleProvider);
            await linkWithCredential(auth.currentUser, cred);
          } else {
            throw linkErr;
          }
        }
        show(t("passwordLinkedSuccess", "Password added! You can now sign in with Google or email & password."));
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      show(err?.message || t("passwordUpdateFailed", "Could not update password."), "error");
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user.email) return;
    try {
      await resetPassword(user.email);
      show(t("resetLinkSent", `Password reset email sent to ${user.email}.`));
    } catch (err) {
      show(err?.message || "Could not send password reset email.", "error");
    }
  };

  const handleSendVerify = async () => {
    setVerifyBusy(true);
    try {
      await sendVerificationEmail();
      show(t("verificationSentToast", "Verification email sent. Check your inbox."));
    } catch (err) {
      show(err?.message || "Could not send verification email.", "error");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleCheckVerify = async () => {
    setVerifyBusy(true);
    try {
      const ok = await reloadAndCheckVerified();
      if (ok) {
        show(t("emailNowVerified", "Your email is verified!"));
      } else {
        show(t("emailNotVerifiedYet", "Email not verified yet — please click the link in your inbox."), "error");
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSignOut = async () => {
    setConfirmSignOut(false);
    await logout();
    navigate("/");
  };

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "24px",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)",
  };

  const labelStyle = {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    fontSize: "12.5px",
    fontWeight: 600,
    color: "#334155",
  };

  const inputStyle = {
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
    background: "#ffffff",
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8f6f1" }}>
      {/* Top Bar */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            maxWidth: "1040px",
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {showLunaLinks && (
              <Link
                to="/platform"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 14px",
                  borderRadius: "999px",
                  background: "#0d1f19",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <ArrowLeft size={14} />
                <span>{t("backToLuna", "Back to Luna Marketplace")}</span>
              </Link>
            )}

            {fromStore && (
              <Link
                to={`/store/${fromStore}`}
                className={showLunaLinks ? "btn ghost" : "btn"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "13px",
                  fontWeight: 600,
                  background: showLunaLinks ? "#ffffff" : "#0d1f19",
                  color: showLunaLinks ? undefined : "#ffffff",
                }}
              >
                <Store size={14} />
                <span>{t("backToStore", "Back to")} {storeName}</span>
              </Link>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 14px",
                borderRadius: "10px",
                border: "1px solid #fecaca",
                background: "#fef2f2",
                color: "#dc2626",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <LogOut size={14} />
              <span>{t("signOut", "Sign out")}</span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: "1040px", margin: "0 auto", padding: "32px 20px 80px", display: "flex", flexDirection: "column", gap: "22px" }}>
        {/* Account Overview Banner */}
        <section
          style={{
            ...cardStyle,
            background: "linear-gradient(135deg, #0d1f19 0%, #17372c 100%)",
            color: "#ffffff",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: 0 }}>
            <div
              style={{
                width: "58px",
                height: "58px",
                borderRadius: "16px",
                background: "rgba(252,211,77,0.18)",
                border: "1px solid rgba(252,211,77,0.4)",
                color: "#fcd34d",
                display: "grid",
                placeItems: "center",
                fontSize: "24px",
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {initial}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                <h1 style={{ margin: 0, fontSize: "22px", fontFamily: "var(--display, serif)", color: "#ffffff" }}>
                  {user.displayName || userData?.name || t("myAccount", "My Account")}
                </h1>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 9px",
                    borderRadius: "99px",
                    background: "rgba(255,255,255,0.14)",
                    color: "#fcd34d",
                  }}
                >
                  {isSuperAdmin
                    ? t("superAdmin", "Super Admin")
                    : myBusiness
                    ? t("businessOwnerRole", "Business Owner")
                    : t("customerRole", "Customer Account")}
                </span>
                {user.emailVerified && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "2px 9px",
                      borderRadius: "99px",
                      background: "rgba(34,197,94,0.2)",
                      color: "#86efac",
                    }}
                  >
                    <BadgeCheck size={12} /> {t("verified", "Verified")}
                  </span>
                )}
              </div>
              <div style={{ fontSize: "13.5px", color: "rgba(255,255,255,0.78)" }}>{user.email}</div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {isSuperAdmin ? (
              <Link to="/super-admin" className="btn" style={{ background: "#fcd34d", color: "#0d1f19", fontWeight: 700, borderRadius: "10px" }}>
                <ShieldCheck size={15} style={{ marginRight: "6px" }} />
                {t("superAdminConsole", "Super Admin Console")}
              </Link>
            ) : myBusiness ? (
              <Link to={`/portal/${myBusiness.slug}`} className="btn" style={{ background: "#fcd34d", color: "#0d1f19", fontWeight: 700, borderRadius: "10px" }}>
                <Building size={15} style={{ marginRight: "6px" }} />
                {t("goToBusinessPortal", "Open Business Portal")}
              </Link>
            ) : (
              <Link to="/register-business" className="btn" style={{ background: "#fcd34d", color: "#0d1f19", fontWeight: 700, borderRadius: "10px" }}>
                <Store size={15} style={{ marginRight: "6px" }} />
                {t("registerBusiness", "Launch a Business on Luna")}
              </Link>
            )}
          </div>
        </section>

        {/* Email verification notice if unverified */}
        {!user.emailVerified && (
          <section
            style={{
              ...cardStyle,
              background: "#fffbeb",
              borderColor: "#fde68a",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <strong style={{ display: "block", fontSize: "14px", color: "#92400e" }}>
                {t("verifyEmailTitle", "Your email is not verified yet")}
              </strong>
              <span style={{ fontSize: "13px", color: "#78350f" }}>
                {t("verifyEmailDesc", "Verify your email address to keep your account and reservations secure.")}
              </span>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" className="btn ghost" onClick={handleSendVerify} disabled={verifyBusy} style={{ background: "#ffffff" }}>
                {t("resendVerificationEmail", "Send Verification Email")}
              </button>
              <button type="button" className="btn" onClick={handleCheckVerify} disabled={verifyBusy}>
                {t("iveVerifiedRefresh", "I've Verified — Refresh")}
              </button>
            </div>
          </section>
        )}

        {/* Settings Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: "20px" }}>
          {/* 1. Profile Details */}
          <form onSubmit={handleSaveProfile} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(24,57,47,0.08)", color: "#18392f", display: "grid", placeItems: "center" }}>
                <User size={18} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>{t("profileDetails", "Profile Details")}</h2>
                <span style={{ fontSize: "12px", color: "#64748b" }}>{t("profileDetailsSub", "Update how stores see your name in orders & chats.")}</span>
              </div>
            </div>

            <label style={labelStyle}>
              <span>{t("fullName", "Full Name")}</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t("enterYourName", "Your full name")}
                style={inputStyle}
                required
              />
            </label>

            <label style={labelStyle}>
              <span>{t("currentEmail", "Current Email")}</span>
              <input type="email" value={user.email || ""} disabled style={{ ...inputStyle, background: "#f1f5f9", color: "#64748b" }} />
            </label>

            <button type="submit" className="btn" disabled={profileBusy} style={{ marginTop: "auto", padding: "11px 18px", borderRadius: "10px", fontWeight: 700 }}>
              {profileBusy ? t("saving", "Saving…") : t("saveProfileBtn", "Save Profile")}
            </button>
          </form>

          {/* 2. Change Email */}
          <form onSubmit={handleChangeEmail} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "#eff6ff", color: "#1d4ed8", display: "grid", placeItems: "center" }}>
                <Mail size={18} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>{t("changeEmailTitle", "Change Email Address")}</h2>
                <span style={{ fontSize: "12px", color: "#64748b" }}>{t("changeEmailSub", "Switch the email used to sign in to Luna.")}</span>
              </div>
            </div>

            {hasPasswordProvider ? (
              <>
                <label style={labelStyle}>
                  <span>{t("newEmailLabel", "New Email Address")}</span>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="name@example.com"
                    style={inputStyle}
                    required
                  />
                </label>

                <label style={labelStyle}>
                  <span>{t("currentPasswordConfirm", "Current Password (to confirm)")}</span>
                  <input
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="••••••••"
                    style={inputStyle}
                    required
                  />
                </label>

                {emailNotice && (
                  <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", fontSize: "12.5px", display: "flex", gap: "8px", alignItems: "flex-start" }}>
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
                    <span>{emailNotice}</span>
                  </div>
                )}

                <button type="submit" className="btn" disabled={emailBusy} style={{ marginTop: "auto", padding: "11px 18px", borderRadius: "10px", fontWeight: 700 }}>
                  {emailBusy ? t("sendingLink", "Sending verification…") : t("sendEmailChangeLink", "Verify & Update Email")}
                </button>
              </>
            ) : (
              <div style={{ padding: "14px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "13px", color: "#475569", lineHeight: 1.55 }}>
                {t(
                  "googleManagedEmailNote",
                  "You signed in with Google, so your primary email is managed by your Google account. Set a backup password on the right if you also want email/password login."
                )}
              </div>
            )}
          </form>

          {/* 3. Password & Security */}
          <form onSubmit={handleChangePassword} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "#fef3c7", color: "#b45309", display: "grid", placeItems: "center" }}>
                <KeyRound size={18} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>
                  {hasPasswordProvider ? t("changePasswordTitle", "Change Password") : t("setPasswordTitle", "Add Email Password")}
                </h2>
                <span style={{ fontSize: "12px", color: "#64748b" }}>
                  {hasPasswordProvider
                    ? t("changePasswordSub", "Keep your account protected with a strong password.")
                    : t("setPasswordSub", "Optional: add a password to sign in without Google.")}
                </span>
              </div>
            </div>

            {hasPasswordProvider && (
              <label style={labelStyle}>
                <span>{t("currentPassword", "Current Password")}</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  style={inputStyle}
                  required
                />
              </label>
            )}

            <label style={labelStyle}>
              <span>{t("newPassword", "New Password (min 6 characters)")}</span>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
                required
              />
            </label>

            <label style={labelStyle}>
              <span>{t("confirmNewPassword", "Confirm New Password")}</span>
              <input
                type="password"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
                required
              />
            </label>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "auto" }}>
              <button type="submit" className="btn" disabled={passwordBusy} style={{ padding: "11px 18px", borderRadius: "10px", fontWeight: 700 }}>
                {passwordBusy
                  ? t("updating", "Updating…")
                  : hasPasswordProvider
                  ? t("updatePasswordBtn", "Update Password")
                  : t("savePasswordBtn", "Set Password")}
              </button>

              {hasPasswordProvider && (
                <button
                  type="button"
                  className="link"
                  onClick={handleSendResetEmail}
                  style={{ fontSize: "12.5px", fontWeight: 600, color: "#18392f", textAlign: "center" }}
                >
                  {t("sendResetEmailInstead", "Forgot current password? Send reset link")}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Explore Luna Marketplace & Session Card */}
        <section
          style={{
            ...cardStyle,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div>
            <strong style={{ display: "block", fontSize: "15px", color: "#0f172a", marginBottom: "2px" }}>
              {showLunaLinks
                ? t("exploreMoreOnLuna", "Explore More Businesses or Manage Your Session")
                : t("manageSessionTitle", "Manage Your Session")}
            </strong>
            <span style={{ fontSize: "13px", color: "#64748b" }}>
              {showLunaLinks
                ? t("exploreMoreOnLunaSub", "Return to Luna Marketplace anytime to browse electronics stores, boutiques, salons, and local shops.")
                : t("manageSessionSub", "Return to the store or sign out of your customer account safely.")}
            </span>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {showLunaLinks ? (
              <Link to="/platform#directory" className="btn ghost" style={{ padding: "10px 16px", borderRadius: "10px", fontWeight: 600 }}>
                {t("activeBoutiques", "Explore Businesses")}
              </Link>
            ) : fromStore ? (
              <Link to={`/store/${fromStore}`} className="btn ghost" style={{ padding: "10px 16px", borderRadius: "10px", fontWeight: 600 }}>
                {t("backToStore", "Back to")} {storeName}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              style={{
                padding: "10px 16px",
                borderRadius: "10px",
                border: "1px solid #fecaca",
                background: "#fef2f2",
                color: "#dc2626",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <LogOut size={15} />
              <span>{t("signOut", "Sign out")}</span>
            </button>
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={confirmSignOut}
        variant="signout"
        accountEmail={user.email}
        title={t("signOutAccountTitle", "Sign out of your account?")}
        description={t("signOutConfirmDesc", "You will be signed out across Luna. You can sign back in anytime.")}
        confirmLabel={t("signOut", "Sign out")}
        cancelLabel={t("staySignedIn", "Stay Signed In")}
        onClose={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
      />
    </div>
  );
}
