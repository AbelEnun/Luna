import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Package,
  CalendarCheck,
  MessageSquare,
  DollarSign,
  TrendingUp,
  Copy,
  Check,
  ExternalLink,
  Store,
  ArrowRight,
  Plus,
  Info,
  AlertTriangle,
  XCircle,
  Palette,
  Clock,
  ShoppingBag,
  Search,
  Sparkles,
} from "lucide-react";
import { useTenant } from "../../context/TenantContext";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useTenantReservations } from "../../hooks/useTenantReservations";
import { useTenantChats } from "../../hooks/useTenantChats";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { getBusinessEntitlements } from "../../utils/trialHelper";
import { money } from "../../config";

export default function PortalOverview() {
  const { business, slug } = useTenant();
  const { items: products } = useTenantProducts({ publishedOnly: false });
  const { items: reservations, loading: reservationsLoading, updateStatus } = useTenantReservations({ admin: true });
  const { chats, unreadCount } = useTenantChats({ admin: true });
  const { show } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const entitlements = getBusinessEntitlements(business);
  const trialInfo = entitlements.trialInfo;

  const [copied, setCopied] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const storeUrl = `${window.location.origin}/store/${slug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      show("Storefront link copied to clipboard!");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      show("Could not copy link automatically.", "error");
    }
  };

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t("goodMorning", "Good morning");
    if (hour < 18) return t("goodAfternoon", "Good afternoon");
    return t("goodEvening", "Good evening");
  }, [t]);

  const metrics = useMemo(() => {
    const totalCount = products.length;
    const visibleCount = products.filter((p) => p.published !== false).length;
    const soldOutCount = products.filter((p) => p.soldOut).length;
    const inventoryValuation = products.reduce(
      (acc, p) => acc + (Number(p.price) || 0) * (Number(p.stockQuantity) || 0),
      0
    );
    const pendingReservations = reservations.filter((r) => r.status === "requested").length;

    return {
      totalCount,
      visibleCount,
      soldOutCount,
      inventoryValuation,
      pendingReservations,
    };
  }, [products, reservations]);

  const pipeline = useMemo(() => {
    const requested = reservations.filter((r) => r.status === "requested").length;
    const confirmed = reservations.filter((r) => r.status === "confirmed").length;
    const completed = reservations.filter((r) => r.status === "completed").length;
    const cancelled = reservations.filter((r) => r.status === "cancelled").length;
    return { total: reservations.length, requested, confirmed, completed, cancelled };
  }, [reservations]);

  const kpiCards = [
    {
      label: t("totalCatalogPieces", "Catalog Items"),
      value: metrics.totalCount,
      sub: `${metrics.visibleCount} ${t("liveOnShowroom", "live")} · ${metrics.soldOutCount} ${t("soldOutBadge", "sold out")}`,
      icon: Package,
      iconBg: "rgba(24, 57, 47, 0.09)",
      iconColor: "#18392f",
      to: `/portal/${slug}/products`,
    },
    {
      label: t("inventoryValuation", "Inventory Value"),
      value: money(metrics.inventoryValuation, business?.currency),
      sub: t("estimatedRetailTotal", "Estimated retail total"),
      icon: DollarSign,
      iconBg: "rgba(180, 83, 9, 0.1)",
      iconColor: "#b45309",
      to: `/portal/${slug}/products`,
    },
    {
      label: t("activeReservations", "Pending Holds"),
      value: metrics.pendingReservations,
      sub: `${reservations.length} ${t("totalRequestsLabel", "total requests")}`,
      icon: CalendarCheck,
      iconBg: "rgba(37, 99, 235, 0.1)",
      iconColor: "#2563eb",
      to: `/portal/${slug}/reservations`,
    },
    {
      label: t("vipClientChats", "Customer Chats"),
      value: unreadCount,
      sub: `${chats.length} ${t("activeThreadsLabel", "active threads")}`,
      icon: MessageSquare,
      iconBg: "rgba(220, 38, 38, 0.1)",
      iconColor: "#dc2626",
      to: `/portal/${slug}/inbox`,
    },
  ];

  const handleQuickJump = (e) => {
    e.preventDefault();
    const val = quickSearch.trim();
    navigate(val ? `/portal/${slug}/products?search=${encodeURIComponent(val)}` : `/portal/${slug}/products`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* ── COMPACT OWNER HERO BANNER (matches StoreHome & PlatformHome dark-emerald + gold layout) ── */}
      <section
        className="luna-moon-hero"
        style={{
          position: "relative",
          borderRadius: "18px",
          overflow: "hidden",
          padding: "clamp(22px, 4vw, 34px)",
          background: business?.heroImageUrl
            ? `linear-gradient(120deg, rgba(13,31,25,0.92) 0%, rgba(24,57,47,0.85) 60%, rgba(15,23,42,0.82) 100%), url(${business.heroImageUrl}) center/cover`
            : "radial-gradient(90% 130% at 88% 15%, rgba(252, 211, 77, 0.16) 0%, transparent 55%), linear-gradient(125deg, #0d1f19 0%, #18392f 58%, #0f172a 100%)",
          color: "#ffffff",
          boxShadow: "0 16px 36px -14px rgba(13, 31, 25, 0.3)",
        }}
      >
        <div className="luna-moon-orb" aria-hidden="true" />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 11px",
                borderRadius: "99px",
                background: "rgba(255, 255, 255, 0.14)",
                backdropFilter: "blur(8px)",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.07em",
                textTransform: "uppercase",
                color: "#ffffff",
              }}
            >
              <Sparkles size={12} color="#fcd34d" />
              {t("operationsOverview", "Operations Console")} · {business?.category || "Luna"}
            </span>

            <Link
              to={`/portal/${slug}/subscription`}
              style={{
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "4px 11px",
                borderRadius: "99px",
                background: "rgba(252, 211, 77, 0.18)",
                border: "1px solid rgba(252, 211, 77, 0.35)",
                color: "#fcd34d",
                fontSize: "11px",
                fontWeight: 700,
              }}
            >
              <Clock size={11} />
              {t("dayActiveLabel", "Day")} {trialInfo.daysActive}
              {trialInfo.isTrial
                ? ` · ${trialInfo.trialDaysRemaining}d ${t("freeTrial", "Free Trial")}`
                : ` · ${entitlements.pkg.name}`}
            </Link>
          </div>

          <button
            type="button"
            onClick={copyLink}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              borderRadius: "99px",
              background: copied ? "#10b981" : "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.22)",
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? t("copied", "Copied!") : `/store/${slug}`}</span>
          </button>
        </div>

        <h1
          style={{
            fontFamily: "var(--display, serif)",
            fontSize: "clamp(24px, 3.6vw, 36px)",
            lineHeight: 1.1,
            fontWeight: 600,
            margin: "0 0 8px",
            color: "#ffffff",
          }}
        >
          {greeting}, {business?.name || "Business Owner"}
        </h1>

        <p
          style={{
            fontSize: "14px",
            color: "rgba(255, 255, 255, 0.84)",
            margin: "0 0 20px",
            maxWidth: "600px",
            lineHeight: 1.5,
          }}
        >
          {t("operationsOverviewDesc", "Manage your live catalog, confirm customer holds, and respond to chats in real time.")}
        </p>

        {/* In-Hero Quick Catalog Search + Action Buttons */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <form
            onSubmit={handleQuickJump}
            style={{
              display: "flex",
              alignItems: "center",
              background: "#ffffff",
              borderRadius: "10px",
              padding: "4px 4px 4px 12px",
              minWidth: "min(280px, 100%)",
              flex: "1 1 240px",
              maxWidth: "360px",
              boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
            }}
          >
            <Search size={15} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              type="search"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder={t("searchCatalogPlaceholder", "Jump to product, SKU…")}
              style={{
                border: "none",
                outline: "none",
                padding: "7px 10px",
                fontSize: "13px",
                flex: 1,
                minWidth: 0,
                color: "#0f172a",
                background: "transparent",
              }}
            />
            <button
              type="submit"
              style={{
                padding: "7px 13px",
                borderRadius: "7px",
                border: "none",
                background: "#18392f",
                color: "#ffffff",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {t("search", "Find")}
            </button>
          </form>

          <Link
            to={`/portal/${slug}/products`}
            className="luna-btn-sheen"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 18px",
              borderRadius: "10px",
              background: "#fcd34d",
              color: "#0d1f19",
              fontSize: "13px",
              fontWeight: 800,
              textDecoration: "none",
              boxShadow: "0 8px 18px rgba(0,0,0,0.18)",
            }}
          >
            <Plus size={15} />
            {t("addNewProduct", "Add Product")}
          </Link>

          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.14)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255, 255, 255, 0.28)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Store size={14} />
            {t("viewLiveStore", "Visit Store")}
            <ExternalLink size={12} />
          </a>

          <Link
            to={`/portal/${slug}/branding`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 14px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.1)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Palette size={14} />
            {t("editBrandStyle", "Customize")}
          </Link>
        </div>
      </section>

      {/* ── STATUS BANNERS ── */}
      {business?.status === "pending" && (
        <div
          style={{
            background: "#fffbeb",
            border: "1px solid #fde68a",
            borderLeft: "4px solid #f59e0b",
            borderRadius: "12px",
            padding: "14px 18px",
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
          }}
        >
          <AlertTriangle size={20} color="#d97706" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ color: "#92400e", fontSize: "14px", display: "block" }}>
              {t("pendingApprovalBannerTitle", "Application Under Review")}
            </strong>
            <span style={{ color: "#78350f", fontSize: "13px" }}>
              {t(
                "pendingApprovalBannerDesc",
                "Your business registration is being reviewed by the platform team. You can add products and customize branding while waiting."
              )}
            </span>
          </div>
        </div>
      )}

      {!entitlements.hasStoreAccess && business?.status !== "suspended" && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderLeft: "4px solid #dc2626",
            borderRadius: "12px",
            padding: "14px 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
            <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: "2px" }} />
            <div>
              <strong style={{ color: "#991b1b", fontSize: "14px", display: "block" }}>
                {entitlements.isOverdue
                  ? t("paymentOverdueBannerTitle", "Subscription Payment Overdue — Storefront Paused")
                  : t("trialExpiredBannerTitle", "30-Day Free Trial Ended — Storefront Paused")}
              </strong>
              <span style={{ color: "#7f1d1d", fontSize: "13px" }}>
                {t(
                  "trialExpiredBannerDesc",
                  "Customers cannot browse or place new reservations until your subscription plan is activated by Luna Admin."
                )}
              </span>
            </div>
          </div>
          <Link
            to={`/portal/${slug}/subscription`}
            className="btn"
            style={{
              padding: "9px 16px",
              borderRadius: "9px",
              fontSize: "13px",
              fontWeight: 700,
              background: "#b91c1c",
              borderColor: "#b91c1c",
              color: "#ffffff",
              whiteSpace: "nowrap",
            }}
          >
            {t("activatePlanCta", "Activate Plan")}
          </Link>
        </div>
      )}

      {business?.status === "suspended" && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderLeft: "4px solid #ef4444",
            borderRadius: "12px",
            padding: "14px 18px",
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
          }}
        >
          <XCircle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ color: "#991b1b", fontSize: "14px", display: "block" }}>
              {t("suspendedBannerTitle", "Storefront Temporarily Suspended")}
            </strong>
            <span style={{ color: "#7f1d1d", fontSize: "13px" }}>
              {business.suspensionReason ||
                t("suspendedBannerDesc", "Your account has been placed on hold. Please message platform support to resolve.")}
            </span>
          </div>
        </div>
      )}

      {business?.upgradeRequested && (
        <div
          style={{
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            borderLeft: "4px solid #3b82f6",
            borderRadius: "12px",
            padding: "12px 18px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <Info size={18} color="#2563eb" style={{ flexShrink: 0 }} />
          <span style={{ color: "#1e40af", fontSize: "13px" }}>
            {t("upgradeRequested", "Plan Upgrade Pending")}: Requested upgrade to <strong>{business.upgradeRequested}</strong>.
          </span>
        </div>
      )}

      {/* ── 4 BALANCED KPI CARDS (Clickable Shortcuts) ── */}
      <div className="portal-kpi-grid-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="portal-card"
              style={{
                padding: "18px",
                textDecoration: "none",
                color: "inherit",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transition: "transform 0.15s ease, border-color 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.borderColor = "#cbd5e1";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "none";
                e.currentTarget.style.borderColor = "#e2e8f0";
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#64748b" }}>{card.label}</span>
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "9px",
                    background: card.iconBg,
                    color: card.iconColor,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Icon size={17} />
                </div>
              </div>
              <div style={{ fontSize: "clamp(20px, 2.2vw, 26px)", fontWeight: 800, color: "#0f172a", lineHeight: 1.15, marginBottom: "4px" }}>
                {card.value}
              </div>
              <span style={{ fontSize: "12px", color: "#64748b" }}>{card.sub}</span>
            </Link>
          );
        })}
      </div>

      {/* ── TWO-COLUMN COMMAND CENTER ── */}
      <div className="portal-command-grid">
        {/* Left: Recent Orders & Reservations */}
        <div className="portal-card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
            <div>
              <h3 style={{ margin: "0 0 2px", fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
                {t("recentReservations", "Recent Orders & Reservations")}
              </h3>
              <span style={{ fontSize: "12px", color: "#64748b" }}>
                {reservations.length} total requests received
              </span>
            </div>
            <Link
              to={`/portal/${slug}/reservations`}
              style={{
                fontSize: "12.5px",
                fontWeight: 700,
                color: "#18392f",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              <span>{t("viewAll", "View all")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {reservationsLoading ? (
            <p style={{ color: "#94a3b8", fontSize: "14px" }}>{t("loading", "Loading requests…")}</p>
          ) : reservations.length === 0 ? (
            <div style={{ textAlign: "center", padding: "36px 16px", color: "#94a3b8" }}>
              <CalendarCheck size={36} style={{ margin: "0 auto 10px", opacity: 0.4 }} />
              <p style={{ margin: "0 0 4px", fontSize: "14px", fontWeight: 600, color: "#475569" }}>No reservations yet</p>
              <span style={{ fontSize: "12.5px", color: "#94a3b8" }}>Customer order holds and bookings will appear here.</span>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {reservations.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "12px",
                    borderRadius: "12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    flexWrap: "wrap",
                  }}
                >
                  {r.productImage ? (
                    <img
                      src={r.productImage}
                      alt=""
                      style={{ width: "44px", height: "48px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "44px",
                        height: "48px",
                        borderRadius: "8px",
                        background: "#e2e8f0",
                        display: "grid",
                        placeItems: "center",
                        color: "#94a3b8",
                        flexShrink: 0,
                      }}
                    >
                      <ShoppingBag size={18} />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: "140px" }}>
                    <strong
                      style={{
                        display: "block",
                        fontSize: "13.5px",
                        fontWeight: 700,
                        color: "#0f172a",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {r.productTitle || "Catalog Item"}
                    </strong>
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      {r.customerName || "Customer"}
                      {Number(r.quantity || 1) > 1 ? ` · Qty ${r.quantity}` : ""}
                      {r.size ? ` · ${r.size}` : ""}
                      {r.customerPhone ? ` · ${r.customerPhone}` : ""}
                    </span>
                    {r.note && (
                      <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#64748b", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        “{r.note}”
                      </p>
                    )}
                  </div>

                  <select
                    value={r.status || "requested"}
                    onChange={async (e) => {
                      const nextStatus = e.target.value;
                      try {
                        await updateStatus(r.id, nextStatus);
                        show(`Reservation marked as ${nextStatus}. Stock updated automatically.`);
                      } catch (err) {
                        show(err?.message || "Failed to update reservation status.", "error");
                      }
                    }}
                    style={{
                      padding: "6px 9px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: 600,
                      border: "1px solid #cbd5e1",
                      background:
                        r.status === "confirmed"
                          ? "#eff6ff"
                          : r.status === "completed"
                          ? "#f0fdf4"
                          : r.status === "cancelled"
                          ? "#fef2f2"
                          : "#fffbeb",
                      color:
                        r.status === "confirmed"
                          ? "#2563eb"
                          : r.status === "completed"
                          ? "#15803d"
                          : r.status === "cancelled"
                          ? "#b91c1c"
                          : "#b45309",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <option value="requested">{t("requested", "Requested")}</option>
                    <option value="confirmed">{t("confirmed", "Confirmed")}</option>
                    <option value="completed">{t("completed", "Completed")}</option>
                    <option value="cancelled">{t("cancelled", "Cancelled")}</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Customer Messages + Pipeline Summary */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div className="portal-card" style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
              <div>
                <h3 style={{ margin: "0 0 2px", fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
                  {t("recentCustomerChats", "Customer Messages")}
                </h3>
                <span style={{ fontSize: "12px", color: "#64748b" }}>
                  {unreadCount > 0 ? `${unreadCount} unread` : "Real-time customer inbox"}
                </span>
              </div>
              <Link
                to={`/portal/${slug}/inbox`}
                style={{
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#18392f",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>Open</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            {chats.length === 0 ? (
              <div style={{ textAlign: "center", padding: "26px 16px", color: "#94a3b8" }}>
                <MessageSquare size={30} style={{ margin: "0 auto 8px", opacity: 0.4 }} />
                <p style={{ margin: "0 0 2px", fontSize: "13.5px", fontWeight: 600, color: "#475569" }}>No messages yet</p>
                <span style={{ fontSize: "12px" }}>Customer questions from your storefront appear here.</span>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {chats.slice(0, 4).map((chat) => (
                  <Link
                    key={chat.id}
                    to={`/portal/${slug}/inbox`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 12px",
                      borderRadius: "11px",
                      background: chat.unreadByBusiness ? "rgba(220,38,38,0.04)" : "#f8fafc",
                      border: "1px solid " + (chat.unreadByBusiness ? "rgba(220,38,38,0.2)" : "#e2e8f0"),
                      textDecoration: "none",
                      color: "inherit",
                    }}
                  >
                    <div
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "9px",
                        background: "#18392f",
                        color: "#ffffff",
                        fontSize: "13px",
                        fontWeight: 700,
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {chat.customerName?.charAt(0)?.toUpperCase() || "C"}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                        <strong style={{ fontSize: "13px", color: "#0f172a" }}>{chat.customerName || "Customer"}</strong>
                        {chat.unreadByBusiness && (
                          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#dc2626", flexShrink: 0 }} />
                        )}
                      </div>
                      <p
                        style={{
                          margin: "2px 0 0",
                          fontSize: "12px",
                          color: chat.unreadByBusiness ? "#0f172a" : "#64748b",
                          fontWeight: chat.unreadByBusiness ? 600 : 400,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {chat.lastMessage || "Product inquiry"}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="portal-card" style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
              <h3 style={{ display: "flex", alignItems: "center", gap: "8px", margin: 0, fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
                <TrendingUp size={16} color="#10b981" />
                {t("reservationPipeline", "Order Pipeline")}
              </h3>
              <span style={{ fontSize: "12px", color: "#64748b" }}>{pipeline.total} total</span>
            </div>

            {pipeline.total === 0 ? (
              <p style={{ color: "#94a3b8", fontSize: "13px", margin: 0 }}>
                Orders and reservations will populate this breakdown automatically.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  { label: t("requested", "Requested"), count: pipeline.requested, color: "#f59e0b" },
                  { label: t("confirmed", "Confirmed"), count: pipeline.confirmed, color: "#2563eb" },
                  { label: t("completed", "Completed"), count: pipeline.completed, color: "#10b981" },
                  { label: t("cancelled", "Cancelled"), count: pipeline.cancelled, color: "#ef4444" },
                ].map(({ label, count, color }) => {
                  const pct = pipeline.total > 0 ? Math.round((count / pipeline.total) * 100) : 0;
                  return (
                    <div key={label} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ width: "86px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>{label}</span>
                      <div style={{ flex: 1, height: "8px", borderRadius: "999px", background: "#f1f5f9", overflow: "hidden" }}>
                        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: "999px" }} />
                      </div>
                      <span style={{ width: "26px", textAlign: "right", fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}>{count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
