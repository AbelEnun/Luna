import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Clock, MapPin, MessageSquare, Phone, Search, ShieldCheck } from "lucide-react";
import ProductCard from "../../components/ProductCard";
import { useTenant } from "../../context/TenantContext";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useTenantWishlist } from "../../hooks/useTenantWishlist";
import { useLanguage } from "../../context/LanguageContext";
import { isSoldOut } from "../../utils/stock";

const PAGE_SIZE = 24;

export default function StoreHome() {
  const { business, slug, isOwner } = useTenant();
  const { items, loading, error } = useTenantProducts({ publishedOnly: true });
  const { ids, toggle } = useTenantWishlist();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sortBy, setSortBy] = useState("featured");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const base = `/store/${slug}`;
  const cat = searchParams.get("category") || "All";
  const q = searchParams.get("search") || "";
  const filtering = cat !== "All" || Boolean(q) || inStockOnly;

  useEffect(() => setLimit(PAGE_SIZE), [cat, q, sortBy, inStockOnly]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const categories = useMemo(() => {
    const byName = new Map();
    for (const p of items) {
      const name = p.category?.trim();
      if (!name) continue;
      const entry = byName.get(name) || { name, count: 0, image: "" };
      entry.count += 1;
      entry.image ||= p.images?.[0] || "";
      byName.set(name, entry);
    }
    return [...byName.values()].sort((a, b) => b.count - a.count);
  }, [items]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = items.filter(
      (p) =>
        (cat === "All" || p.category?.trim() === cat) &&
        (!inStockOnly || !isSoldOut(p)) &&
        (!needle || `${p.title} ${p.brand || ""} ${p.category || ""} ${p.description || ""}`.toLowerCase().includes(needle))
    );
    const price = (p) => Number(p.price || 0);
    if (sortBy === "price_asc") return list.sort((a, b) => price(a) - price(b));
    if (sortBy === "price_desc") return list.sort((a, b) => price(b) - price(a));
    // Sold-out items stay visible, after everything that can be reserved.
    return list.sort((a, b) => isSoldOut(a) - isSoldOut(b));
  }, [items, cat, q, inStockOnly, sortBy]);

  // Only worth its own row when the catalogue is too long to take in at a glance.
  const fresh = useMemo(() => (items.length > 12 ? items.filter((p) => p.isNew && !isSoldOut(p)).slice(0, 8) : []), [items]);

  const like = async (id) => {
    if (!(await toggle(id))) navigate("/login", { state: { from: base } });
  };
  const reset = () => {
    setInStockOnly(false);
    setSortBy("featured");
    setSearchParams({}, { replace: true });
  };
  const card = (p) => (
    <ProductCard key={p.id} p={p} liked={ids.has(p.id)} onLike={like} onQuickReserve={(x) => navigate(`${base}/product/${x.id}/reserve`)} basePath={base} />
  );

  const hero = business?.heroImageUrl;

  return (
    <main className="sf">
      <section
        className="sf-hero"
        style={hero ? { backgroundImage: `linear-gradient(90deg, rgba(10,20,16,.78), rgba(10,20,16,.42)), url("${hero}")` } : undefined}
      >
        <div className="sf-hero-inner">
          <h1>{business?.heroTitle || business?.name}</h1>
          {business?.tagline && <p>{business.tagline}</p>}
          <div className="sf-hero-actions">
            <a className="sf-btn" href="#catalog">{t("shopCatalogBtn", "Shop Catalog")}</a>
            {!isOwner && (
              <Link className="sf-btn quiet" to={`${base}/chat`}><MessageSquare size={17} /> {t("chat", "Store Chat")}</Link>
            )}
          </div>
        </div>
      </section>

      <div className="sf-wrap">
        <div className="sf-facts">
          <span><ShieldCheck size={16} /> {t("reserveNoPayment", "Reserve now, pay the shop directly")}</span>
          {business?.address && <span><MapPin size={16} /> {business.address}</span>}
          {business?.openingHours && <span><Clock size={16} /> {business.openingHours}</span>}
        </div>

        {!filtering && fresh.length > 2 && (
          <section aria-labelledby="sf-new">
            <h2 id="sf-new" className="sf-h2">{t("newArrivals", "New Arrivals")}</h2>
            <div className="sf-row">{fresh.map(card)}</div>
          </section>
        )}

        <section id="catalog" style={{ scrollMarginTop: "76px" }} aria-labelledby="sf-all">
          <h2 id="sf-all" className="sf-h2">{t("theCollection", "All Products & Services")}</h2>

          {categories.length > 1 && (
            <div className="sf-cats" role="group" aria-label={t("curatedDepartments", "Shop Categories")}>
              <button type="button" aria-pressed={cat === "All"} onClick={() => setParam("category", "")}>{t("all", "All")}</button>
              {categories.map((c) => (
                <button key={c.name} type="button" aria-pressed={cat === c.name} onClick={() => setParam("category", c.name)}>
                  {c.image && <img src={c.image} alt="" loading="lazy" />}
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <div className="sf-tools">
              <div className="sf-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setParam("search", e.target.value)}
                  placeholder={t("searchCatalogPlaceholder", "Search catalog…")}
                  aria-label={t("searchCatalogPlaceholder", "Search catalog…")}
                />
              </div>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label={t("sortFeatured", "Sort: Featured")}>
                <option value="featured">{t("sortFeatured", "Sort: Featured")}</option>
                <option value="price_asc">{t("sortPriceLow", "Price: Low to High")}</option>
                <option value="price_desc">{t("sortPriceHigh", "Price: High to Low")}</option>
              </select>
              <label className="sf-check">
                <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
                {t("inStockOnlyFilter", "In Stock Only")}
              </label>
              <span className="sf-count" role="status">{shown.length} {shown.length === 1 ? t("piece", "item") : t("pieces", "items")}</span>
            </div>
          )}

          {error && <div className="sf-error" role="alert">{error}</div>}

          {!loading && !error && items.length === 0 && (
            <div className="sf-empty">
              <strong>{t("catalogCuratedMsg", "Store catalog coming soon")}</strong>
              {t("checkBackShortly", "Check back shortly for newly added items.")}
            </div>
          )}
          {!loading && items.length > 0 && shown.length === 0 && (
            <div className="sf-empty">
              <strong>{t("noMatchingPieces", "No matching items found")}</strong>
              {[q && `“${q}”`, cat !== "All" && cat, inStockOnly && t("inStockOnlyFilter", "In Stock Only")].filter(Boolean).join(" · ")}
              <div><button type="button" className="sf-btn" onClick={reset}>{t("resetAllFilters", "Reset All Filters")}</button></div>
            </div>
          )}

          <div className="store-catalog-grid" aria-busy={loading}>
            {loading
              ? [0, 1, 2, 3].map((n) => <div key={n} className="luna-skeleton" style={{ aspectRatio: "4 / 5", borderRadius: "12px" }} />)
              : shown.slice(0, limit).map(card)}
          </div>
          {shown.length > limit && (
            <div className="sf-more">
              <button type="button" className="sf-btn" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                {t("showMore", "Show more")} ({shown.length - limit})
              </button>
            </div>
          )}
        </section>

        <section className="sf-about" aria-labelledby="sf-about">
          <div>
            <h2 id="sf-about" className="sf-h2">{t("aboutShop", "About")} {business?.name}</h2>
            <p>{business?.aboutText || business?.tagline}</p>
          </div>
          <ul>
            {business?.address && <li><MapPin size={17} /> {business.address}</li>}
            {business?.openingHours && <li><Clock size={17} /> {business.openingHours}</li>}
            {business?.phone && <li><Phone size={17} /> <a href={`tel:${business.phone.replace(/[^+\d]/g, "")}`}>{business.phone}</a></li>}
          </ul>
        </section>
      </div>
    </main>
  );
}
