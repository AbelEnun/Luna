import { CheckCircle2, ChevronRight, CreditCard, MessageSquare, Store, TrendingUp } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { getPackage, money } from "../config";

/** Super admin home: decisions waiting for a person first, then the state of the platform. */
export default function SuperOverview({ metrics, users, pendingProofs, supportUnread, onApprove, onReject, onApproveUpgrade, onOpen }) {
  const { t } = useLanguage();
  const queue = [
    ...pendingProofs.map((p) => ({
      id: `proof-${p.id}`, icon: CreditCard, title: p.businessName || t("payment", "Payment"),
      text: `${t("queuePayment", "Payment receipt to check")} · ${money(p.amount, p.currency || "ETB")}`,
      actions: <button type="button" className="home-btn" onClick={() => onOpen("Revenue & Pricing")}>{t("queueCheck", "Check receipt")}</button>,
    })),
    ...metrics.pending.map((b) => ({
      id: `biz-${b.id}`, icon: Store, title: b.name, text: [t("queueApplication", "New shop application"), b.category, b.phone || b.email].filter(Boolean).join(" · "),
      actions: (
        <>
          <button type="button" className="home-btn" onClick={() => onReject(b)}>{t("reject", "Reject")}</button>
          <button type="button" className="home-btn primary" onClick={() => onApprove(b)}>{t("approve", "Approve")}</button>
        </>
      ),
    })),
    ...metrics.upgradeRequested.map((b) => ({
      id: `up-${b.id}`, icon: TrendingUp, title: b.name, text: `${t("queueUpgrade", "Wants to change plan")}: ${getPackage(b.package).name} → ${getPackage(b.upgradeRequested).name}`,
      actions: <button type="button" className="home-btn" onClick={() => onApproveUpgrade(b)}>{t("approve", "Approve")}</button>,
    })),
    ...(supportUnread > 0
      ? [{ id: "support", icon: MessageSquare, title: t("supportInbox", "Support Inbox"), text: `${supportUnread} ${t("queueSupport", "unread conversations")}`, actions: <button type="button" className="home-btn" onClick={() => onOpen("Support Inbox")}>{t("open", "Open")}</button> }]
      : []),
  ];

  const figures = [
    [t("paidPerMonth", "Paid per month"), money(metrics.mrr, "ETB"), `${metrics.paying.length} ${t("payingShops", "paying shops")}`],
    [t("liveShops", "Live shops"), metrics.approved.length, `${metrics.suspended.length} ${t("statusSuspended", "Suspended")}`],
    [t("onTrial", "On free trial"), metrics.inTrial.length, `${metrics.trialExpired.length} ${t("trialEndedUnpaid", "ended without paying")}`],
    [t("platformUsers", "Platform Users"), users, `${metrics.overdue.length} ${t("overdueShops", "shops overdue")}`],
  ];

  return (
    <div className="home">
      <section className="portal-card home-card" aria-labelledby="queue">
        <div className="home-card-head"><h2 id="queue">{t("needsAttention", "Needs your attention")}</h2><span>{queue.length}</span></div>
        {queue.length === 0 ? (
          <div className="home-empty"><CheckCircle2 size={22} color="#178a5c" /><span>{t("allCaughtUp", "You're all caught up.")}</span></div>
        ) : (
          <ul className="home-orders">
            {queue.slice(0, 12).map(({ id, icon: Icon, title, text, actions }) => (
              <li key={id}>
                <span className="home-task-icon calm"><Icon size={18} aria-hidden="true" /></span>
                <div className="home-order-text"><strong>{title}</strong><span>{text}</span></div>
                <div className="home-head-actions">{actions}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="super-figures">
        {figures.map(([label, value, note]) => (
          <div key={label} className="portal-card home-card"><small>{label}</small><strong>{value}</strong><span>{note}</span></div>
        ))}
      </div>
      <button type="button" className="home-btn" style={{ alignSelf: "flex-start" }} onClick={() => onOpen("All Businesses")}>{t("allBoutiques", "All Businesses")} <ChevronRight size={16} /></button>
    </div>
  );
}
