import { useMemo } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, ArrowUpRight } from "lucide-react";
import { useTenant } from "../context/TenantContext";
import { useTenantProducts } from "../hooks/useTenantProducts";
import { useLanguage } from "../context/LanguageContext";
import FloatingAiWidget from "./FloatingAiWidget";
import { money } from "../config";

export default function StoreAiAssistant() {
  const { business, slug, isOwner, cameFromLuna } = useTenant();
  const { items: products } = useTenantProducts({ publishedOnly: true });
  const { t } = useLanguage();

  const catalogContext = useMemo(() => {
    const compactProducts = products.slice(0, 40).map((p) => ({
      id: p.id,
      title: p.title,
      brand: p.brand || "",
      category: p.category || "",
      price: p.price,
      sizes: Array.isArray(p.sizes) ? p.sizes : [],
      stockQuantity: p.stockQuantity ?? null,
      soldOut: Boolean(p.soldOut || (p.stockQuantity !== undefined && Number(p.stockQuantity) <= 0)),
      description: (p.description || "").slice(0, 140),
    }));

    return {
      businessName: business?.name || "Luna Store",
      category: business?.category || "",
      currency: business?.currency || "ETB",
      openingHours: business?.openingHours || "",
      address: business?.address || "",
      phone: business?.phone || "",
      products: compactProducts,
    };
  }, [business, products]);

  if (!business) return null;

  const findMentionedProducts = (replyText = "") => {
    const lower = replyText.toLowerCase();
    return products
      .filter((p) => p.title && p.title.length >= 3 && lower.includes(p.title.toLowerCase()))
      .slice(0, 3);
  };

  return (
    <FloatingAiWidget
      buttonLabel={t("aiAskAssistantBtn", "Ask AI Assistant")}
      title={`${business.name} · AI`}
      subtitle={
        isOwner
          ? t("aiOwnerPreviewSub", "Previewing your live store assistant")
          : t("aiAssistantSub", "Instant answers from live stock")
      }
      welcomeTitle={t("aiWelcomeTitle", "Hi! Ask me anything about this store.")}
      welcomeDesc={t(
        "aiWelcomeDesc",
        "Ask about available items, prices, sizes/options, or stock — in English, አማርኛ, ትግርኛ, or Afaan Oromoo."
      )}
      quickPrompts={[
        t("aiQuickInStock", "What items are in stock right now?"),
        t("aiQuickNewArrivals", "What are your newest arrivals?"),
        t("aiQuickHowReserve", "How can I reserve or order an item?"),
      ]}
      placeholder={t("aiInputPlaceholder", "Ask about stock, prices, sizes…")}
      accentColor={business.accentColor || "#18392f"}
      context={catalogContext}
      resetKey={slug}
      quickLinks={[
        {
          label: t("reservations", "My Reservations"),
          to: `/store/${slug}/reservations`,
          keywords: ["reserve", "reservation", "hold", "booking", "order", "track"],
        },
        {
          label: t("wishlist", "Saved Wishlist"),
          to: `/store/${slug}/wishlist`,
          keywords: ["wishlist", "saved", "favorite", "save"],
        },
        {
          label: t("talkToStoreTeam", "Message Store Owner"),
          to: `/store/${slug}/chat`,
          keywords: ["chat", "message", "contact", "owner", "delivery", "pickup", "custom"],
        },
        ...(cameFromLuna
          ? [
              {
                label: t("registerBusiness", "Launch Your Own Store"),
                to: "/register-business",
                keywords: ["register", "create store", "my own business", "launch", "luna platform"],
              },
            ]
          : []),
      ]}
      footerAction={(close) =>
        !isOwner ? (
          <Link
            to={`/store/${slug}/chat`}
            onClick={close}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              color: "#18392f",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <MessageSquare size={12} />
            <span>{t("talkToStoreTeam", "Talk to Store Owner")}</span>
          </Link>
        ) : null
      }
      renderSuggestions={(replyText, close) => {
        const mentioned = findMentionedProducts(replyText);
        if (mentioned.length === 0) return null;
        return (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {mentioned.map((item) => (
              <Link
                key={item.id}
                to={`/store/${slug}/product/${item.id}`}
                onClick={close}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 9px",
                  borderRadius: "8px",
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  color: "#18392f",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <span>
                  {item.title} · {money(item.price, business.currency)}
                </span>
                <ArrowUpRight size={12} />
              </Link>
            ))}
          </div>
        );
      }}
    />
  );
}
