import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, query, where, limit } from "firebase/firestore";
import { CheckCircle2, MessageSquare, Package, Search, ShoppingBag, Store } from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { PACKAGES, money } from "../config";
import PlatformHeader from "../components/PlatformHeader";
import FloatingAiWidget from "../components/FloatingAiWidget";
import { readableAccent } from "../utils/color";
import { getBusinessEntitlements } from "../utils/trialHelper";
import "../storefront.css";
import "../platform.css";

const PAGE_SIZE = 24;

function ShopCard({ shop }) {
  return (
    <Link className="pf-shop" to={`/store/${shop.slug}`} state={{ fromLuna: true }}>
      <span className="pf-shop-cover" style={{ background: readableAccent(shop.accentColor) }}>
        {shop.heroImageUrl && <img src={shop.heroImageUrl} alt="" loading="lazy" decoding="async" />}
        <span className="pf-shop-logo">{shop.logoUrl ? <img src={shop.logoUrl} alt="" loading="lazy" /> : shop.name?.charAt(0).toUpperCase()}</span>
      </span>
      <strong>{shop.name}</strong>
      {shop.tagline && <span className="pf-shop-line">{shop.tagline}</span>}
      <span className="pf-shop-line">{[shop.category, shop.address].filter(Boolean).join(" · ")}</span>
    </Link>
  );
}

export default function PlatformHome() {
  const { user, myBusiness, isSuperAdmin } = useAuth();
  const { t } = useLanguage();
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [shownCount, setShownCount] = useState(PAGE_SIZE);
  const [annual, setAnnual] = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, "businesses"), where("status", "in", ["approved", "active"]), limit(100)))
      // A paused shop would only lead customers to a closed page.
      .then((snap) => setBusinesses(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => getBusinessEntitlements(b).hasStoreAccess)))
      .catch((e) => {
        console.warn("Could not load the shop directory:", e);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => setShownCount(PAGE_SIZE), [search, category]);

  const categories = useMemo(() => [...new Set(businesses.map((b) => b.category?.trim()).filter(Boolean))].sort(), [businesses]);
  const shops = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return businesses.filter(
      (b) =>
        (category === "All" || b.category?.trim() === category) &&
        (!needle || `${b.name || ""} ${b.tagline || ""} ${b.category || ""} ${b.address || ""}`.toLowerCase().includes(needle))
    );
  }, [businesses, search, category]);

  const sellLink = isSuperAdmin ? "/super-admin" : myBusiness ? `/portal/${myBusiness.slug}` : "/register-business";
  const sellLabel = isSuperAdmin ? t("superAdminConsole", "Super Admin Console") : myBusiness ? t("myPortal", "My Portal") : t("openYourShop", "Open your shop");

  const steps = [
    { title: t("sellStep1", "Add your products"), text: t("sellStep1Desc", "Photos, prices, sizes and stock. A few items are enough to start.") },
    { title: t("sellStep2", "Share one link"), text: t("sellStep2Desc", "Put it on Telegram, TikTok, Instagram or WhatsApp. Customers need no app.") },
    { title: t("sellStep3", "Confirm orders"), text: t("sellStep3Desc", "Customers reserve, you confirm, and they pay you directly. Luna takes no commission.") },
  ];
  const tools = [
    { icon: ShoppingBag, title: t("toolStore", "Your own store page"), text: t("toolStoreDesc", "Your name, logo and colours, in four languages.") },
    { icon: Package, title: t("toolStock", "Stock that updates itself"), text: t("toolStockDesc", "Confirming an order takes the item out of stock.") },
    { icon: MessageSquare, title: t("toolChat", "Customer chat"), text: t("toolChatDesc", "Questions arrive with the product attached.") },
  ];

  const faqs = [
    {
      q: t("faq1Q", "How do customers order or reserve items without paying by card upfront?"),
      a: t(
        "faq1A",
        "Customers browse your online catalog and submit order holds, pickup requests, or service bookings with their note and contact info. You receive every request in your Luna ERP portal to confirm availability, coordinate pickup/delivery, or settle payment directly."
      ),
    },
    {
      q: t("faq2Q", "Can any type of small business use Luna?"),
      a: t(
        "faq2A",
        "Yes! Luna is built for electronics stores, fashion boutiques, shoe & bag shops, beauty salons, home & furniture stores, cafés/bakeries, and local service businesses. Every business gets its own isolated storefront, currency (ETB, USD, EUR, etc.), custom colors, and link (/store/your-business)."
      ),
    },
    {
      q: t("faq3Q", "How fast can I launch my business storefront?"),
      a: t(
        "faq3A",
        "In under 2 minutes. Pick a plan (your first 30 days are free), enter your business name and category, and share your link directly in your Instagram bio, TikTok, WhatsApp, or Telegram channel."
      ),
    },
    {
      q: t("faq4Q", "Do customers need to download a mobile app to browse?"),
      a: t(
        "faq4A",
        "No app download is required, and Luna can also be installed directly on phones and desktops as an app for one-tap access."
      ),
    },
    {
      q: t("faq5Q", "What operations tools are included in the Luna ERP portal?"),
      a: t(
        "faq5A",
        "The Luna ERP portal includes SKU inventory tracking with automatic stock decrement on confirmed orders, cost & profit visibility, flexible options/variants (sizes, storage, colors), an interactive reservation & order pipeline, and real-time 1-on-1 customer chat."
      ),
    },
    {
      q: t("faq6Q", "How does the 30-day free trial and plan pricing work?"),
      a: t(
        "faq6A",
        "Every new business starts with a full 30-day free trial—no upfront payment or commission on your sales. After Day 30, choose Starter (499 ETB/mo or 4,990 ETB/yr for up to 30 items), Growth (999 ETB/mo or 9,990 ETB/yr for up to 200 items), or Enterprise (1,999 ETB/mo or 19,990 ETB/yr for unlimited catalog items)."
      ),
    },
  ];

  return (
    <div className="sf pf">
      <PlatformHeader />

      <section className="pf-hero">
        <div className="pf-inner">
          <h1>{t("shopperTitle", "Shop from local businesses")}</h1>
          <p>{t("shopperSub", "See what is in stock, reserve it online, and pay the shop directly.")}</p>
          <form
            className="pf-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Search size={19} aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("searchShops", "Search shops, categories or areas")} aria-label={t("searchShops", "Search shops, categories or areas")} />
            <button type="submit">{t("search", "Search")}</button>
          </form>
          <p className="pf-hero-sell">{!myBusiness && !isSuperAdmin && t("haveAShop", "Have a shop?")} <Link to={sellLink}>{sellLabel}</Link></p>
        </div>
      </section>

      <main className="pf-inner">
        <section id="directory" className="pf-section" aria-labelledby="pf-shops">
          <div className="pf-head">
            <h2 id="pf-shops" className="sf-h2">{t("navShops", "Shops")}</h2>
            {!loading && businesses.length > 0 && <span role="status">{shops.length} {shops.length === 1 ? t("businessSingle", "business") : t("businessesPlural", "businesses")}</span>}
          </div>
          {categories.length > 1 && (
            <div className="sf-cats" role="group" aria-label={t("curatedDepartments", "Shop Categories")}>
              {["All", ...categories].map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>{c === "All" ? t("all", "All") : c}</button>
              ))}
            </div>
          )}
          <div className="pf-shops" aria-busy={loading}>
            {loading
              ? [0, 1, 2, 3].map((n) => <div key={n} className="luna-skeleton" style={{ height: "220px", borderRadius: "14px" }} />)
              : shops.slice(0, shownCount).map((b) => <ShopCard key={b.id} shop={b} />)}
          </div>
          {shops.length > shownCount && (
            <div className="sf-more"><button type="button" className="sf-btn" onClick={() => setShownCount((n) => n + PAGE_SIZE)}>{t("showMore", "Show more")} ({shops.length - shownCount})</button></div>
          )}
          {!loading && shops.length === 0 && (
            <div className="sf-empty">
              <strong>{failed ? t("shopsLoadFailed", "We could not load the shops") : t("noFilteredBusinesses", "No matching businesses found")}</strong>
              {failed ? t("checkConnection", "Check your connection and reload the page.") : businesses.length > 0 && (
                <div><button type="button" className="sf-btn" onClick={() => { setSearch(""); setCategory("All"); }}>{t("showAllBusinesses", "Show all businesses")}</button></div>
              )}
            </div>
          )}
        </section>

        <section id="sell" className="pf-sell pf-section" aria-labelledby="pf-sell">
          <div>
            <h2 id="pf-sell" className="sf-h2">{t("sellTitle", "Sell on Luna")}</h2>
            <p>{t("sellSub", "A store page, stock and orders in one place. Free for 30 days, no commission.")}</p>
            <Link className="sf-btn primary" to={sellLink}><Store size={17} /> {sellLabel}</Link>
          </div>
          <ol>
            {steps.map((s) => <li key={s.title}><strong>{s.title}</strong><span>{s.text}</span></li>)}
          </ol>
        </section>

        <section className="pf-tools" aria-label={t("features", "Features")}>
          {tools.map(({ icon: Icon, title, text }) => (
            <div key={title}><Icon size={22} aria-hidden="true" /><strong>{title}</strong><span>{text}</span></div>
          ))}
        </section>

        <section id="pricing" className="pf-section" aria-labelledby="pf-pricing">
          <div className="pf-head">
            <h2 id="pf-pricing" className="sf-h2">{t("pricing", "Pricing")}</h2>
            <div className="pf-toggle" role="group" aria-label={t("billingPeriod", "Billing period")}>
              <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>{t("billingMonthly", "Monthly")}</button>
              <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>{t("billingAnnual", "Annual")} · {t("twoMonthsFree", "2 months free")}</button>
            </div>
          </div>
          <div className="pf-plans">
            {PACKAGES.map((pkg) => (
              <div key={pkg.id} className={pkg.popular ? "popular" : ""}>
                <div className="pf-plan-name"><strong>{pkg.name}</strong>{pkg.popular && <em>{t("mostPopular", "Most Popular")}</em>}</div>
                <p>{pkg.tagline}</p>
                <div className="pf-plan-price"><b>{money(annual ? pkg.annualPrice : pkg.price, pkg.currency)}</b> / {annual ? t("year", "year") : t("month", "month")}</div>
                <Link className={`sf-btn wide ${pkg.popular ? "primary" : ""}`} to={`/register-business?plan=${pkg.id}&billing=${annual ? "annual" : "monthly"}`}>{t("startFree", "Start free for 30 days")}</Link>
                <ul>{pkg.features.map((feature) => <li key={feature}><CheckCircle2 size={16} aria-hidden="true" /> {feature}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className="pf-section pf-faq" aria-labelledby="pf-faq">
          <h2 id="pf-faq" className="sf-h2">{t("faqTitle", "Questions About Luna")}</h2>
          {faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      </main>

      <footer className="pf-footer">
        <div className="pf-inner">
          <strong>Luna</strong>
          <nav aria-label={t("footerNavigation", "Footer")}>
            <a href="#directory">{t("navShops", "Shops")}</a>
            <a href="#pricing">{t("pricing", "Pricing")}</a>
            <a href="#faq">{t("navQuestions", "Questions")}</a>
            <Link to={sellLink}>{sellLabel}</Link>
            {!user && <Link to="/login">{t("signIn", "Sign in")}</Link>}
          </nav>
          <span>© {new Date().getFullYear()} Luna</span>
        </div>
      </footer>

      <FloatingAiWidget
        buttonLabel={t("aiAskAssistantBtn", "Ask Luna AI")}
        title="Luna · AI Guide"
        subtitle={t("aiPlatformSub", "Plans, setup & business questions")}
        welcomeTitle={t("aiPlatformWelcome", "Hi! Want to launch a store or find a business on Luna?")}
        welcomeDesc={t(
          "aiPlatformWelcomeDesc",
          "Ask about pricing plans, the 30-day free trial, or active stores — in English, አማርኛ, ትግርኛ, or Afaan Oromoo."
        )}
        quickPrompts={[
          "What plans and pricing do you offer?",
          "Does Luna charge commission on sales?",
          "Can electronics shops and boutiques use Luna?",
        ]}
        placeholder={t("aiPlatformPlaceholder", "Ask about Luna pricing, setup, stores…")}
        resetKey="platform"
        quickLinks={[
          {
            label: t("registerBusiness", "Register Your Business"),
            to: "/register-business",
            keywords: ["register", "create", "launch", "open", "start", "trial", "sign up", "onboard"],
          },
          {
            label: t("pricing", "View Pricing Plans"),
            to: "/platform#pricing",
            keywords: ["price", "pricing", "plan", "starter", "growth", "enterprise", "cost", "etb", "commission", "fee"],
          },
          {
            label: t("activeBoutiques", "Browse Active Businesses"),
            to: "/platform#directory",
            keywords: ["company", "companies", "business", "businesses", "store", "stores", "shop", "boutique", "electronics", "directory"],
          },
          {
            label: t("signIn", "Sign In"),
            to: "/login",
            keywords: ["login", "sign in", "account", "portal"],
          },
          ...businesses.slice(0, 20).map((b) => ({
            label: `${t("visit", "Visit")} ${b.name}`,
            to: `/store/${b.slug}`,
            keywords: [b.name, b.slug, b.category || ""].filter(Boolean),
          })),
        ]}
        context={{
          businessName: "Luna Business Platform",
          freeTrialDays: 30,
          salesCommission: "0%",
          supportedLanguages: ["English", "Amharic", "Tigrigna", "Afaan Oromoo"],
          plans: PACKAGES.map((p) => ({
            name: p.name,
            monthlyPrice: `${p.price} ${p.currency}/month`,
            annualPrice: `${p.annualPrice} ${p.currency}/year (2 months free)`,
            productLimit: Number.isFinite(p.limits.products) ? p.limits.products : "Unlimited",
            features: p.features,
          })),
          activeBusinesses: businesses.slice(0, 15).map((b) => ({
            name: b.name,
            slug: `/store/${b.slug}`,
            category: b.category,
            currency: b.currency,
          })),
        }}
        footerAction={(close) => (
          <Link
            to="/register-business"
            onClick={close}
            style={{ color: "#18392f", fontWeight: 700, textDecoration: "none" }}
          >
            {t("startFreeTrial30", "Start 30-Day Free Trial")} →
          </Link>
        )}
      />
    </div>
  );
}
