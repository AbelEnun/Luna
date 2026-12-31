import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, MapPin, User, Mail, ExternalLink, ShoppingBag, Search, X, Phone } from "lucide-react";
import { useTenant } from "../../context/TenantContext";
import { useTenantReservations } from "../../hooks/useTenantReservations";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { money } from "../../config";
import { NEXT_STEP } from "../../utils/orderSteps";

const STATUSES = ["all", "requested", "confirmed", "completed", "cancelled"];

export default function PortalReservations() {
  const { business, slug } = useTenant();
  const { items: reservations, loading, error, updateStatus } = useTenantReservations({ admin: true });
  const { show } = useToast();
  const { t } = useLanguage();

  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const filtered = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return reservations.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!needle) return true;
      return `${r.productTitle || ""} ${r.customerName || ""} ${r.customerEmail || ""} ${r.note || ""} ${r.size || ""}`
        .toLowerCase()
        .includes(needle);
    });
  }, [reservations, filter, searchQuery]);

  const handleStatusChange = async (id, newStatus) => {
    setUpdatingId(id);
    try {
      await updateStatus(id, newStatus);
      show(`Reservation marked as ${newStatus}. Stock updated automatically.`);
    } catch (err) {
      show(err?.message || "Failed to update reservation status.", "error");
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="eyebrow">{t("clientServices", "Customer Orders & Bookings")}</span>
          <h1>{t("reservationPipeline", "Orders & Reservation Pipeline")}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t("reviewFittingRequests", "Review customer reservation requests, pickup holds, and update order statuses.")}
          </p>
        </div>
        <span style={{ fontSize: "13px", color: "#64748b", fontWeight: 600 }}>
          {t("showing", "Showing")} <strong>{filtered.length}</strong> / {reservations.length}
        </span>
      </div>

      {/* Store-Style Unified Filter & Search Toolbar */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "14px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          boxShadow: "0 4px 16px -6px rgba(15, 23, 42, 0.05)",
        }}
      >
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }} role="group" aria-label={t("filterStatus", "Filter status")}>
          {STATUSES.map((status) => {
            const active = filter === status;
            const label = status === "all" ? t("all", "All") : t(status, status);
            const count = status === "all" ? reservations.length : reservations.filter((r) => r.status === status).length;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(status)}
                style={{
                  padding: "6px 13px",
                  borderRadius: "99px",
                  fontSize: "12.5px",
                  fontWeight: active ? 700 : 500,
                  border: active ? "1px solid #18392f" : "1px solid #e2e8f0",
                  background: active ? "#18392f" : "#f8fafc",
                  color: active ? "#ffffff" : "#475569",
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ paddingTop: "10px", borderTop: "1px solid #f1f5f9", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
          <div style={{ position: "relative", minWidth: 0, flex: "1 1 220px", maxWidth: "400px" }}>
            <Search size={14} color="#94a3b8" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchReservationsPlaceholder", "Search by item, customer, or note…")}
              style={{
                width: "100%",
                padding: "8px 28px 8px 32px",
                borderRadius: "9px",
                border: "1px solid #cbd5e1",
                fontSize: "13px",
                background: "#f8fafc",
                boxSizing: "border-box",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                style={{
                  position: "absolute",
                  right: "9px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#94a3b8",
                  padding: 0,
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {filtered.length === 0 && !loading && (
        <div className="portal-card" style={{ padding: "56px 24px", textAlign: "center", color: "#64748b" }}>
          <CalendarCheck size={38} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
          <p style={{ margin: "0 0 4px", fontWeight: 600, color: "#334155" }}>No matching reservations found.</p>
          <span style={{ fontSize: "13px" }}>
            {reservations.length === 0
              ? "Customer order holds and booking requests will appear here."
              : "Try clearing your filter or search query."}
          </span>
        </div>
      )}

      <div className="reservation-cards-grid">
        {filtered.map((r) => {
          const st = r.status || "requested";
          return (
            <article key={r.id} className="reservation-pipeline-card portal-card" style={{ padding: "18px 20px" }}>
              <div className="pipeline-card-left">
                {r.productImage ? (
                  <img src={r.productImage} alt="" className="pipeline-product-thumb" />
                ) : (
                  <div
                    style={{
                      width: "64px",
                      height: "76px",
                      borderRadius: "8px",
                      background: "#f1f5f9",
                      display: "grid",
                      placeItems: "center",
                      color: "#94a3b8",
                      flexShrink: 0,
                    }}
                  >
                    <ShoppingBag size={22} />
                  </div>
                )}
                <div className="pipeline-product-info">
                  <span className={`status-badge status-${st}`} style={{ fontSize: "11px", alignSelf: "flex-start", marginBottom: "6px" }}>
                    {t(st, st)}
                  </span>
                  <strong className="pipeline-product-title">{r.productTitle}</strong>
                  {r.productPrice > 0 && (
                    <span className="pipeline-product-price">
                      {money(r.productPrice * Math.max(1, Number(r.quantity || 1)), business?.currency)}
                    </span>
                  )}
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
                    {Number(r.quantity || 1) > 1 && (
                      <span className="pipeline-size-tag" style={{ background: "#f0fdf4", color: "#15803d" }}>
                        Qty: {r.quantity}
                      </span>
                    )}
                    {r.size && <span className="pipeline-size-tag">{r.size}</span>}
                  </div>
                </div>
              </div>

              <div className="pipeline-card-center">
                <div className="customer-meta" style={{ flexWrap: "wrap" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <User size={13} color="#64748b" />
                    <strong>{r.customerName || "Customer"}</strong>
                  </span>
                  {r.customerPhone && (
                    <a href={`tel:${r.customerPhone.replace(/[^+\d]/g, "")}`} style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#18392f", fontWeight: 600 }}>
                      <Phone size={13} />
                      {r.customerPhone}
                    </a>
                  )}
                  {r.customerEmail && (
                    <span className="customer-email" style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#64748b" }}>
                      <Mail size={13} />
                      {r.customerEmail}
                    </span>
                  )}
                </div>
                {r.deliveryAddress && (
                  <p style={{ margin: "0 0 8px", fontSize: "13.5px", display: "flex", gap: "6px" }}>
                    <MapPin size={15} style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span><strong>{t("deliverTo", "Deliver to")}:</strong> {r.deliveryAddress}</span>
                  </p>
                )}
                {r.note && (
                  <div className="pipeline-note-box">
                    <p style={{ margin: 0 }}>“{r.note}”</p>
                  </div>
                )}
              </div>

              <div className="pipeline-card-right">
                {NEXT_STEP[st] && (
                  <button
                    type="button"
                    className={`home-btn ${st === "requested" ? "primary" : ""}`}
                    style={{ width: "100%" }}
                    disabled={updatingId === r.id}
                    onClick={() => handleStatusChange(r.id, NEXT_STEP[st].status)}
                  >
                    {t(NEXT_STEP[st].key, NEXT_STEP[st].label)}
                  </button>
                )}
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12px", fontWeight: 600, color: "#475569", width: "100%" }}>
                  <span>{t("status", "Status")}</span>
                  <select
                    value={st}
                    disabled={updatingId === r.id}
                    onChange={(e) => handleStatusChange(r.id, e.target.value)}
                    className={`status-select status-${st}`}
                    style={{ width: "100%" }}
                  >
                    <option value="requested">{t("requested", "Requested")}</option>
                    <option value="confirmed">{t("confirmed", "Confirmed")}</option>
                    <option value="completed">{t("completed", "Completed")}</option>
                    <option value="cancelled">{t("cancelled", "Cancelled")}</option>
                  </select>
                </label>
                {slug && r.productId && (
                  <Link
                    to={`/store/${slug}/product/${r.productId}`}
                    target="_blank"
                    className="link"
                    style={{ fontSize: "12px", marginTop: "4px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    {t("viewStore", "View Item")} <ExternalLink size={11} />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
