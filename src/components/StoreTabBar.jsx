import { NavLink, useLocation } from "react-router-dom";
import { CalendarDays, Heart, MessageSquare, Sparkles, Store } from "lucide-react";
import { useTenant } from "../context/TenantContext";
import { useTenantChats } from "../hooks/useTenantChats";
import { useLanguage } from "../context/LanguageContext";
import { isAiConfigured } from "../utils/aiClient";

/** Which phone furniture a store page has: pages with their own bottom bar or form get none. */
export function useStoreBottomBar() {
  const { slug, isOwner } = useTenant();
  const { pathname } = useLocation();
  const page = pathname.split("/")[3] || "";
  return { base: `/store/${slug}`, visible: !isOwner && !["product", "chat"].includes(page), focused: ["product", "chat"].includes(page) };
}

export default function StoreTabBar() {
  const { base, visible } = useStoreBottomBar();
  const { unreadCount } = useTenantChats({ admin: false });
  const { t } = useLanguage();
  if (!visible) return null;

  const tabs = [
    { to: base, end: true, icon: Store, label: t("tabShop", "Shop") },
    { to: `${base}/wishlist`, icon: Heart, label: t("tabSaved", "Saved") },
    { to: `${base}/reservations`, icon: CalendarDays, label: t("tabOrders", "Orders") },
    { to: `${base}/chat`, icon: MessageSquare, label: t("tabChat", "Chat"), dot: unreadCount > 0 },
  ];
  return (
    <nav className="sf-tabbar" aria-label={t("storeNavigation", "Store navigation")}>
      {tabs.map(({ to, end, icon: Icon, label, dot }) => (
        <NavLink key={to} to={to} end={end}>
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
          {dot && <span className="sf-dot" />}
        </NavLink>
      ))}
      {isAiConfigured() && (
        <button type="button" onClick={() => window.dispatchEvent(new Event("luna:open-ai"))}>
          <Sparkles size={20} aria-hidden="true" />
          <span>{t("tabAskAi", "Ask AI")}</span>
        </button>
      )}
    </nav>
  );
}
