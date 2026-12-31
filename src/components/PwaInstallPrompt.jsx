import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, Share, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { didEnterStoreViaLuna } from "../utils/navOrigin";

export default function PwaInstallPrompt() {
  const { t } = useLanguage();
  const location = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIosPrompt, setIsIosPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem("luna_pwa_dismissed") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true;
    if (standalone) return;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setIsIosPrompt(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    const ua = window.navigator.userAgent || "";
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      setIsIosPrompt(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !isIosPrompt)) return null;

  // On a direct external store link (not entered via Luna), keep UI strictly focused on that company
  const storeMatch = /^\/store\/([^/?#]+)/i.exec(location.pathname);
  if (storeMatch && !didEnterStoreViaLuna(storeMatch[1], location.state)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem("luna_pwa_dismissed", "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setDeferredPrompt(null);
      }
    } catch {
      // ignore prompt cancellation
    }
  };

  return (
    <div
      role="region"
      aria-label={t("installAppLabel", "Install Luna App")}
      style={{
        position: "fixed",
        bottom: "20px",
        left: "16px",
        zIndex: 75,
        maxWidth: "min(330px, calc(100vw - 32px))",
        background: "#0d1f19",
        color: "#ffffff",
        border: "1px solid rgba(252, 211, 77, 0.35)",
        borderRadius: "14px",
        padding: "11px 14px",
        boxShadow: "0 16px 36px -10px rgba(13, 31, 25, 0.45)",
        display: "flex",
        alignItems: "center",
        gap: "10px",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          borderRadius: "9px",
          background: "rgba(252, 211, 77, 0.16)",
          color: "#fcd34d",
          display: "grid",
          placeItems: "center",
          fontFamily: "var(--display, Georgia, serif)",
          fontWeight: 700,
          fontSize: "17px",
          flexShrink: 0,
        }}
      >
        L
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "13px", fontWeight: 700, lineHeight: 1.25 }}>
          {t("installLunaApp", "Install Luna App")}
        </div>
        <div style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.75)", lineHeight: 1.35, marginTop: "2px" }}>
          {deferredPrompt ? (
            t("installAppDesc", "Add to your phone or desktop for fast app access.")
          ) : (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
              {t("iosInstallHint", "Tap Share")} <Share size={11} /> → {t("addToHomeScreen", "Add to Home Screen")}
            </span>
          )}
        </div>
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={handleInstall}
          style={{
            padding: "7px 11px",
            borderRadius: "8px",
            border: "none",
            background: "#fcd34d",
            color: "#0d1f19",
            fontSize: "12px",
            fontWeight: 800,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            flexShrink: 0,
          }}
        >
          <Download size={13} />
          <span>{t("installBtn", "Install")}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t("close", "Dismiss")}
        style={{
          background: "transparent",
          border: "none",
          color: "rgba(255,255,255,0.65)",
          cursor: "pointer",
          padding: "4px",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}
