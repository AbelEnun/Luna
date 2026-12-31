import { useState, useEffect } from "react";
import { NavLink, Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Package, CalendarCheck, MessageSquare,
  Palette, ExternalLink, Copy, Check, LogOut, Store,
  CreditCard, Bell, Headphones, Sparkles,
  CheckCircle2, Menu, X
} from "lucide-react";
import { useTenant } from "../context/TenantContext";
import { useAuth } from "../context/AuthContext";
import { useTenantChats } from "../hooks/useTenantChats";
import { useTenantReservations } from "../hooks/useTenantReservations";
import { useToast } from "../context/ToastContext";
import { useLanguage } from "../context/LanguageContext";
import { getPackage } from "../config";
import LanguageSwitcher from "./LanguageSwitcher";
import ConfirmDialog from "./ConfirmDialog";
import PortalAiAgent from "./PortalAiAgent";
import "../portal.css";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { getBoutiqueAgeAndTrial } from "../utils/trialHelper";

export default function PortalLayout() {
  const { business, slug, businessId } = useTenant();
  const { logout } = useAuth();
  const { unreadCount } = useTenantChats({ admin: true });
  const { items: reservations } = useTenantReservations({ admin: true });
  const { show } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const trialInfo = getBoutiqueAgeAndTrial(business);

  const [copied, setCopied] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [supportUnread, setSupportUnread] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile sidebar on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Listen for unread support replies from the platform admin
  useEffect(() => {
    if (!businessId) return;
    const unsub = onSnapshot(
      doc(db, "support_chats", businessId),
      (snap) => { setSupportUnread(!!snap.data()?.unreadByOwner); },
      () => {}
    );
    return () => unsub();
  }, [businessId]);

  const storeUrl = `${window.location.origin}/store/${slug}`;
  const pkg = getPackage(business?.package);

  const pendingReservations = reservations.filter((r) => r.status === "requested").length;
  const hasNotifications = pendingReservations > 0 || unreadCount > 0 || supportUnread;
  const totalNotifications = pendingReservations + unreadCount + (supportUnread ? 1 : 0);

  const copyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      show("Storefront link copied to clipboard!");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      show("Could not copy link.", "error");
    }
  };

  const statusMeta = () => {
    const s = business?.status;
    if (s === "approved" || s === "active") return { color: "#10b981", bg: "rgba(16,185,129,0.14)", label: t("statusApproved", "Live") };
    if (s === "pending")   return { color: "#f59e0b", bg: "rgba(245,158,11,0.14)", label: t("statusPending", "Pending Review") };
    if (s === "suspended") return { color: "#ef4444", bg: "rgba(239,68,68,0.14)", label: t("statusSuspended", "Suspended") };
    if (s === "rejected")  return { color: "#ef4444", bg: "rgba(239,68,68,0.14)", label: t("statusRejected", "Rejected") };
    return { color: "#9ca3af", bg: "rgba(156,163,175,0.14)", label: s || "Active" };
  };
  const status = statusMeta();

  const navGroups = [
    {
      title: t("operations", "OPERATIONS"),
      items: [
        { label: t("overview", "Overview"), to: `/portal/${slug}`, icon: LayoutDashboard, end: true },
        { label: t("products", "Products & Stock"), to: `/portal/${slug}/products`, icon: Package },
        {
          label: t("ordersNav", "Orders"),
          to: `/portal/${slug}/reservations`,
          icon: CalendarCheck,
          badge: pendingReservations,
          badgeColor: "#f59e0b",
        },
      ],
    },
    {
      title: t("conciergeAndChat", "CUSTOMER CARE"),
      items: [
        {
          label: t("customerInbox", "Customer Inbox"),
          to: `/portal/${slug}/inbox`,
          icon: MessageSquare,
          badge: unreadCount,
          badgeColor: "#ef4444",
        },
        {
          label: t("platformSupport", "Platform Support"),
          to: `/portal/${slug}/support`,
          icon: Headphones,
          badge: supportUnread ? 1 : 0,
          badgeColor: "#3b82f6",
        },
      ],
    },
    {
      title: t("brandAndAccount", "STORE & BILLING"),
      items: [
        { label: t("branding", "Storefront & Brand"), to: `/portal/${slug}/branding`, icon: Palette },
        { label: t("subscription", "Plan & Billing"), to: `/portal/${slug}/subscription`, icon: CreditCard },
      ],
    },
  ];

  // Current section label for topbar context
  const pathEnd = location.pathname.split("/").filter(Boolean).pop();
  const sectionTitles = {
    [slug]: t("overview", "Overview"),
    products: t("productsAndCatalog", "Products & Catalog"),
    reservations: t("reservationPipeline", "Orders & Reservations"),
    inbox: t("conciergeInbox", "Customer Inbox"),
    support: t("platformSupport", "Platform Support"),
    branding: t("brandIdentityAndStorefront", "Storefront & Branding"),
    subscription: t("planAndBilling", "Plan & Billing"),
  };
  const currentSectionTitle = sectionTitles[pathEnd] || t("businessPortal", "Business Portal");

  return (
    <div className="portal-shell">
      {/* Mobile Backdrop */}
      <div
        className={`portal-sidebar-backdrop ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* ── LEFT SIDEBAR ── */}
      <aside className={`portal-sidebar-v2 ${mobileMenuOpen ? "open" : ""}`}>
        {/* Workspace Identity Header */}
        <div
          style={{
            padding: "18px 16px 14px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <Link
            to={`/portal/${slug}`}
            style={{ display: "flex", alignItems: "center", gap: "11px", textDecoration: "none", minWidth: 0, flex: 1 }}
          >
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "11px",
                background: business?.accentColor || "linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)",
                border: "1px solid rgba(255,255,255,0.18)",
                display: "grid",
                placeItems: "center",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: "17px",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {business?.logoUrl ? (
                <img src={business.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <span>{business?.name?.charAt(0)?.toUpperCase() || "B"}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "14.5px",
                  fontWeight: 700,
                  color: "#ffffff",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {business?.name || "Business"}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    background: status.color,
                    boxShadow: status.color === "#10b981" ? "0 0 6px #10b981" : "none",
                  }}
                />
                <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.68)", fontWeight: 500 }}>
                  {status.label} · {business?.currency || "ETB"}
                </span>
              </div>
            </div>
          </Link>

          <button
            type="button"
            className="portal-sidebar-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={17} />
          </button>
        </div>

        {/* Storefront Quick Bar inside Sidebar */}
        <div style={{ padding: "12px 14px 4px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 10px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <Store size={14} color="#34d399" style={{ flexShrink: 0 }} />
            <span
              style={{
                flex: 1,
                fontSize: "11.5px",
                fontFamily: "monospace",
                color: "rgba(255,255,255,0.8)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              /store/{slug}
            </span>
            <button
              type="button"
              onClick={copyStoreLink}
              title={t("copy", "Copy storefront link")}
              style={{
                background: copied ? "#10b981" : "rgba(255,255,255,0.1)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                width: "26px",
                height: "26px",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
            <a
              href={`/store/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              title={t("viewLiveStore", "Visit live store")}
              style={{
                background: "rgba(52, 211, 153, 0.18)",
                color: "#6ee7b7",
                borderRadius: "6px",
                width: "26px",
                height: "26px",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {/* Navigation Groups */}
        <nav style={{ flex: 1, padding: "14px 12px" }} aria-label="Portal navigation">
          {navGroups.map((group) => (
            <div key={group.title} style={{ marginBottom: "20px" }}>
              <span
                style={{
                  display: "block",
                  fontSize: "10.5px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "rgba(255, 255, 255, 0.42)",
                  padding: "0 10px 7px",
                  textTransform: "uppercase",
                }}
              >
                {group.title}
              </span>

              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      style={({ isActive }) => ({
                        display: "flex",
                        alignItems: "center",
                        gap: "11px",
                        padding: "9.5px 12px",
                        borderRadius: "10px",
                        fontSize: "13.5px",
                        fontWeight: isActive ? 600 : 500,
                        textDecoration: "none",
                        color: isActive ? "#ffffff" : "rgba(255, 255, 255, 0.72)",
                        background: isActive ? "rgba(252, 211, 77, 0.13)" : "transparent",
                        boxShadow: isActive ? "inset 3px 0 0 #fcd34d" : "none",
                        transition: "all 0.15s ease",
                      })}
                    >
                      <Icon size={17} style={{ opacity: 0.95, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {item.badge > 0 && (
                        <span
                          style={{
                            background: item.badgeColor || "#ef4444",
                            color: "#ffffff",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 700,
                            padding: "1px 7px",
                            minWidth: "18px",
                            textAlign: "center",
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Compact Plan & Trial Footer Card */}
        <div
          style={{
            padding: "14px",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            background: "rgba(0, 0, 0, 0.18)",
          }}
        >
          <Link
            to={`/portal/${slug}/subscription`}
            style={{
              display: "block",
              background: "rgba(255, 255, 255, 0.05)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              borderRadius: "12px",
              padding: "12px",
              textDecoration: "none",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#fcd34d" }}>
                {pkg?.name} {t("plan", "Plan")}
              </span>
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: "99px",
                  background: trialInfo.isTrial ? "rgba(52,211,153,0.16)" : "rgba(255,255,255,0.1)",
                  color: trialInfo.isTrial ? "#6ee7b7" : "rgba(255,255,255,0.8)",
                }}
              >
                {t("dayActiveLabel", "Day")} {trialInfo.daysActive}
              </span>
            </div>

            {trialInfo.isTrial ? (
              <>
                <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.68)", marginBottom: "7px" }}>
                  {trialInfo.trialDaysRemaining} {t("daysRemainingLabel", "days left")} · {t("freeTrial", "Free Trial")}
                </div>
                <div style={{ height: "5px", borderRadius: "99px", background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${trialInfo.trialProgressPercent}%`,
                      background: "linear-gradient(90deg, #34d399, #fcd34d)",
                      borderRadius: "99px",
                    }}
                  />
                </div>
              </>
            ) : (
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.65)" }}>
                {t("manageSubscription", "Manage Plan & Billing")} →
              </div>
            )}
          </Link>

          <div
            style={{
              marginTop: "10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "11px",
              color: "rgba(255,255,255,0.45)",
              padding: "0 4px",
            }}
          >
            <Link to="/platform" style={{ color: "rgba(255,255,255,0.75)", textDecoration: "none", fontWeight: 600 }}>
              {t("platformHome", "Platform Home")} →
            </Link>
            <button
              type="button"
              className="portal-sidebar-signout"
              onClick={() => { setMobileMenuOpen(false); setConfirmSignOut(true); }}
            >
              <LogOut size={14} /> {t("signOut", "Sign out")}
            </button>
          </div>
        </div>
      </aside>

      {/* ── MAIN WORKSPACE COLUMN ── */}
      <div className="portal-main-wrap">
        {/* Clean Minimalist Topbar */}
        <header className="portal-topbar-v2">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <button
              type="button"
              className="portal-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "15.5px", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {currentSectionTitle}
              </div>
              <div className="portal-hide-mobile" style={{ fontSize: "11.5px", color: "#64748b" }}>
                {business?.name || "Business"} · {business?.category || "Luna Business"}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <a
              href={`/store/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              title={t("viewLiveStore", "Visit live store")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 11px",
                borderRadius: "9px",
                background: "#0d1f19",
                color: "#fcd34d",
                fontSize: "12px",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              <Store size={14} />
              <span className="portal-hide-mobile">{t("viewLiveStore", "Live Store")}</span>
              <ExternalLink size={11} />
            </a>

            {/* Compact Trial / Day Pill */}
            <Link
              to={`/portal/${slug}/subscription`}
              className="portal-hide-mobile"
              style={{
                textDecoration: "none",
                fontSize: "11.5px",
                fontWeight: 700,
                padding: "5px 10px",
                borderRadius: "99px",
                background: trialInfo.isTrial ? "#eff6ff" : "#f0fdf4",
                color: trialInfo.isTrial ? "#1d4ed8" : "#15803d",
                border: trialInfo.isTrial ? "1px solid #bfdbfe" : "1px solid #bbf7d0",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
              title="View plan and trial status"
            >
              {trialInfo.isTrial ? (
                <>
                  <Sparkles size={12} color="#d97706" />
                  <span>{t("dayActiveLabel", "Day")} {trialInfo.daysActive}/30 · {trialInfo.trialDaysRemaining}d left</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={12} color="#16a34a" />
                  <span>{t("dayActiveLabel", "Day")} {trialInfo.daysActive}</span>
                </>
              )}
            </Link>

            <LanguageSwitcher />

            {/* Platform Support */}
            <Link
              to={`/portal/${slug}/support`}
              className="portal-topbar-extra"
              title={t("platformSupport", "Platform Support")}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                background: supportUnread ? "#eff6ff" : "#f8fafc",
                border: "1px solid " + (supportUnread ? "#bfdbfe" : "#e2e8f0"),
                color: supportUnread ? "#2563eb" : "#64748b",
                textDecoration: "none",
              }}
            >
              <Headphones size={17} />
              {supportUnread && (
                <span
                  style={{
                    position: "absolute",
                    top: "5px",
                    right: "5px",
                    width: "7px",
                    height: "7px",
                    borderRadius: "50%",
                    background: "#2563eb",
                  }}
                />
              )}
            </Link>

            {/* Notifications */}
            <Link
              to={`/portal/${slug}/reservations`}
              title={hasNotifications ? `${totalNotifications} pending alerts` : t("noNotifications", "All caught up")}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                background: hasNotifications ? "rgba(245,158,11,0.1)" : "#f8fafc",
                border: "1px solid " + (hasNotifications ? "rgba(245,158,11,0.3)" : "#e2e8f0"),
                color: hasNotifications ? "#d97706" : "#64748b",
                textDecoration: "none",
              }}
            >
              <Bell size={17} />
              {hasNotifications && (
                <span
                  style={{
                    position: "absolute",
                    top: "-4px",
                    right: "-4px",
                    background: "#dc2626",
                    color: "#ffffff",
                    borderRadius: "99px",
                    fontSize: "10px",
                    fontWeight: 700,
                    padding: "1px 5px",
                    minWidth: "15px",
                    textAlign: "center",
                    lineHeight: "1.4",
                  }}
                >
                  {totalNotifications > 99 ? "99+" : totalNotifications}
                </span>
              )}
            </Link>

            {/* Sign Out */}
            <button
              type="button"
              className="portal-topbar-extra"
              onClick={() => setConfirmSignOut(true)}
              title={t("signOut", "Sign out")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12.5px",
                fontWeight: 600,
                padding: "7px 12px",
                borderRadius: "10px",
                background: "#ffffff",
                color: "#475569",
                border: "1px solid #e2e8f0",
                cursor: "pointer",
              }}
            >
              <LogOut size={14} />
              <span className="portal-hide-mobile">{t("signOut", "Sign out")}</span>
            </button>
          </div>
        </header>

        {/* Page Content Canvas */}
        <div className="portal-scroll-area">
          <main className="portal-content-canvas">
            <Outlet />
          </main>
        </div>

        {/* Phone navigation: daily work one tap away, everything else under More */}
        <nav className="portal-tabbar" aria-label={t("portalNavigation", "Portal navigation")}>
          {[
            { to: `/portal/${slug}`, end: true, icon: LayoutDashboard, label: t("tabHome", "Home") },
            { to: `/portal/${slug}/reservations`, icon: CalendarCheck, label: t("tabOrders", "Orders"), count: pendingReservations },
            { to: `/portal/${slug}/inbox`, icon: MessageSquare, label: t("tabMessages", "Messages"), count: unreadCount },
            { to: `/portal/${slug}/products`, icon: Package, label: t("products", "Products") },
          ].map(({ to, end, icon: Icon, label, count }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
              {count > 0 && <span className="portal-tab-count">{count > 99 ? "99+" : count}</span>}
            </NavLink>
          ))}
          <button type="button" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)}>
            <Menu size={20} aria-hidden="true" />
            <span>{t("tabMore", "More")}</span>
          </button>
        </nav>
      </div>

      {/* Sign Out Confirmation Modal */}
      <ConfirmDialog
        open={confirmSignOut}
        variant="signout"
        title={t("signOutConfirmTitle", `Sign out of ${business?.name || "your business"}?`)}
        description={t("signOutConfirmDesc", "You will exit the business operations dashboard.")}
        confirmLabel={t("signOut", "Sign out")}
        cancelLabel={t("cancel", "Cancel")}
        onClose={() => setConfirmSignOut(false)}
        onConfirm={async () => {
          setConfirmSignOut(false);
          await logout();
          navigate("/login");
        }}
      />

      {/* Portal AI Business Agent */}
      <PortalAiAgent
        pendingReservations={pendingReservations}
        unreadCount={unreadCount}
        storeUrl={storeUrl}
      />
    </div>
  );
}
