import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, ArrowRight, Building, Menu, X, ChevronRight, Store, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import AccountMenu from "./AccountMenu";
import LanguageSwitcher from "./LanguageSwitcher";

export default function PlatformHeader() {
  const { user, isSuperAdmin, myBusiness } = useAuth();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "#directory", label: t("activeBoutiques", "Businesses") },
    { href: "#industries", label: t("industries", "Industries") },
    { href: "#features", label: t("features", "Features") },
    { href: "#pricing", label: t("pricing", "Pricing") },
    { href: "#how-it-works", label: t("howItWorks", "How It Works") },
  ];

  return (
    <>
      <header className="platform-header">
        <div className="platform-header-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              className="platform-mobile-btn"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>

            <Link to={isSuperAdmin || myBusiness ? "/platform" : "/"} className="platform-brand">
              <span className="platform-brand-mark">L</span>
              <div className="platform-brand-text">
                <strong>Luna</strong>
                <span className="platform-brand-badge">{t("businessPlatform", "Business Platform")}</span>
              </div>
            </Link>
          </div>

          <nav className="platform-nav" aria-label="Platform navigation">
            {navLinks.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
            {myBusiness && !isSuperAdmin && (
              <Link to={`/portal/${myBusiness.slug}`} className="platform-nav-highlight">
                <Building size={15} /> {t("myPortal", "My Portal")}
              </Link>
            )}
            {isSuperAdmin && (
              <Link to="/super-admin" className="platform-nav-admin">
                <ShieldCheck size={15} /> {t("superAdmin", "Super Admin")}
              </Link>
            )}
          </nav>

          <div className="platform-actions">
            <LanguageSwitcher />

            {!user ? (
              <>
                <Link to="/login" className="platform-signin-link">
                  {t("signIn", "Sign in")}
                </Link>
                <Link to="/register-business" className="btn platform-register-btn">
                  <span className="hide-xs">{t("registerBusiness", "Launch Store")}</span>
                  <span className="show-xs-only">{t("launchShort", "Launch")}</span>
                  <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <div className="platform-user-actions">
                {isSuperAdmin ? (
                  <Link
                    to="/super-admin"
                    className="btn portal-cta-btn hide-xs"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <ShieldCheck size={14} /> {t("superAdminConsole", "Super Admin")}
                  </Link>
                ) : myBusiness ? (
                  <Link to={`/portal/${myBusiness.slug}`} className="btn portal-cta-btn hide-xs">
                    {t("myPortal", "My Portal")}
                  </Link>
                ) : (
                  <Link to="/register-business" className="btn platform-register-btn hide-xs">
                    {t("registerBusiness", "Launch Store")}
                  </Link>
                )}
                <AccountMenu />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer (mirrors StoreHeader) */}
      {mobileOpen && (
        <div
          className="drawer-backdrop"
          style={{ display: "block" }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`platform-mobile-drawer ${mobileOpen ? "open" : ""}`}
        aria-label="Mobile navigation"
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: "14px",
            borderBottom: "1px solid #e2e8f0",
            marginBottom: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="platform-brand-mark" style={{ width: "32px", height: "32px", fontSize: "17px" }}>
              L
            </span>
            <div>
              <strong style={{ display: "block", fontSize: "16px", color: "#0d1f19" }}>Luna</strong>
              <span style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                {t("businessPlatform", "Business Platform")}
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            style={{
              background: "#f1f5f9",
              border: "none",
              borderRadius: "8px",
              width: "34px",
              height: "34px",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              color: "#0f172a",
            }}
          >
            <X size={18} />
          </button>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="platform-drawer-link"
            >
              <span>{item.label}</span>
              <ChevronRight size={15} color="#94a3b8" />
            </a>
          ))}

          {myBusiness && !isSuperAdmin && (
            <Link
              to={`/portal/${myBusiness.slug}`}
              onClick={() => setMobileOpen(false)}
              className="platform-drawer-link highlight"
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Building size={16} /> {t("myPortal", "My Portal")} ({myBusiness.name})
              </span>
              <ChevronRight size={15} />
            </Link>
          )}

          {isSuperAdmin && (
            <Link
              to="/super-admin"
              onClick={() => setMobileOpen(false)}
              className="platform-drawer-link highlight"
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <ShieldCheck size={16} /> {t("superAdminConsole", "Super Admin Console")}
              </span>
              <ChevronRight size={15} />
            </Link>
          )}
        </nav>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
          {!user && (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="btn ghost"
              style={{ width: "100%", justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "8px" }}
            >
              <LogIn size={15} /> {t("signIn", "Sign in")}
            </Link>
          )}
          <Link
            to="/register-business"
            onClick={() => setMobileOpen(false)}
            className="btn"
            style={{
              width: "100%",
              justifyContent: "center",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "#0d1f19",
              color: "#ffffff",
              border: "none",
            }}
          >
            <Store size={15} color="#fcd34d" /> {t("registerBusiness", "Register Your Business")}
          </Link>
        </div>
      </aside>
    </>
  );
}
