import { useEffect, useState, useRef, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  MessageSquare,
  ShieldCheck,
  Clock,
  ArrowRight,
  Store,
  X,
  MapPin,
  Phone,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import ProductCard from "../../components/ProductCard";
import { useAuth } from "../../context/AuthContext";
import { useTenant } from "../../context/TenantContext";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useTenantWishlist } from "../../hooks/useTenantWishlist";
import { useTenantReservations } from "../../hooks/useTenantReservations";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { useScrollReveal } from "../../hooks/useScrollReveal";
import { CATEGORIES, money } from "../../config";

const FALLBACK_HERO =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1800&q=85";

export default function StoreHome() {
  const { user } = useAuth();
  const { business, slug, isOwner } = useTenant();
  const { items, loading, error } = useTenantProducts({ publishedOnly: true });
  const { ids, toggle } = useTenantWishlist();
  const { create } = useTenantReservations({ admin: false });
  const { show } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const arrivalsRef = useRef(null);

  const accent = business?.accentColor || "#18392f";

  const [cat, setCat] = useState(searchParams.get("category") || "All");
  const [gender, setGender] = useState(searchParams.get("gender") || "All");
  const [q, setQ] = useState(searchParams.get("search") || "");
  const [sortBy, setSortBy] = useState("featured");
  const [inStockOnly, setInStockOnly] = useState(false);

  // Quick Reserve Modal State
  const [reserveTarget, setReserveTarget] = useState(null);
  const [reserveSize, setReserveSize] = useState("");
  const [reserveQty, setReserveQty] = useState(1);
  const [reservePhone, setReservePhone] = useState("");
  const [reserveNote, setReserveNote] = useState("");
  const [reserveBusy, setReserveBusy] = useState(false);
  const [reserveError, setReserveError] = useState("");
  const [reserveSuccess, setReserveSuccess] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [slug]);

  useEffect(() => {
    setCat(searchParams.get("category") || "All");
    setGender(searchParams.get("gender") || "All");
    setQ(searchParams.get("search") || "");
  }, [searchParams]);

  function updateFilter(nextCategory) {
    const next = new URLSearchParams(searchParams);
    if (nextCategory === "All") next.delete("category");
    else next.set("category", nextCategory);
    setSearchParams(next);
  }

  function updateGender(nextGender) {
    const next = new URLSearchParams(searchParams);
    if (nextGender === "All") next.delete("gender");
    else next.set("gender", nextGender);
    setSearchParams(next);
  }

  function updateSearchValue(val) {
    const next = new URLSearchParams(searchParams);
    if (val) next.set("search", val);
    else next.delete("search");
    setQ(val);
    setSearchParams(next);
  }

  function clearSearch() {
    updateSearchValue("");
  }

  async function handleLike(id) {
    const ok = await toggle(id);
    if (!ok) navigate("/login", { state: { from: `/store/${slug}` } });
  }

  function openQuickReserve(product) {
    if (!user) {
      navigate("/login", { state: { from: `/store/${slug}/product/${product.id}` } });
      return;
    }
    setReserveTarget(product);
    setReserveSize(product.sizes?.[0] || "");
    setReserveQty(1);
    setReservePhone("");
    setReserveNote("");
    setReserveError("");
    setReserveSuccess(false);
  }

  async function submitQuickReserve(e) {
    e.preventDefault();
    if (!reserveTarget || reserveBusy) return;
    setReserveBusy(true);
    setReserveError("");
    try {
      await create(reserveTarget, reserveNote, reserveSize, {
        quantity: reserveQty,
        phone: reservePhone,
      });
      setReserveSuccess(true);
      show(t("reservationSubmittedShort", "Reservation request submitted!"));
    } catch (err) {
      setReserveError(err?.message || "Could not submit reservation.");
    } finally {
      setReserveBusy(false);
    }
  }

  const list = items || [];

  const availableCategories = useMemo(() => {
    const cats = new Set();
    list.forEach((p) => {
      if (p.category && typeof p.category === "string" && p.category.trim()) {
        cats.add(p.category.trim());
      }
    });
    return Array.from(cats);
  }, [list]);

  const categoryCounts = useMemo(() => {
    const counts = { All: list.length };
    list.forEach((p) => {
      const c = p.category?.trim();
      if (c) counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }, [list]);

  function handleCategoryClick(category) {
    updateFilter(category);
    setTimeout(() => {
      const catalogEl = document.getElementById("catalog");
      if (catalogEl) catalogEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  const fresh = useMemo(() => list.filter((p) => p.isNew).slice(0, 8), [list]);

  const fashionCatSet = new Set(["Clothing", "Clothing & Fashion", "Shoes", "Bags", "Shoes & Bags", "Accessories", "Jewelry"]);
  const hasFashionItems = list.some((p) => fashionCatSet.has(p.category));
  const genderCategories = {
    women: ["Clothing", "Clothing & Fashion", "Bags", "Shoes & Bags", "Accessories", "Accessories & Gifts"],
    men: ["Clothing", "Clothing & Fashion", "Shoes", "Shoes & Bags", "Accessories", "Accessories & Gifts"],
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = list.filter((p) => {
      const matchesGender =
        !hasFashionItems ||
        gender === "All" ||
        !genderCategories[gender] ||
        genderCategories[gender].includes(p.category);
      const matchesCategory = cat === "All" || p.category === cat;
      const isOutOfStock = Boolean(p.soldOut || (p.stockQuantity !== undefined && Number(p.stockQuantity) <= 0));
      if (inStockOnly && isOutOfStock) return false;
      const matchesQuery =
        !needle ||
        `${p.title} ${p.brand || ""} ${p.category || ""} ${p.description || ""}`.toLowerCase().includes(needle);
      return matchesGender && matchesCategory && matchesQuery;
    });

    if (sortBy === "price_asc") {
      return [...filtered].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }
    if (sortBy === "price_desc") {
      return [...filtered].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    return filtered;
  }, [list, hasFashionItems, gender, cat, inStockOnly, q, sortBy]);

  useScrollReveal(`${loading}-${cat}-${shown.length}`);

  const scrollArrivals = (direction) => {
    if (!arrivalsRef.current) return;
    arrivalsRef.current.scrollBy({ left: direction === "left" ? -320 : 320, behavior: "smooth" });
  };

  const heroImage = business?.heroImageUrl || FALLBACK_HERO;

  return (
    <main className="showroom-home" style={{ background: "#f8fafc" }}>
      {/* ── COMPACT MODERN STORE HERO (Product-First Above the Fold) ── */}
      <section
        className="luxury-hero luna-moon-hero"
        style={{
          position: "relative",
          minHeight: "clamp(320px, 44vh, 440px)",
          display: "flex",
          alignItems: "center",
          backgroundImage: `linear-gradient(120deg, rgba(13,31,25,0.88) 0%, rgba(15,23,42,0.58) 60%, rgba(15,23,42,0.4) 100%), url(${heroImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          color: "#ffffff",
          padding: "44px clamp(20px, 6vw, 80px)",
        }}
      >
        <div className="luna-moon-orb" aria-hidden="true" />
        <div style={{ maxWidth: "1280px", width: "100%", margin: "0 auto", position: "relative", zIndex: 2 }}>
          <div style={{ maxWidth: "740px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "99px",
                  background: "rgba(255, 255, 255, 0.16)",
                  backdropFilter: "blur(10px)",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#ffffff",
                }}
              >
                <Sparkles size={12} color="#fcd34d" />
                {business?.category || t("featuredBusiness", "Official Storefront")}
              </span>

              {!loading && (
                <span
                  style={{
                    padding: "5px 12px",
                    borderRadius: "99px",
                    background: "rgba(252, 211, 77, 0.18)",
                    border: "1px solid rgba(252, 211, 77, 0.35)",
                    color: "#fcd34d",
                    fontSize: "11.5px",
                    fontWeight: 700,
                  }}
                >
                  {list.length} {list.length === 1 ? t("piece", "item") : t("pieces", "items")} · {business?.currency || "ETB"}
                </span>
              )}
            </div>

            <h1
              style={{
                fontFamily: "var(--display)",
                fontSize: "clamp(32px, 5vw, 56px)",
                lineHeight: 1.08,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                margin: "0 0 12px",
                color: "#ffffff",
              }}
            >
              {business?.heroTitle || business?.name || "Welcome to Our Store"}
            </h1>

            <p
              style={{
                fontSize: "clamp(14.5px, 1.8vw, 17px)",
                lineHeight: 1.55,
                color: "rgba(255, 255, 255, 0.88)",
                maxWidth: "560px",
                margin: "0 0 24px",
              }}
            >
              {business?.tagline || "Browse our live catalog, reserve items for pickup, or chat directly with our team."}
            </p>

            {/* In-Hero Instant Search + CTAs */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "#ffffff",
                  borderRadius: "10px",
                  padding: "4px 4px 4px 12px",
                  minWidth: "min(320px, 100%)",
                  flex: "1 1 260px",
                  maxWidth: "400px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                }}
              >
                <Search size={16} color="#64748b" style={{ flexShrink: 0 }} />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => updateSearchValue(e.target.value)}
                  placeholder={t("searchCatalogPlaceholder", "Search products, brands…")}
                  style={{
                    border: "none",
                    outline: "none",
                    padding: "8px 10px",
                    fontSize: "13.5px",
                    flex: 1,
                    minWidth: 0,
                    color: "#0f172a",
                    background: "transparent",
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: accent,
                    color: "#ffffff",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {t("search", "Find")}
                </button>
              </form>

              <a
                href="#catalog"
                className="luna-btn-sheen"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "11px 20px",
                  borderRadius: "10px",
                  background: "#fcd34d",
                  color: "#0d1f19",
                  fontSize: "13.5px",
                  fontWeight: 800,
                  textDecoration: "none",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
                }}
              >
                {t("shopCatalogBtn", "Shop Catalog")} <ArrowRight size={15} />
              </a>

              {isOwner ? (
                <Link
                  to={`/portal/${slug}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "11px 18px",
                    borderRadius: "10px",
                    background: "rgba(255, 255, 255, 0.16)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255, 255, 255, 0.3)",
                    color: "#ffffff",
                    fontSize: "13.5px",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  {t("businessPortal", "Business Portal")} →
                </Link>
              ) : (
                <Link
                  to={`/store/${slug}/chat`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "11px 18px",
                    borderRadius: "10px",
                    background: "rgba(255, 255, 255, 0.14)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255, 255, 255, 0.28)",
                    color: "#ffffff",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <MessageSquare size={14} /> {t("conciergeStyling", "Chat with Us")}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── COMPACT TRUST & INFO STRIP ── */}
      <section
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #e2e8f0",
          padding: "14px clamp(20px, 6vw, 80px)",
        }}
      >
        <div
          style={{
            maxWidth: "1280px",
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: `${accent}14`, color: accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <ShieldCheck size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>{t("privateReservations", "Instant Reserve & Hold")}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{t("holdItemsFitting", "No card payment needed online")}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: `${accent}14`, color: accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <MessageSquare size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>{t("personalConcierge", "Direct Store Chat")}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{t("directChatCurators", "Ask about delivery, pickup & options")}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: `${accent}14`, color: accent, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Clock size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>{t("openingHoursTitle", "Store Hours & Pickup")}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{business?.openingHours || t("authenticDesignerDrops", "Quality service & live stock")}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── MAIN STOREFRONT CONTAINER ── */}
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "36px clamp(20px, 6vw, 80px) 84px" }}>
        {/* ── COMPLETE INTERACTIVE CATALOG (Prominent & Filterable) ── */}
        <section id="catalog" style={{ scrollMarginTop: "80px", marginBottom: "64px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: accent, display: "block", marginBottom: "3px" }}>
                {t("completeShowroom", "Live Store Catalog")}
              </span>
              <h2 style={{ fontFamily: "var(--display)", fontSize: "clamp(26px, 3vw, 34px)", margin: 0, fontWeight: 600, color: "#0f172a" }}>
                {t("theCollection", "Browse Products & Services")}
              </h2>
            </div>
            <span style={{ fontSize: "13.5px", color: "#64748b" }}>
              {t("showing", "Showing")} <strong>{shown.length}</strong> {shown.length === 1 ? t("piece", "item") : t("pieces", "items")}
            </span>
          </div>

          {/* Interactive Filter, Sort & Search Toolbar */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "14px 16px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              marginBottom: "24px",
              boxShadow: "0 4px 16px -6px rgba(15, 23, 42, 0.05)",
            }}
          >
            {/* Row 1: Category Pills */}
            <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }}>
              {["All", ...(availableCategories.length > 0 ? availableCategories : CATEGORIES)].map((c) => {
                const active = cat === c;
                const label = c === "All" ? t("all", "All") : c;
                const count = categoryCounts[c] ?? 0;
                if (c !== "All" && availableCategories.length > 0 && count === 0) return null;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateFilter(c)}
                    style={{
                      padding: "6px 14px",
                      borderRadius: "99px",
                      fontSize: "12.5px",
                      fontWeight: active ? 700 : 500,
                      border: active ? `1px solid ${accent}` : "1px solid #e2e8f0",
                      background: active ? accent : "#f8fafc",
                      color: active ? "#ffffff" : "#475569",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <span>{label}</span>
                    {count > 0 && (
                      <span style={{ opacity: active ? 0.85 : 0.65, fontSize: "11px" }}>({count})</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Row 2: Search, Gender, In-Stock Toggle, Sort */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: "10px",
                borderTop: "1px solid #f1f5f9",
              }}
            >
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", flex: "1 1 240px" }}>
                <div style={{ position: "relative", minWidth: 0, flex: "1 1 200px", maxWidth: "340px" }}>
                  <Search size={14} color="#94a3b8" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => updateSearchValue(e.target.value)}
                    placeholder={t("searchCatalogPlaceholder", "Search catalog…")}
                    style={{
                      padding: "8px 28px 8px 32px",
                      borderRadius: "9px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      fontSize: "13px",
                      width: "100%",
                      boxSizing: "border-box",
                    }}
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={clearSearch}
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

                {hasFashionItems && (
                  <div style={{ display: "flex", background: "#f1f5f9", borderRadius: "8px", padding: "3px" }}>
                    {["All", "women", "men"].map((g) => {
                      const active = gender === g;
                      const gLabel = g === "All" ? t("all", "All") : g === "women" ? t("women", "Women") : t("men", "Men");
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => updateGender(g)}
                          style={{
                            padding: "5px 11px",
                            borderRadius: "6px",
                            fontSize: "12px",
                            fontWeight: active ? 700 : 500,
                            border: "none",
                            background: active ? "#ffffff" : "transparent",
                            color: active ? "#0f172a" : "#64748b",
                            cursor: "pointer",
                          }}
                        >
                          {gLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 12px",
                    borderRadius: "9px",
                    border: "1px solid",
                    borderColor: inStockOnly ? accent : "#e2e8f0",
                    background: inStockOnly ? `${accent}10` : "#f8fafc",
                    color: inStockOnly ? accent : "#475569",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    style={{ accentColor: accent }}
                  />
                  <span>{t("inStockOnlyFilter", "In Stock Only")}</span>
                </label>

                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <SlidersHorizontal size={14} color="#64748b" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort products"
                    style={{
                      padding: "7px 10px",
                      borderRadius: "9px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: "#0f172a",
                      cursor: "pointer",
                    }}
                  >
                    <option value="featured">{t("sortFeatured", "Sort: Featured")}</option>
                    <option value="price_asc">{t("sortPriceLow", "Price: Low to High")}</option>
                    <option value="price_desc">{t("sortPriceHigh", "Price: High to Low")}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Catalog Loading / Error / Empty / Grid */}
          {loading && (
            <div className="store-catalog-grid" aria-label="Loading catalog">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} style={{ background: "#ffffff", borderRadius: "16px", overflow: "hidden", border: "1px solid #e2e8f0" }}>
                  <div className="luna-skeleton" style={{ aspectRatio: "4 / 5", borderRadius: 0 }} />
                  <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div className="luna-skeleton" style={{ height: "14px", width: "75%" }} />
                    <div className="luna-skeleton" style={{ height: "12px", width: "45%" }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div style={{ padding: "16px", borderRadius: "10px", background: "#fef2f2", color: "#dc2626", marginBottom: "24px" }}>
              {error}
            </div>
          )}

          {!loading && list.length === 0 && (
            <div style={{ textAlign: "center", padding: "70px 20px", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
              <Store size={40} color="#94a3b8" style={{ marginBottom: "12px" }} />
              <h3 style={{ margin: "0 0 6px", fontSize: "18px" }}>{t("catalogCuratedMsg", "Store catalog coming soon")}</h3>
              <p style={{ color: "#64748b", margin: 0, fontSize: "14px" }}>{t("checkBackShortly", "Check back shortly for newly added items.")}</p>
            </div>
          )}

          {!loading && list.length > 0 && shown.length === 0 && (
            <div style={{ textAlign: "center", padding: "70px 20px", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
              <Search size={36} color="#94a3b8" style={{ marginBottom: "12px" }} />
              <h3 style={{ margin: "0 0 6px", fontSize: "18px" }}>{t("noMatchingPieces", "No matching items found")}</h3>
              <p style={{ color: "#64748b", margin: "0 0 16px", fontSize: "14px" }}>{t("tryAdjustingFilters", "Try adjusting your filters or search keyword.")}</p>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setCat("All");
                  setGender("All");
                  setInStockOnly(false);
                  setSortBy("featured");
                  clearSearch();
                }}
                style={{ padding: "8px 18px", borderRadius: "8px", fontSize: "13px" }}
              >
                {t("resetAllFilters", "Reset All Filters")}
              </button>
            </div>
          )}

          <div className="store-catalog-grid">
            {shown.map((p) => (
              <ProductCard
                key={p.id}
                p={p}
                liked={ids.has(p.id)}
                onLike={handleLike}
                onQuickReserve={openQuickReserve}
                basePath={`/store/${slug}`}
              />
            ))}
          </div>
        </section>

        {/* ── NEW ARRIVALS SPOTLIGHT CAROUSEL ── */}
        {fresh.length > 0 && (
          <section style={{ marginBottom: "56px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "18px" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: accent, display: "block", marginBottom: "3px" }}>
                  {t("freshFromShowroom", "Featured & New")}
                </span>
                <h2 style={{ fontFamily: "var(--display)", fontSize: "28px", margin: 0, fontWeight: 600 }}>
                  {t("newArrivals", "New Arrivals")}
                </h2>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => scrollArrivals("left")}
                  aria-label="Previous products"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollArrivals("right")}
                  aria-label="Next products"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>

            <div
              ref={arrivalsRef}
              style={{
                display: "grid",
                gridAutoFlow: "column",
                gridAutoColumns: "clamp(220px, 24%, 275px)",
                gap: "18px",
                overflowX: "auto",
                scrollSnapType: "x mandatory",
                paddingBottom: "10px",
                scrollbarWidth: "none",
              }}
            >
              {fresh.map((p) => (
                <div key={p.id} style={{ scrollSnapAlign: "start" }}>
                  <ProductCard
                    p={p}
                    liked={ids.has(p.id)}
                    onLike={handleLike}
                    onQuickReserve={openQuickReserve}
                    basePath={`/store/${slug}`}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── SHOP BY CATEGORY VISUAL CARDS ── */}
        {availableCategories.length > 1 && (
          <section style={{ marginBottom: "56px" }}>
            <div style={{ marginBottom: "18px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: accent, display: "block", marginBottom: "3px" }}>
                {t("exploreByCategory", "Explore By Category")}
              </span>
              <h2 style={{ fontFamily: "var(--display)", fontSize: "28px", margin: 0, fontWeight: 600 }}>
                {t("curatedDepartments", "Shop Categories")}
              </h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "14px" }}>
              {availableCategories.map((category) => {
                const categoryProducts = list.filter((p) => p.category === category);
                const count = categoryProducts.length;
                const img = categoryProducts.find((p) => p.images?.length > 0)?.images?.[0] || FALLBACK_HERO;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategoryClick(category)}
                    style={{
                      position: "relative",
                      borderRadius: "14px",
                      overflow: "hidden",
                      height: "150px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "flex-end",
                      alignItems: "flex-start",
                      padding: "14px",
                      textAlign: "left",
                      border: "none",
                      cursor: "pointer",
                      boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
                    }}
                  >
                    <img
                      src={img}
                      alt={category}
                      loading="lazy"
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "linear-gradient(180deg, rgba(0,0,0,0.08) 15%, rgba(15,23,42,0.84) 100%)",
                      }}
                    />
                    <div style={{ position: "relative", zIndex: 2 }}>
                      <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#fcd34d", textTransform: "uppercase" }}>
                        {count} {count === 1 ? t("piece", "item") : t("pieces", "items")}
                      </span>
                      <h3 style={{ margin: "2px 0 0", fontSize: "17px", color: "#ffffff", fontWeight: 700 }}>
                        {category}
                      </h3>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── STORE STORY & CONTACT CARD ── */}
        <section
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "18px",
            padding: "clamp(20px, 4vw, 32px)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
            gap: "28px",
            alignItems: "center",
          }}
        >
          <div>
            <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: accent, display: "block", marginBottom: "6px" }}>
              {t("theAtelierStory", "About This Store")}
            </span>
            <h2 style={{ fontFamily: "var(--display)", fontSize: "28px", margin: "0 0 10px", fontWeight: 600, color: "#0f172a" }}>
              {business?.name || "Our Business"}
            </h2>
            <p style={{ fontSize: "14.5px", lineHeight: 1.7, color: "#475569", margin: 0 }}>
              {business?.aboutText || business?.tagline || "Browse our catalog, reserve your favorite items, and reach our team anytime."}
            </p>
          </div>

          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {business?.address && (
              <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13.5px", color: "#334155" }}>
                <MapPin size={16} color={accent} />
                <span>{business.address}</span>
              </div>
            )}
            {business?.openingHours && (
              <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13.5px", color: "#334155" }}>
                <Clock size={16} color={accent} />
                <span>{business.openingHours}</span>
              </div>
            )}
            {business?.phone && (
              <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13.5px", color: "#334155" }}>
                <Phone size={16} color={accent} />
                <span>{business.phone}</span>
              </div>
            )}
            {!isOwner && (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "4px" }}>
                <Link
                  to={`/store/${slug}/chat`}
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    borderRadius: "9px",
                    background: accent,
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <MessageSquare size={14} /> {t("openConciergeChat", "Message Store")}
                </Link>
                <Link
                  to={`/store/${slug}/reservations`}
                  className="btn ghost"
                  style={{
                    padding: "10px 14px",
                    borderRadius: "9px",
                    fontSize: "13px",
                    fontWeight: 600,
                    background: "#ffffff",
                  }}
                >
                  {t("reservations", "My Reservations")}
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── QUICK RESERVE MODAL ── */}
      {reserveTarget && (
        <div
          onClick={() => setReserveTarget(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 120,
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="luna-modal-pop"
            style={{
              background: "#ffffff",
              borderRadius: "18px",
              padding: "24px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.28)",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", marginBottom: "16px" }}>
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                {reserveTarget.images?.[0] && (
                  <img
                    src={reserveTarget.images[0]}
                    alt={reserveTarget.title}
                    style={{ width: "54px", height: "64px", objectFit: "cover", borderRadius: "10px", border: "1px solid #e2e8f0" }}
                  />
                )}
                <div>
                  <h3 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>{reserveTarget.title}</h3>
                  <strong style={{ fontSize: "15px", color: accent }}>
                    {money(reserveTarget.price, business?.currency)}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReserveTarget(null)}
                style={{ background: "#f1f5f9", border: "none", borderRadius: "8px", width: "30px", height: "30px", display: "grid", placeItems: "center", cursor: "pointer" }}
              >
                <X size={15} />
              </button>
            </div>

            {reserveSuccess ? (
              <div style={{ padding: "16px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", fontSize: "13.5px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, marginBottom: "6px" }}>
                  <CheckCircle2 size={18} />
                  <span>{t("reservationSubmittedShort", "Reservation request submitted!")}</span>
                </div>
                <Link to={`/store/${slug}/reservations`} style={{ color: "#166534", fontWeight: 700, textDecoration: "underline" }}>
                  {t("viewMyReservations", "Track status in My Reservations")} →
                </Link>
              </div>
            ) : (
              <form onSubmit={submitQuickReserve} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {reserveTarget.sizes?.length > 0 && (
                  <div>
                    <span style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>
                      {t("selectSize", "Select Option / Variant:")}
                    </span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                      {reserveTarget.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setReserveSize(s)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: reserveSize === s ? `2px solid ${accent}` : "1px solid #cbd5e1",
                            background: reserveSize === s ? accent : "#ffffff",
                            color: reserveSize === s ? "#ffffff" : "#0f172a",
                            fontWeight: 600,
                            fontSize: "13px",
                            cursor: "pointer",
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: "10px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
                    <span>{t("quantityLabel", "Qty")}</span>
                    <input
                      type="number"
                      min="1"
                      max={reserveTarget.stockQuantity ? Math.max(1, Number(reserveTarget.stockQuantity)) : 99}
                      value={reserveQty}
                      onChange={(e) => setReserveQty(Math.max(1, Number(e.target.value) || 1))}
                      style={{ padding: "8px 10px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "13px", width: "100%", boxSizing: "border-box" }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
                    <span>{t("phoneLabel", "Phone Number (recommended)")}</span>
                    <input
                      type="tel"
                      value={reservePhone}
                      onChange={(e) => setReservePhone(e.target.value)}
                      placeholder="e.g. +251 9..."
                      style={{ padding: "8px 12px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "13px", width: "100%", boxSizing: "border-box" }}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
                  <span>{t("preferredFittingDate", "Pickup time, delivery address, or notes")}</span>
                  <textarea
                    rows={2}
                    value={reserveNote}
                    onChange={(e) => setReserveNote(e.target.value)}
                    placeholder={t("fittingPlaceholder", "e.g. Pickup today afternoon or check delivery options…")}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "9px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13px",
                      width: "100%",
                      boxSizing: "border-box",
                    }}
                  />
                </label>

                {reserveError && (
                  <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "12.5px", fontWeight: 600 }}>
                    {reserveError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={reserveBusy}
                  style={{
                    padding: "11px 16px",
                    borderRadius: "10px",
                    border: "none",
                    background: accent,
                    color: "#ffffff",
                    fontSize: "14px",
                    fontWeight: 700,
                    cursor: reserveBusy ? "wait" : "pointer",
                  }}
                >
                  {reserveBusy ? t("submittingRequest", "Submitting Request…") : t("submitHoldRequest", "Submit Hold Request")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
