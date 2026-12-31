import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Eye, CalendarCheck, Package } from "lucide-react";
import { money } from "../config";
import { useTenant } from "../context/TenantContext";
import { useLanguage } from "../context/LanguageContext";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80";

export default function ProductCard({ p, liked, onLike, onQuickReserve, basePath = "" }) {
  const { business, isOwner } = useTenant();
  const { t } = useLanguage();
  const [hovered, setHovered] = useState(false);
  const [popping, setPopping] = useState(false);

  const accent = business?.accentColor || "#18392f";
  const primaryImage = p.images?.[0] || FALLBACK_IMG;
  const secondaryImage = p.images?.[1] || primaryImage;
  const productLink = basePath ? `${basePath}/product/${p.id}` : `/product/${p.id}`;

  const stockQty = p.stockQuantity !== undefined ? Number(p.stockQuantity) : null;
  const isOutOfStock = Boolean(p.soldOut || (stockQty !== null && stockQty <= 0));
  const isLowStock = !isOutOfStock && stockQty !== null && stockQty <= 3;

  return (
    <article
      className="card luxury-card"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        borderRadius: "16px",
        overflow: "hidden",
        border: "1px solid #e2e8f0",
        boxShadow: hovered
          ? "0 18px 38px -12px rgba(15, 23, 42, 0.14)"
          : "0 4px 12px -4px rgba(15, 23, 42, 0.04)",
        transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
        transform: hovered ? "translateY(-4px)" : "none",
        position: "relative",
      }}
    >
      {/* Media container */}
      <div
        className="card-media"
        style={{
          position: "relative",
          aspectRatio: "4 / 5",
          overflow: "hidden",
          background: "#f1f5f9",
        }}
      >
        <Link to={productLink} tabIndex={-1} aria-hidden="true" style={{ display: "block", width: "100%", height: "100%" }}>
          <img
            src={hovered && secondaryImage ? secondaryImage : primaryImage}
            alt={p.title}
            loading="lazy"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transition: "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
              transform: hovered ? "scale(1.05)" : "scale(1)",
              opacity: isOutOfStock ? 0.72 : 1,
            }}
          />
        </Link>

        {/* Floating Heart / Wishlist button */}
        {!isOwner && onLike && (
          <button
            type="button"
            className={popping ? "heart-pop" : ""}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPopping(true);
              setTimeout(() => setPopping(false), 380);
              onLike(p.id);
            }}
            aria-pressed={liked}
            aria-label={liked ? `Remove ${p.title} from wishlist` : `Save ${p.title} to wishlist`}
            style={{
              position: "absolute",
              top: "10px",
              right: "10px",
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.92)",
              backdropFilter: "blur(8px)",
              border: "1px solid rgba(15,23,42,0.08)",
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              transition: "transform 0.15s ease",
              transform: liked ? "scale(1.08)" : "scale(1)",
              zIndex: 3,
            }}
          >
            <Heart
              size={15}
              fill={liked ? "#dc2626" : "none"}
              color={liked ? "#dc2626" : "#1e293b"}
            />
          </button>
        )}

        {/* Status badges */}
        <div style={{ position: "absolute", top: "10px", left: "10px", display: "flex", flexDirection: "column", gap: "5px", zIndex: 2 }}>
          {p.isNew && !isOutOfStock && (
            <span
              style={{
                padding: "3px 8px",
                borderRadius: "6px",
                background: accent,
                color: "#ffffff",
                fontSize: "10.5px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {t("newBadge", "New")}
            </span>
          )}
          {isOutOfStock ? (
            <span
              style={{
                padding: "3px 8px",
                borderRadius: "6px",
                background: "#dc2626",
                color: "#ffffff",
                fontSize: "10.5px",
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              {t("soldOutBadge", "Sold out")}
            </span>
          ) : isLowStock ? (
            <span
              style={{
                padding: "3px 8px",
                borderRadius: "6px",
                background: "rgba(255, 251, 235, 0.96)",
                border: "1px solid #fde68a",
                color: "#b45309",
                fontSize: "10.5px",
                fontWeight: 700,
              }}
            >
              {t("onlyLeftInStock", `Only ${stockQty} left`).replace("{count}", String(stockQty))}
            </span>
          ) : null}
        </div>

        {/* Hover overlay quick action */}
        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "10px",
            right: "10px",
            opacity: hovered ? 1 : 0,
            transform: hovered ? "translateY(0)" : "translateY(6px)",
            transition: "all 0.2s ease",
            zIndex: 3,
          }}
        >
          <Link
            to={productLink}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              width: "100%",
              padding: "9px",
              borderRadius: "9px",
              background: "rgba(255, 255, 255, 0.96)",
              backdropFilter: "blur(8px)",
              color: "#0f172a",
              fontSize: "12.5px",
              fontWeight: 700,
              textDecoration: "none",
              boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
            }}
          >
            <Eye size={14} /> {t("details", "View Details")}
          </Link>
        </div>
      </div>

      {/* Card Body */}
      <div style={{ padding: "14px 16px 16px", display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <span
            style={{
              fontSize: "11px",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#64748b",
              fontWeight: 700,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {p.brand || p.category || "Item"}
          </span>
          {p.brand && p.category && (
            <span style={{ fontSize: "11px", color: "#94a3b8", whiteSpace: "nowrap" }}>{p.category}</span>
          )}
        </div>

        <Link
          to={productLink}
          style={{
            fontFamily: "var(--body)",
            fontSize: "15px",
            fontWeight: 700,
            color: "#0f172a",
            textDecoration: "none",
            lineHeight: 1.35,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {p.title}
        </Link>

        {/* Option / variant preview chips */}
        {Array.isArray(p.sizes) && p.sizes.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "2px" }}>
            {p.sizes.slice(0, 3).map((sz) => (
              <span
                key={sz}
                style={{
                  fontSize: "10.5px",
                  fontWeight: 600,
                  padding: "2px 7px",
                  borderRadius: "6px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  color: "#475569",
                }}
              >
                {sz}
              </span>
            ))}
            {p.sizes.length > 3 && (
              <span style={{ fontSize: "10.5px", color: "#94a3b8", padding: "2px 4px" }}>
                +{p.sizes.length - 3}
              </span>
            )}
          </div>
        )}

        <div style={{ marginTop: "auto", paddingTop: "8px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", borderTop: "1px solid #f1f5f9" }}>
          <span
            style={{
              fontSize: "16.5px",
              fontWeight: 800,
              color: accent,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {money(p.price, business?.currency)}
          </span>

          {!isOwner && onQuickReserve ? (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickReserve(p);
              }}
              style={{
                padding: "6px 11px",
                borderRadius: "8px",
                border: "none",
                background: isOutOfStock ? "#e2e8f0" : accent,
                color: isOutOfStock ? "#64748b" : "#ffffff",
                fontSize: "11.5px",
                fontWeight: 700,
                cursor: isOutOfStock ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              {isOutOfStock ? (
                <span>{t("soldOutBadge", "Sold Out")}</span>
              ) : (
                <>
                  <CalendarCheck size={12} />
                  <span>{t("quickReserveBtn", "Reserve")}</span>
                </>
              )}
            </button>
          ) : (
            <Link
              to={productLink}
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: accent,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <Package size={12} /> {t("view", "View")}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
