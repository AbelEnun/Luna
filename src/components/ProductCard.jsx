import { Link } from "react-router-dom";
import { Heart, ImageOff } from "lucide-react";
import { money } from "../config";
import { useTenant } from "../context/TenantContext";
import { useLanguage } from "../context/LanguageContext";
import { isLowStock, isSoldOut, stockOf } from "../utils/stock";

export default function ProductCard({ p, liked, onLike, onQuickReserve, basePath = "" }) {
  const { business, isOwner } = useTenant();
  const { t } = useLanguage();
  const link = `${basePath}/product/${p.id}`;
  const out = isSoldOut(p);
  const badge = out
    ? t("soldOutBadge", "Sold out")
    : isLowStock(p)
    ? t("onlyLeftInStock", "Only {count} left").replace("{count}", String(stockOf(p)))
    : p.isNew
    ? t("newBadge", "New")
    : "";

  return (
    <article className={`sf-card ${out ? "out" : ""}`}>
      <Link to={link} className="sf-card-media" tabIndex={-1} aria-hidden="true">
        {p.images?.[0] ? <img src={p.images[0]} alt="" loading="lazy" decoding="async" /> : <span className="sf-noimg"><ImageOff size={28} /></span>}
        {badge && <span className="sf-badge">{badge}</span>}
      </Link>
      {!isOwner && onLike && (
        <button
          type="button"
          className="sf-heart"
          aria-pressed={Boolean(liked)}
          aria-label={`${t("save", "Save")}: ${p.title}`}
          onClick={() => onLike(p.id)}
        >
          <span><Heart size={17} fill={liked ? "currentColor" : "none"} /></span>
        </button>
      )}
      <div className="sf-card-body">
        <Link to={link} className="sf-card-title">{p.title}</Link>
        <span className="sf-card-meta">{[p.brand || p.category, p.sizes?.slice(0, 5).join(" ")].filter(Boolean).join(" · ")}</span>
        <span className="sf-card-price">{money(p.price, business?.currency)}</span>
        {!isOwner && onQuickReserve && !out && (
          <button type="button" className="sf-btn wide" onClick={() => onQuickReserve(p)}>
            {t("quickReserveBtn", "Reserve")}
          </button>
        )}
      </div>
    </article>
  );
}
