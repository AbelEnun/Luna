import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ImageOff, Minus, Plus } from "lucide-react";
import ProductMissing from "../../components/ProductMissing";
import SizePicker from "../../components/SizePicker";
import { useAuth } from "../../context/AuthContext";
import { useTenant } from "../../context/TenantContext";
import { useStoreProduct } from "../../hooks/useStoreProduct";
import { useTenantReservations } from "../../hooks/useTenantReservations";
import { useLanguage } from "../../context/LanguageContext";
import { isSoldOut, stockOf } from "../../utils/stock";
import { money } from "../../config";

export default function StoreReserve() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { business, slug, isOwner } = useTenant();
  const { user, loading: authLoading } = useAuth();
  const { items: past, create } = useTenantReservations({ admin: false });
  const { t } = useLanguage();
  const navigate = useNavigate();
  const p = useStoreProduct(id);

  const [size, setSize] = useState(params.get("size") || "");
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [delivery, setDelivery] = useState(false);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [sizeMissing, setSizeMissing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const phoneTouched = useRef(false);

  // Returning customers do not have to type their number again.
  const lastPhone = past.find((r) => r.customerPhone)?.customerPhone || "";
  useEffect(() => {
    if (lastPhone && !phoneTouched.current) setPhone(lastPhone);
  }, [lastPhone]);

  const here = `/store/${slug}/product/${id}`;
  if (authLoading || p === undefined) return <main className="sf"><div className="sf-reserve"><p className="muted">{t("loadingProductDetails", "Loading product details…")}</p></div></main>;
  if (p === null) return <ProductMissing />;
  if (isOwner) return <Navigate to={here} replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${here}/reserve?${params}` }} />;

  if (done) {
    return (
      <main className="sf">
        <div className="sf-reserve sf-done">
          <CheckCircle2 size={52} />
          <h1>{t("reserveDoneTitle", "Request sent")}</h1>
          <p>{business?.name} {t("reserveDoneDesc", "will confirm your reservation. You can follow it under your orders.")}</p>
          <Link className="sf-btn primary wide" to={`/store/${slug}/reservations`}>{t("seeMyOrder", "See my order")}</Link>
          <Link className="sf-btn wide" to={`/store/${slug}`}>{t("keepShopping", "Keep shopping")}</Link>
        </div>
      </main>
    );
  }

  const left = stockOf(p);
  const max = left === null ? 99 : Math.max(1, left);
  const soldOut = isSoldOut(p);
  const sizes = p.sizes || [];
  const validSize = sizes.includes(size) ? size : "";

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (sizes.length && !validSize) {
      setSizeMissing(true);
      e.currentTarget.querySelector('input[name="size"]')?.focus();
      return;
    }
    if (phone.replace(/\D/g, "").length < 9) {
      setError(t("phoneInvalid", "Please enter a full phone number so the shop can reach you."));
      e.currentTarget.querySelector("#reserve-phone")?.focus();
      return;
    }
    setBusy(true);
    try {
      const sent = await create(p, note, validSize, { quantity, phone, deliveryAddress: delivery ? address : "" });
      if (!sent) throw new Error();
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(
        !err?.message || err.code
          ? t("reserveFailed", "We could not send your request. Check your connection and try again.")
          : err.message
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="sf">
      <div className="sf-reserve">
        <button type="button" className="link sf-back" onClick={() => navigate(here, { replace: true })}><ArrowLeft size={17} /> {t("back", "Back")}</button>
        <h1>{t("quickReserveBtn", "Reserve")}</h1>
        <div className="sf-item">
          {p.images?.[0] ? <img src={p.images[0]} alt="" /> : <span className="sf-noimg"><ImageOff size={22} /></span>}
          <div><strong>{p.title}</strong>{money(p.price, business?.currency)}</div>
        </div>

        {soldOut ? (
          <div className="sf-error">{t("outOfStockRestockHint", "This item has sold out. Message the store directly to ask about restock or similar options.")}</div>
        ) : (
          <form onSubmit={submit} noValidate>
            {sizes.length > 0 && <SizePicker sizes={sizes} value={validSize} missing={sizeMissing} onChange={(s) => { setSize(s); setSizeMissing(false); }} />}

            <div className="sf-field">
              <label htmlFor="reserve-qty">{t("quantity", "Quantity")}</label>
              <div className="sf-stepper">
                <button type="button" aria-label={t("fewer", "Fewer")} disabled={quantity <= 1} onClick={() => setQuantity((n) => n - 1)}><Minus size={18} /></button>
                <output id="reserve-qty">{quantity}</output>
                <button type="button" aria-label={t("more", "More")} disabled={quantity >= max} onClick={() => setQuantity((n) => n + 1)}><Plus size={18} /></button>
              </div>
            </div>

            <fieldset className="sf-field">
              <legend>{t("howToGetIt", "How do you want to get it?")}</legend>
              <div className="sf-options">
                <label><input type="radio" name="how" checked={!delivery} onChange={() => setDelivery(false)} /><span>{t("collectIt", "I'll collect it")}</span></label>
                <label><input type="radio" name="how" checked={delivery} onChange={() => setDelivery(true)} /><span>{t("deliverIt", "Deliver it to me")}</span></label>
              </div>
              {!delivery && business?.address && <small>{business.address}{business.openingHours ? ` · ${business.openingHours}` : ""}</small>}
            </fieldset>
            {delivery && (
              <div className="sf-field">
                <label htmlFor="reserve-address">{t("deliveryAddress", "Delivery address")}</label>
                <input id="reserve-address" type="text" autoComplete="street-address" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} />
                <small>{t("deliveryCostNote", "The shop will tell you the delivery cost before you pay.")}</small>
              </div>
            )}

            <div className="sf-field">
              <label htmlFor="reserve-phone">{t("phoneNumber", "Phone number")}</label>
              <input id="reserve-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="09…" value={phone} onChange={(e) => { phoneTouched.current = true; setPhone(e.target.value); }} />
              <small>{t("phoneWhy", "The shop uses it to confirm your order.")}</small>
            </div>

            <div className="sf-field">
              <label htmlFor="reserve-note">{t("noteOptional", "Note for the shop (optional)")}</label>
              <textarea id="reserve-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            <div>
              <div className="sf-total"><span>{t("totalToPayShop", "Total, paid to the shop")}</span><strong>{money(Number(p.price || 0) * quantity, business?.currency)}</strong></div>
            </div>
            {error && <div className="sf-error" role="alert">{error}</div>}
            <button type="submit" className="sf-btn primary wide" disabled={busy || (delivery && !address.trim())}>
              {busy ? t("submittingRequest", "Submitting Request…") : t("sendRequest", "Send request")}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
