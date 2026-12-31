import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Copy, MessageSquare, Package, PackageCheck, Plus, ShoppingBag } from "lucide-react";
import SalesChart from "../../components/SalesChart";
import { useTenant } from "../../context/TenantContext";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTenantChats } from "../../hooks/useTenantChats";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useTenantReservations } from "../../hooks/useTenantReservations";
import { getBusinessEntitlements } from "../../utils/trialHelper";
import { getSalesStats, getStockAlerts, oldestWaitingDays, orderValue } from "../../utils/salesStats";
import { money } from "../../config";

// The one obvious next step for each open order.
const NEXT_STEP = {
  requested: { status: "confirmed", key: "confirmOrder", label: "Confirm" },
  confirmed: { status: "completed", key: "markCompleted", label: "Mark completed" },
};

function Notice({ tone, title, children, action }) {
  return (
    <div className={`home-notice ${tone}`} role="status">
      <AlertTriangle size={19} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <span>{children}</span>
      </div>
      {action}
    </div>
  );
}

export default function PortalOverview() {
  const { business, slug } = useTenant();
  const { items: products, loading: productsLoading } = useTenantProducts({ publishedOnly: false });
  const { items: orders, loading: ordersLoading, error, updateStatus } = useTenantReservations({ admin: true });
  const { unreadCount } = useTenantChats({ admin: true });
  const { show } = useToast();
  const { t } = useLanguage();
  const [busyId, setBusyId] = useState("");
  const sharedKey = `luna_shared_${slug}`;
  const [shared, setShared] = useState(() => {
    try {
      return localStorage.getItem(sharedKey) === "1";
    } catch {
      return false;
    }
  });

  const base = `/portal/${slug}`;
  const currency = business?.currency || "ETB";
  const entitlements = getBusinessEntitlements(business);
  const { trialInfo } = entitlements;
  const sales = useMemo(() => getSalesStats(orders), [orders]);
  const stock = useMemo(() => getStockAlerts(products), [products]);
  const requested = orders.filter((r) => (r.status || "requested") === "requested");
  const confirmed = orders.filter((r) => r.status === "confirmed");
  const waitingDays = oldestWaitingDays(orders);
  const openOrders = [...requested, ...confirmed].slice(0, 6);
  const loading = productsLoading || ordersLoading;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/store/${slug}`);
      show(t("storeLinkCopied", "Store link copied."));
      setShared(true);
      localStorage.setItem(sharedKey, "1");
    } catch {
      show(t("copyFailed", "Could not copy the link."), "error");
    }
  };

  const advance = async (order) => {
    const step = NEXT_STEP[order.status || "requested"];
    setBusyId(order.id);
    try {
      await updateStatus(order.id, step.status);
      show(step.status === "confirmed" ? t("orderConfirmedToast", "Order confirmed. Stock updated.") : t("orderCompletedToast", "Order completed."));
    } catch (err) {
      show(err?.message || t("orderUpdateFailed", "Could not update the order."), "error");
    } finally {
      setBusyId("");
    }
  };

  const tasks = [
    requested.length > 0 && {
      icon: Clock, tone: "urgent", to: `${base}/reservations`, count: requested.length,
      title: t("taskNewOrders", "New orders to confirm"),
      detail: waitingDays > 0 ? `${t("taskOldestWaiting", "Oldest has waited")} ${waitingDays} ${waitingDays === 1 ? t("dayWord", "day") : t("daysWord", "days")}` : t("taskAnswerToday", "Customers are waiting for your answer"),
    },
    unreadCount > 0 && {
      icon: MessageSquare, tone: "urgent", to: `${base}/inbox`, count: unreadCount,
      title: t("taskUnread", "Messages to answer"), detail: t("taskUnreadSub", "From customers on your store"),
    },
    confirmed.length > 0 && {
      icon: PackageCheck, tone: "calm", to: `${base}/reservations`, count: confirmed.length,
      title: t("taskHandOver", "Orders to hand over"), detail: t("taskHandOverSub", "Mark them completed after pickup or delivery"),
    },
    stock.out.length > 0 && {
      icon: Package, tone: "warn", to: `${base}/products`, count: stock.out.length,
      title: t("taskSoldOut", "Products sold out"), detail: stock.out.slice(0, 2).map((p) => p.title).join(", "),
    },
    stock.low.length > 0 && {
      icon: Package, tone: "warn", to: `${base}/products`, count: stock.low.length,
      title: t("taskLowStock", "Products running low"), detail: stock.low.slice(0, 2).map((p) => p.title).join(", "),
    },
  ].filter(Boolean);

  const setup = [
    { done: products.length > 0, title: t("setupProduct", "Add your first product"), to: `${base}/products` },
    { done: Boolean(business?.logoUrl), title: t("setupLogo", "Add your logo"), to: `${base}/branding` },
    { done: Boolean(business?.phone && business?.address), title: t("setupContact", "Add your phone and address"), to: `${base}/branding` },
    { done: shared, title: t("setupShare", "Share your store link"), onClick: copyLink },
  ];
  const setupDone = setup.filter((s) => s.done).length;

  // Leads the page for a new shop; steps aside once there are orders to handle.
  const setupCard = !loading && setupDone < setup.length && (
      <section className="portal-card home-card" aria-labelledby="home-setup">
        <div className="home-card-head">
          <h2 id="home-setup">{t("setupTitle", "Get your store ready")}</h2>
          <span>{setupDone} / {setup.length}</span>
        </div>
        <ul className="home-setup">
          {setup.filter((step) => !step.done).map((step) => {
            const body = (
              <>
                <span className="home-setup-mark" />
                <span>{step.title}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </>
            );
            return (
              <li key={step.title}>
                {step.to ? <Link to={step.to}>{body}</Link> : <button type="button" onClick={step.onClick}>{body}</button>}
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <div className="home">
      <header className="home-head">
        <div>
          <h1>{business?.name}</h1>
          <p>
            <Link to={`${base}/subscription`}>
              {trialInfo.isTrial && !entitlements.isPaidActive
                ? `${t("freeTrial", "Free trial")} · ${trialInfo.trialDaysRemaining} ${t("daysRemainingLabel", "days left")}`
                : `${entitlements.pkg.name} ${t("plan", "plan")}`}
            </Link>
          </p>
        </div>
        <div className="home-head-actions">
          <button type="button" className="home-btn" onClick={copyLink}><Copy size={16} /> {t("copyStoreLink", "Copy store link")}</button>
          <Link className="home-btn primary" to={`${base}/products`}><Plus size={16} /> {t("addNewProduct", "Add product")}</Link>
        </div>
      </header>

      {business?.status === "pending" && (
        <Notice tone="warn" title={t("pendingApprovalBannerTitle", "Application under review")}>
          {t("pendingApprovalBannerDesc", "You can add products and customize your store while you wait.")}
        </Notice>
      )}
      {business?.status === "suspended" && (
        <Notice tone="bad" title={t("suspendedBannerTitle", "Store suspended")} action={<Link className="home-btn" to={`${base}/support`}>{t("platformSupport", "Platform Support")}</Link>}>
          {business.suspensionReason || t("suspendedBannerDesc", "Please contact platform support.")}
        </Notice>
      )}
      {business?.status === "rejected" && (
        <Notice tone="bad" title={t("statusRejected", "Rejected")} action={<Link className="home-btn" to={`${base}/support`}>{t("platformSupport", "Platform Support")}</Link>}>
          {business.rejectionReason || t("storefrontRejectedOwnerBanner", "Your application was not approved.")}
        </Notice>
      )}
      {!entitlements.hasStoreAccess && !["suspended", "rejected"].includes(business?.status) && (
        <Notice
          tone="bad"
          title={entitlements.isOverdue ? t("paymentOverdueBannerTitle", "Payment overdue: store paused") : t("trialExpiredBannerTitle", "Free trial ended: store paused")}
          action={<Link className="home-btn" to={`${base}/subscription`}>{t("activatePlanCta", "Activate plan")}</Link>}
        >
          {t("trialExpiredBannerDesc", "Customers cannot browse or order until your plan is active.")}
        </Notice>
      )}
      {error && <Notice tone="bad" title={t("ordersLoadFailed", "Could not load your orders")}>{error}</Notice>}

      {tasks.length === 0 && setupCard}

      <div className="home-grid">
        <section className="portal-card home-card" aria-labelledby="home-tasks">
          <div className="home-card-head"><h2 id="home-tasks">{t("needsAttention", "Needs your attention")}</h2></div>
          {loading ? (
            <div className="luna-skeleton" style={{ height: "120px", borderRadius: "10px" }} />
          ) : tasks.length === 0 ? (
            <div className="home-empty"><CheckCircle2 size={22} color="#178a5c" /><span>{t("allCaughtUp", "You're all caught up.")}</span></div>
          ) : (
            <ul className="home-tasks">
              {tasks.map(({ icon: Icon, tone, to, title, detail, count }) => (
                <li key={title}>
                  <Link to={to}>
                    <span className={`home-task-icon ${tone}`}><Icon size={18} aria-hidden="true" /></span>
                    <span className="home-task-text"><strong>{title}</strong><small>{detail}</small></span>
                    <b>{count}</b>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="portal-card home-card" aria-labelledby="home-sales">
          <div className="home-card-head">
            <h2 id="home-sales">{t("salesTitle", "Completed sales")}</h2>
            <span>{t("last14Days", "Last 14 days")}</span>
          </div>
          <div className="home-figures">
            <div>
              <small>{t("last7Days", "Last 7 days")}</small>
              <strong>{money(sales.total, currency)}</strong>
              <span>
                {sales.changePercent === null
                  ? `${sales.orders} ${t("ordersWord", "orders")}`
                  : `${sales.changePercent > 0 ? "▲" : sales.changePercent < 0 ? "▼" : ""} ${Math.abs(sales.changePercent)}% ${t("vsPrevious7", "vs previous 7 days")}`}
              </span>
            </div>
            <div>
              <small>{t("today", "Today")}</small>
              <strong>{money(sales.today, currency)}</strong>
            </div>
          </div>
          {sales.daily.some((d) => d.total > 0) ? (
            <SalesChart daily={sales.daily} currency={currency} />
          ) : (
            <p className="home-hint">{t("noSalesYet", "Sales appear here when you mark an order as completed.")}</p>
          )}
        </section>
      </div>

      {tasks.length > 0 && setupCard}

      <section className="portal-card home-card" aria-labelledby="home-orders">
        <div className="home-card-head">
          <h2 id="home-orders">{t("openOrders", "Open orders")}</h2>
          <Link to={`${base}/reservations`}>{t("viewAll", "View all")}</Link>
        </div>
        {!loading && openOrders.length === 0 ? (
          <div className="home-empty"><ShoppingBag size={22} /><span>{t("noOpenOrders", "No open orders. Share your store link to get the next one.")}</span></div>
        ) : (
          <ul className="home-orders">
            {openOrders.map((r) => {
              const status = r.status || "requested";
              const step = NEXT_STEP[status];
              return (
                <li key={r.id}>
                  {r.productImage ? <img src={r.productImage} alt="" loading="lazy" /> : <span className="home-order-blank"><ShoppingBag size={18} /></span>}
                  <div className="home-order-text">
                    <strong>{r.productTitle}</strong>
                    <span>{[r.customerName, Number(r.quantity) > 1 && `× ${r.quantity}`, r.size].filter(Boolean).join(" · ")}</span>
                    <span>
                      <em className={`home-status ${status}`}>{t(status, status)}</em>
                      {money(orderValue(r), currency)}
                    </span>
                    {r.customerPhone && <a href={`tel:${r.customerPhone.replace(/[^+\d]/g, "")}`}>{r.customerPhone}</a>}
                  </div>
                  <button type="button" className={`home-btn ${status === "requested" ? "primary" : ""}`} disabled={busyId === r.id} onClick={() => advance(r)}>
                    {busyId === r.id ? t("saving", "Saving…") : t(step.key, step.label)}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
