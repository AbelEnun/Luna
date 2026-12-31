import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Heart, ImageOff, MapPin, MessageSquare, ShieldCheck, Truck } from "lucide-react";
import ProductCard from "../../components/ProductCard";
import ProductMissing from "../../components/ProductMissing";
import SizePicker from "../../components/SizePicker";
import { useAuth } from "../../context/AuthContext";
import { useTenant } from "../../context/TenantContext";
import { useStoreProduct } from "../../hooks/useStoreProduct";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useTenantWishlist } from "../../hooks/useTenantWishlist";
import { useLanguage } from "../../context/LanguageContext";
import { isLowStock, isSoldOut, stockOf } from "../../utils/stock";
import { money } from "../../config";

export default function StoreProductPage() {
  const { id } = useParams();
  const { business, slug, isOwner } = useTenant();
  const { user } = useAuth();
  const { ids, toggle } = useTenantWishlist();
  const { items } = useTenantProducts({ publishedOnly: true });
  const { t } = useLanguage();
  const navigate = useNavigate();
  const p = useStoreProduct(id);
  const [photo, setPhoto] = useState(0);
  const [size, setSize] = useState("");
  const [sizeMissing, setSizeMissing] = useState(false);
  const galleryRef = useRef(null);
  const sizesRef = useRef(null);

  useEffect(() => {
    setPhoto(0);
    setSize("");
    setSizeMissing(false);
    if (galleryRef.current) galleryRef.current.scrollLeft = 0;
  }, [id]);

  if (p === undefined) return <main className="sf"><div className="sf-wrap"><p className="muted">{t("loadingProductDetails", "Loading product details…")}</p></div></main>;
  if (p === null) return <ProductMissing />;

  const base = `/store/${slug}`;
  const here = `${base}/product/${p.id}`;
  const out = isSoldOut(p);
  const images = p.images || [];
  const liked = ids.has(p.id);
  const similar = items.filter((x) => x.id !== p.id && x.category && x.category === p.category && !isSoldOut(x)).slice(0, 4);

  const showPhoto = (i) => galleryRef.current?.scrollTo({ left: i * galleryRef.current.clientWidth, behavior: "smooth" });

  const reserve = () => {
    if (p.sizes?.length && !size) {
      setSizeMissing(true);
      sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      sizesRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return;
    }
    navigate(`${here}/reserve${size ? `?size=${encodeURIComponent(size)}` : ""}`);
  };
  const ask = () => {
    const chat = `${base}/chat?product=${p.id}`;
    if (user) navigate(chat);
    else navigate("/login", { state: { from: chat } });
  };
  const like = async (productId) => {
    if (!(await toggle(productId))) navigate("/login", { state: { from: here } });
  };

  return (
    <main className="sf">
      <div className="sf-wrap">
        <nav className="sf-crumbs" aria-label={t("breadcrumb", "Breadcrumb")}>
          <Link to={base}>{business?.name}</Link>
          {p.category && (<><span>/</span><Link to={`${base}?category=${encodeURIComponent(p.category)}`}>{p.category}</Link></>)}
        </nav>

        <div className="sf-product">
          <div>
            <div
              className="sf-gallery"
              ref={galleryRef}
              tabIndex={images.length > 1 ? 0 : undefined}
              onScroll={(e) => setPhoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {images.length
                ? images.map((src, i) => <img key={i} src={src} alt={i === 0 ? p.title : `${p.title} (${i + 1})`} loading={i === 0 ? "eager" : "lazy"} />)
                : <span className="sf-noimg"><ImageOff size={40} /></span>}
            </div>
            {images.length > 1 && (
              <div className="sf-thumbs">
                {images.map((src, i) => (
                  <button key={i} type="button" aria-current={i === photo} aria-label={`${t("photo", "Photo")} ${i + 1}`} onClick={() => showPhoto(i)}>
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="sf-info">
            <div>
              {p.brand && <p className="sf-card-meta">{p.brand}</p>}
              <h1>{p.title}</h1>
            </div>
            <div className="sf-price-row">
              <span className="sf-price">{money(p.price, business?.currency)}</span>
              <span className={`sf-stock ${out ? "out" : isLowStock(p) ? "low" : ""}`}>
                {out
                  ? t("outOfStockLabel", "Out of Stock")
                  : isLowStock(p)
                  ? t("onlyLeftInStock", "Only {count} left").replace("{count}", String(stockOf(p)))
                  : t("inStockLabel", "In Stock")}
              </span>
            </div>

            {isOwner ? (
              <Link className="sf-btn" to={`/portal/${slug}/products`}>{t("editInPortal", "Edit in your portal")}</Link>
            ) : (
              <>
                {p.sizes?.length > 0 && !out && (
                  <div ref={sizesRef}>
                    <SizePicker sizes={p.sizes} value={size} missing={sizeMissing} onChange={(s) => { setSize(s); setSizeMissing(false); }} />
                  </div>
                )}
                <div className="sf-actions">
                  {out ? (
                    <button type="button" className="sf-btn primary" onClick={ask}>{t("askAboutRestock", "Message Store About Restock")}</button>
                  ) : (
                    <button type="button" className="sf-btn primary" onClick={reserve}>{t("quickReserveBtn", "Reserve")}</button>
                  )}
                  <button type="button" className="sf-btn" aria-pressed={liked} onClick={() => like(p.id)}>
                    <Heart size={18} fill={liked ? "#dc2626" : "none"} color={liked ? "#dc2626" : "currentColor"} />
                    {liked ? t("tabSaved", "Saved") : t("save", "Save")}
                  </button>
                </div>
                <ul className="sf-terms">
                  <li><ShieldCheck size={18} /> {t("termsPayment", "No payment now. The shop confirms your request, then you pay them directly.")}</li>
                  {business?.address && <li><MapPin size={18} /> {t("termsPickup", "Collect from")} {business.address}{business.openingHours ? ` · ${business.openingHours}` : ""}</li>}
                  <li><Truck size={18} /> {t("termsDelivery", "Need delivery? Choose it when you reserve. The shop will tell you the cost.")}</li>
                </ul>
                {!out && <button type="button" className="sf-btn" onClick={ask}><MessageSquare size={17} /> {t("chatAboutPiece", "Ask About This Item")}</button>}
              </>
            )}

            {p.description && <p className="sf-desc">{p.description}</p>}
          </div>
        </div>

        {similar.length > 0 && (
          <section className="sf-similar" aria-labelledby="sf-similar">
            <h2 id="sf-similar" className="sf-h2">{t("moreLikeThis", "More like this")}</h2>
            <div className="store-catalog-grid">
              {similar.map((x) => <ProductCard key={x.id} p={x} liked={ids.has(x.id)} onLike={like} basePath={base} />)}
            </div>
          </section>
        )}
      </div>

      {!isOwner && !out && (
        <div className="sf-sticky">
          <strong>{money(p.price, business?.currency)}</strong>
          <button type="button" className="sf-btn primary" onClick={reserve}>{t("quickReserveBtn", "Reserve")}{size ? ` · ${size}` : ""}</button>
        </div>
      )}
    </main>
  );
}
