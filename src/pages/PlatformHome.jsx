import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, query, where, limit } from "firebase/firestore";
import {
  Store,
  Sparkles,
  MessageCircle,
  CalendarCheck,
  Package,
  Layers,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  TrendingUp,
  X,
  ShieldCheck,
  Search,
  Copy,
  Check,
  ChevronDown,
  ShoppingBag,
  Clock,
  Zap,
  Lock,
  Building,
  Smartphone,
  Shirt,
  Sofa,
  Coffee,
  Wrench,
  Globe2,
  BadgeCheck,
  SlidersHorizontal,
  MapPin,
} from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { PACKAGES, money } from "../config";
import PlatformHeader from "../components/PlatformHeader";
import FloatingAiWidget from "../components/FloatingAiWidget";
import { useScrollReveal } from "../hooks/useScrollReveal";

const CURRENCY_COLORS = {
  ETB: { bg: "#fff8e1", color: "#a16207" },
  USD: { bg: "#f0fdf4", color: "#166534" },
  EUR: { bg: "#eff6ff", color: "#1e40af" },
};

const CATEGORY_TABS = [
  "All",
  "Electronics",
  "Boutique",
  "Beauty",
  "Home",
  "Food",
  "Services",
  "General Retail",
];

function matchesCategoryTab(bizCategory = "", tab = "All") {
  if (tab === "All") return true;
  const c = bizCategory.toLowerCase();
  if (tab === "Boutique") {
    return (
      c.includes("boutique") ||
      c.includes("fashion") ||
      c.includes("couture") ||
      c.includes("shoes") ||
      c.includes("bags") ||
      c.includes("jewelry")
    );
  }
  return c.includes(tab.toLowerCase());
}

const HERO_SHOWCASE_MODES = {
  electronics: {
    label: "Electronics",
    storeName: "Addis Tech Hub",
    slug: "addis-tech-hub",
    category: "Electronics & Gadgets",
    currency: "ETB",
    itemTitle: "iPhone 15 Pro · 256GB",
    itemSpec: "Natural Titanium · Unlocked",
    itemPrice: "138,000 ETB",
    stockBadge: "Only 2 left",
    orderNote: "Pickup today at Bole branch · 4:30 PM",
    stockTransition: "Stock: 3 → 2",
    chatMsg: "Yes! Comes with 1-year warranty and sealed box. Reserved for you.",
  },
  boutique: {
    label: "Boutique",
    storeName: "Habesha Loom Studio",
    slug: "habesha-loom",
    category: "Boutique & Fashion",
    currency: "ETB",
    itemTitle: "Handwoven Silk Trench",
    itemSpec: "Sizes: S · M · L",
    itemPrice: "14,500 ETB",
    stockBadge: "In Stock · 5 left",
    orderNote: "Size M fitting requested for Friday afternoon",
    stockTransition: "Stock: 6 → 5",
    chatMsg: "We set aside Size M in Ivory for your Friday fitting at 3 PM.",
  },
  services: {
    label: "Beauty & Local",
    storeName: "Zema Care & Studio",
    slug: "zema-studio",
    category: "Beauty & Cosmetics",
    currency: "ETB",
    itemTitle: "Botanical Hair & Skin Kit",
    itemSpec: "3-Step Gift Box",
    itemPrice: "3,850 ETB",
    stockBadge: "Only 3 left",
    orderNote: "Gift wrap requested + morning delivery",
    stockTransition: "Stock: 4 → 3",
    chatMsg: "Your gift box is packed! Rider departs Bole at 10:30 AM.",
  },
};

export default function PlatformHome() {
  const { user, myBusiness, isSuperAdmin } = useAuth();
  const { t } = useLanguage();

  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Search, Filter & Sort State (mirrors StoreHome catalog controls)
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState("featured");

  // Interactive Workbench State
  const [heroShowcaseKey, setHeroShowcaseKey] = useState("electronics");
  const [activeEcosystemTab, setActiveEcosystemTab] = useState("showroom");
  const [billingPeriod, setBillingPeriod] = useState("monthly");

  // FAQ Accordion & Link copy feedback
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [copiedSlug, setCopiedSlug] = useState(null);

  const howItWorksSteps = [
    {
      number: 1,
      title: t("step1Title", "Register Your Business"),
      description: t(
        "step1Desc",
        "Enter your business name, industry category, custom URL slug, and contact details in under 60 seconds."
      ),
    },
    {
      number: 2,
      title: t("step2Title", "Instant Portal Setup"),
      description: t(
        "step2Desc",
        "Once approved, get immediate access to your private inventory, orders, and customer chat ERP dashboard."
      ),
    },
    {
      number: 3,
      title: t("step3Title", "Add Products & Customize"),
      description: t(
        "step3Desc",
        "Upload items or services, set prices and options, and customize your storefront colors, hero banner, and logo."
      ),
    },
    {
      number: 4,
      title: t("step4Title", "Receive Orders & Bookings"),
      description: t(
        "step4Desc",
        "Share your link on Instagram, WhatsApp, or Telegram. Manage customer reservations and chat in real time."
      ),
    },
  ];

  // Fetch real registered businesses from Firestore only
  useEffect(() => {
    async function loadDirectory() {
      try {
        const q = query(
          collection(db, "businesses"),
          where("status", "in", ["approved", "active"]),
          limit(30)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          setBusinesses(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        } else {
          setBusinesses([]);
        }
      } catch (e) {
        console.warn("Could not query directory:", e);
        setBusinesses([]);
      } finally {
        setLoading(false);
      }
    }
    loadDirectory();
  }, []);

  // Category counts for unified toolbar pills
  const categoryCounts = useMemo(() => {
    const counts = { All: businesses.length };
    CATEGORY_TABS.slice(1).forEach((tab) => {
      counts[tab] = businesses.filter((b) => matchesCategoryTab(b.category || "", tab)).length;
    });
    return counts;
  }, [businesses]);

  // Filter + sort registered businesses
  const filteredBoutiques = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const filtered = businesses.filter((b) => {
      const matchesSearch =
        !needle ||
        b.name?.toLowerCase().includes(needle) ||
        b.tagline?.toLowerCase().includes(needle) ||
        b.category?.toLowerCase().includes(needle) ||
        b.address?.toLowerCase().includes(needle);

      const matchesCat = matchesCategoryTab(b.category || "", selectedCategory);
      return matchesSearch && matchesCat;
    });

    if (sortBy === "name_asc") {
      return [...filtered].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }
    if (sortBy === "currency") {
      return [...filtered].sort((a, b) => (a.currency || "ETB").localeCompare(b.currency || "ETB"));
    }
    return filtered;
  }, [businesses, searchQuery, selectedCategory, sortBy]);

  useScrollReveal(`${loading}-${selectedCategory}-${filteredBoutiques.length}-${billingPeriod}`);

  const handleCopyLink = (slug) => {
    const fullUrl = `${window.location.origin}/store/${slug}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2500);
  };

  const handleSelectIndustry = (catId) => {
    setSelectedCategory(catId);
    setTimeout(() => {
      document.getElementById("directory")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Smart alert banner for authenticated users
  const showBanner = user && !bannerDismissed;
  let bannerContent = null;
  let bannerStyle = {};

  if (showBanner) {
    if (isSuperAdmin) {
      bannerStyle = { background: "#0f172a", color: "#f8fafc" };
      bannerContent = (
        <>
          <ShieldCheck size={16} color="#38bdf8" style={{ flexShrink: 0 }} />
          <span>
            <strong>{t("superAdminConsole", "Luna Master Administration")}</strong> —{" "}
            {t("superAdmin", "Super Admin")}.{" "}
            <Link
              to="/super-admin"
              style={{ color: "#7dd3fc", textDecoration: "underline", fontWeight: 600, marginLeft: "4px" }}
            >
              {t("openConciergeChat", "Open Admin Panel")} →
            </Link>
          </span>
        </>
      );
    } else if (myBusiness) {
      bannerStyle = { background: "#14532d", color: "#f0fdf4" };
      bannerContent = (
        <>
          <CheckCircle2 size={16} color="#86efac" style={{ flexShrink: 0 }} />
          <span>
            {t("welcomeBackBoutiqueLive", "Welcome back! Your showroom is live.")}{" "}
            <Link
              to={`/portal/${myBusiness.slug}`}
              style={{ color: "#fcd34d", textDecoration: "underline", fontWeight: 700, marginLeft: "4px" }}
            >
              {t("goToBusinessPortal", "Go to your business portal")} ({myBusiness.name}) →
            </Link>
          </span>
        </>
      );
    } else {
      bannerStyle = { background: "#f0fdf4", color: "#166534", borderBottom: "1px solid #bbf7d0" };
      bannerContent = (
        <>
          <Store size={16} style={{ flexShrink: 0 }} />
          <span>
            {t("readyToOpenBoutique", "Ready to launch your business storefront?")}{" "}
            <Link
              to="/register-business"
              style={{ color: "#14532d", textDecoration: "underline", fontWeight: 700, marginLeft: "4px" }}
            >
              {t("registerBusiness", "Register your business in 60s")} →
            </Link>
          </span>
        </>
      );
    }
  }

  const activePreviewBiz = businesses[0] || myBusiness;
  const showcaseSample = HERO_SHOWCASE_MODES[heroShowcaseKey];

  const industries = [
    {
      id: "Electronics",
      icon: Smartphone,
      title: t("indElectronicsTitle", "Electronics & Gadgets"),
      desc: t("indElectronicsDesc", "Phones, laptops, storage variants, warranties & live stock counts."),
      tag: t("indElectronicsTag", "Storage & SKU Variants"),
      accent: "#0284c7",
      gradient: "linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)",
    },
    {
      id: "Boutique",
      icon: Shirt,
      title: t("indBoutiqueTitle", "Fashion & Boutiques"),
      desc: t("indBoutiqueDesc", "Multi-photo lookbooks, size chips, saved wishlists & pickup holds."),
      tag: t("indBoutiqueTag", "Lookbook & Size Matrix"),
      accent: "#9333ea",
      gradient: "linear-gradient(135deg, #581c87 0%, #9333ea 100%)",
    },
    {
      id: "Beauty",
      icon: Sparkles,
      title: t("indBeautyTitle", "Beauty & Salons"),
      desc: t("indBeautyDesc", "Skincare bundles, salon packages & instant 1-on-1 client booking chat."),
      tag: t("indBeautyTag", "Bundles & Bookings"),
      accent: "#db2777",
      gradient: "linear-gradient(135deg, #831843 0%, #db2777 100%)",
    },
    {
      id: "Home",
      icon: Sofa,
      title: t("indHomeTitle", "Home & Furniture"),
      desc: t("indHomeDesc", "Publish dimensions, finishes & showroom pickup without messy PDFs."),
      tag: t("indHomeTag", "Custom Finishes"),
      accent: "#b45309",
      gradient: "linear-gradient(135deg, #78350f 0%, #d97706 100%)",
    },
    {
      id: "Food",
      icon: Coffee,
      title: t("indFoodTitle", "Cafés & Bakeries"),
      desc: t("indFoodDesc", "Accept custom cake pre-orders, gift box holds & daily menu items."),
      tag: t("indFoodTag", "Pre-Orders & Pickup"),
      accent: "#16a34a",
      gradient: "linear-gradient(135deg, #14532d 0%, #16a34a 100%)",
    },
    {
      id: "Services",
      icon: Wrench,
      title: t("indServicesTitle", "Services & Repair"),
      desc: t("indServicesDesc", "Publish transparent service menus and confirm client appointments."),
      tag: t("indServicesTag", "Service Requests"),
      accent: "#0f766e",
      gradient: "linear-gradient(135deg, #134e4a 0%, #0d9488 100%)",
    },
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
    <div className="platform-page" style={{ background: "#f8fafc", minHeight: "100vh" }}>
      <PlatformHeader />

      {/* Smart Alert Banner for Authenticated Users */}
      {showBanner && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "10px 24px",
            fontSize: "13.5px",
            position: "relative",
            zIndex: 30,
            ...bannerStyle,
          }}
        >
          {bannerContent}
          <button
            type="button"
            aria-label="Dismiss banner"
            onClick={() => setBannerDismissed(true)}
            style={{
              marginLeft: "auto",
              background: "none",
              border: "none",
              cursor: "pointer",
              opacity: 0.75,
              color: "inherit",
              padding: "4px",
              display: "flex",
              alignItems: "center",
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* ── COMPACT MODERN LUNA HERO (Directory & Action-First Above the Fold, mirrors StoreHome) ── */}
      <section
        className="luna-moon-hero"
        style={{
          position: "relative",
          minHeight: "clamp(310px, 42vh, 430px)",
          display: "flex",
          alignItems: "center",
          background:
            "radial-gradient(90% 120% at 85% 20%, rgba(252, 211, 77, 0.16) 0%, transparent 55%), linear-gradient(125deg, #0d1f19 0%, #18392f 58%, #0f172a 100%)",
          color: "#ffffff",
          padding: "40px clamp(16px, 6vw, 80px)",
          overflow: "hidden",
        }}
      >
        <div className="luna-moon-orb" aria-hidden="true" />
        <div style={{ maxWidth: "1280px", width: "100%", margin: "0 auto", position: "relative", zIndex: 2 }}>
          <div style={{ maxWidth: "760px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "99px",
                  background: "rgba(255, 255, 255, 0.14)",
                  backdropFilter: "blur(10px)",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#ffffff",
                }}
              >
                <Sparkles size={12} color="#fcd34d" />
                {t("heroCategoryPill", "All-in-One Small Business Platform")}
              </span>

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
                {loading
                  ? t("statZeroTaxVal", "0% Commission")
                  : `${businesses.length} ${businesses.length === 1 ? t("activeStoreLabel", "Live Store") : t("activeStoresLabel", "Live Stores")} · 0% Commission`}
              </span>
            </div>

            <h1
              style={{
                fontFamily: "var(--display, serif)",
                fontSize: "clamp(30px, 4.8vw, 52px)",
                lineHeight: 1.08,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                margin: "0 0 12px",
                color: "#ffffff",
              }}
            >
              {t("heroTitleMain", "The Modern Operating System for Small Businesses.")}
            </h1>

            <p
              style={{
                fontSize: "clamp(14.5px, 1.8vw, 17px)",
                lineHeight: 1.55,
                color: "rgba(255, 255, 255, 0.86)",
                maxWidth: "600px",
                margin: "0 0 24px",
              }}
            >
              {t(
                "heroSubMain",
                "Browse live electronics shops, fashion boutiques, salons & local brands — or launch your own storefront, inventory ERP, and live customer chat in 60 seconds."
              )}
            </p>

            {/* In-Hero Instant Search + Action Buttons (mirrors StoreHome hero) */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "#ffffff",
                  borderRadius: "10px",
                  padding: "4px 4px 4px 12px",
                  minWidth: "min(300px, 100%)",
                  flex: "1 1 250px",
                  maxWidth: "390px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
                }}
              >
                <Search size={16} color="#64748b" style={{ flexShrink: 0 }} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchBoutiquesPlaceholder", "Search businesses, categories…")}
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
                    background: "#18392f",
                    color: "#ffffff",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {t("search", "Find")}
                </button>
              </form>

              {myBusiness ? (
                <Link
                  to={`/portal/${myBusiness.slug}`}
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
                    boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
                  }}
                >
                  <Building size={15} /> {t("myPortal", "Open My Portal")} <ArrowRight size={15} />
                </Link>
              ) : (
                <Link
                  to="/register-business"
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
                    boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
                  }}
                >
                  <Store size={15} /> {t("registerBoutique", "Launch Your Business")} <ArrowRight size={15} />
                </Link>
              )}

              <a
                href="#directory"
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
                {t("activeBoutiques", "Browse Stores")} ↓
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── COMPACT TRUST & PLATFORM STRIP (mirrors StoreHome strip) ── */}
      <section
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #e2e8f0",
          padding: "14px clamp(16px, 6vw, 80px)",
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
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: "rgba(24,57,47,0.08)", color: "#18392f", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Clock size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>{t("statFreeTrialVal", "30-Day Free Trial")}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{t("statFreeTrialSub", "Launch in 60s · 0% sales commission")}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: "rgba(24,57,47,0.08)", color: "#18392f", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Package size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>{t("statAutoStockVal", "Storefront + Inventory ERP")}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{t("statAutoStockSub", "Auto stock sync, orders & live chat")}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: "rgba(24,57,47,0.08)", color: "#18392f", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Globe2 size={17} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "13px", color: "#0f172a" }}>EN · አማ · ትግ · Afaan Oromoo</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{t("statTrilingualSub", "Multi-currency storefronts (ETB, USD, EUR)")}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── MAIN CONTENT CONTAINER (Directory-First, mirrors StoreHome container) ── */}
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "36px clamp(16px, 6vw, 80px) 64px" }}>
        {/* ── 1. ACTIVE BUSINESSES DIRECTORY (Prominent & Filterable, mirrors #catalog) ── */}
        <section id="directory" style={{ scrollMarginTop: "80px", marginBottom: "56px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#854d0e", display: "block", marginBottom: "3px" }}>
                {t("featuredShowrooms", "Live Business Network")}
              </span>
              <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(26px, 3vw, 34px)", margin: 0, fontWeight: 600, color: "#0d1f19" }}>
                {t("discoverAteliers", "Explore Registered Businesses")}
              </h2>
            </div>
            <span style={{ fontSize: "13.5px", color: "#64748b" }}>
              {t("showing", "Showing")} <strong>{filteredBoutiques.length}</strong>{" "}
              {filteredBoutiques.length === 1 ? t("businessSingle", "business") : t("businessesPlural", "businesses")}
            </span>
          </div>

          {/* Unified Interactive Filter, Search & Sort Toolbar (exact StoreHome toolbar style) */}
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
            {/* Row 1: Category Filter Pills with Live Counts */}
            <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }}>
              {CATEGORY_TABS.map((cat) => {
                const active = selectedCategory === cat;
                const label = cat === "All" ? t("all", "All") : cat;
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: "6px 14px",
                      borderRadius: "99px",
                      fontSize: "12.5px",
                      fontWeight: active ? 700 : 500,
                      border: active ? "1px solid #18392f" : "1px solid #e2e8f0",
                      background: active ? "#18392f" : "#f8fafc",
                      color: active ? "#ffffff" : "#475569",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <span>{label}</span>
                    {!loading && count > 0 && (
                      <span style={{ opacity: active ? 0.85 : 0.65, fontSize: "11px" }}>({count})</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Row 2: Search, Sort & Quick Register Action */}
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
              <div style={{ position: "relative", minWidth: 0, flex: "1 1 220px", maxWidth: "380px" }}>
                <Search size={14} color="#94a3b8" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchBoutiquesPlaceholder", "Search businesses by name, category, or city…")}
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
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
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

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <SlidersHorizontal size={14} color="#64748b" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort businesses"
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
                    <option value="name_asc">{t("sortNameAsc", "Name: A to Z")}</option>
                    <option value="currency">{t("sortCurrency", "Sort: Currency")}</option>
                  </select>
                </div>

                <Link
                  to="/register-business"
                  style={{
                    padding: "7px 13px",
                    borderRadius: "9px",
                    background: "#0d1f19",
                    color: "#ffffff",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                >
                  <Store size={13} color="#fcd34d" /> {t("registerBoutique", "List Your Business")}
                </Link>
              </div>
            </div>
          </div>

          {/* Businesses Grid */}
          {loading ? (
            <div className="directory-grid" aria-label="Loading businesses">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="directory-card" style={{ padding: 0, overflow: "hidden" }}>
                  <div className="luna-skeleton" style={{ height: "176px", borderRadius: 0 }} />
                  <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div className="luna-skeleton" style={{ height: "16px", width: "70%" }} />
                    <div className="luna-skeleton" style={{ height: "12px", width: "92%" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "8px" }}>
                      <div className="luna-skeleton" style={{ height: "26px", width: "90px" }} />
                      <div className="luna-skeleton" style={{ height: "28px", width: "96px" }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredBoutiques.length === 0 ? (
            <div style={{ textAlign: "center", padding: "56px 20px", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
              <Store size={38} color="#94a3b8" style={{ margin: "0 auto 12px" }} />
              {businesses.length > 0 ? (
                <>
                  <h3 style={{ fontSize: "18px", fontWeight: 700, color: "#0f172a", margin: "0 0 6px" }}>
                    {t("noFilteredBusinesses", "No Matching Businesses Found")}
                  </h3>
                  <p style={{ color: "#64748b", fontSize: "14px", maxWidth: "440px", margin: "0 auto 18px" }}>
                    {t("noFilteredBusinessesDesc", "Try clearing your search or switching back to all business categories.")}
                  </p>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("All");
                      setSortBy("featured");
                    }}
                    style={{ padding: "8px 18px", borderRadius: "8px", fontSize: "13px", fontWeight: 700 }}
                  >
                    {t("showAllBusinesses", "Show All Businesses")}
                  </button>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "18px", fontWeight: 700, color: "#0f172a", margin: "0 0 6px" }}>
                    {t("noBoutiquesRegistered", "No Matching Businesses Yet")}
                  </h3>
                  <p style={{ color: "#64748b", fontSize: "14px", maxWidth: "440px", margin: "0 auto 18px" }}>
                    {t("noBoutiquesDesc", "Be the first store or service brand in this category to launch on Luna.")}
                  </p>
                  <Link
                    to="/register-business"
                    className="btn"
                    style={{
                      background: "#0d1f19",
                      color: "#ffffff",
                      padding: "10px 20px",
                      borderRadius: "10px",
                      fontSize: "13.5px",
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "7px",
                    }}
                  >
                    <Store size={15} color="#fcd34d" />
                    {t("registerBoutique", "Register Your Business")} →
                  </Link>
                </>
              )}
            </div>
          ) : (
            <div className="directory-grid">
              {filteredBoutiques.map((biz, idx) => {
                const currencyStyle = CURRENCY_COLORS[biz.currency] || CURRENCY_COLORS.ETB;
                const isApproved = biz.status === "active" || biz.status === "approved";
                const isCopied = copiedSlug === biz.slug;
                const cardAccent = biz.accentColor || "#18392f";

                return (
                  <article
                    key={biz.id || biz.slug}
                    data-reveal=""
                    className="directory-card"
                    style={{ "--reveal-delay": `${Math.min(idx, 5) * 45}ms`, transition: "transform 0.2s, box-shadow 0.2s" }}
                  >
                    <Link
                      to={`/store/${biz.slug}`}
                      onClick={() => window.scrollTo({ top: 0, left: 0, behavior: "instant" })}
                      style={{ textDecoration: "none", color: "inherit", display: "block" }}
                    >
                      <div
                        className="directory-card-media"
                        style={{
                          position: "relative",
                          height: "176px",
                        }}
                      >
                        <div
                          className="directory-card-bg"
                          style={{
                            backgroundImage: biz.heroImageUrl
                              ? `linear-gradient(180deg, rgba(15,23,42,0.12) 0%, rgba(13,31,25,0.82) 100%), url(${biz.heroImageUrl})`
                              : `linear-gradient(135deg, ${cardAccent}, #0f172a)`,
                          }}
                        />
                        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", width: "100%" }}>
                          <span className="directory-badge">{biz.category || "Retail"}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {isApproved && (
                              <span
                                style={{
                                  background: "#16a34a",
                                  color: "#fff",
                                  fontSize: "10.5px",
                                  fontWeight: 700,
                                  padding: "3px 8px",
                                  borderRadius: "999px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#86efac" }} />
                                {t("statusActive", "Live")}
                              </span>
                            )}
                            <span
                              style={{
                                background: currencyStyle.bg,
                                color: currencyStyle.color,
                                fontSize: "10.5px",
                                fontWeight: 700,
                                padding: "3px 8px",
                                borderRadius: "999px",
                              }}
                            >
                              {biz.currency || "ETB"}
                            </span>
                          </div>
                        </div>

                        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: "10px" }}>
                          {biz.logoUrl && (
                            <img
                              src={biz.logoUrl}
                              alt={biz.name}
                              style={{
                                width: "36px",
                                height: "36px",
                                borderRadius: "8px",
                                objectFit: "cover",
                                border: "1.5px solid rgba(255,255,255,0.6)",
                                background: "#ffffff",
                                flexShrink: 0,
                              }}
                            />
                          )}
                          <h3 style={{ fontFamily: "var(--display, serif)", fontSize: "21px", fontWeight: 700, margin: 0, color: "#ffffff", lineHeight: 1.2 }}>
                            {biz.name}
                          </h3>
                        </div>
                      </div>
                    </Link>

                    <div className="directory-card-body" style={{ padding: "16px 18px" }}>
                      <div>
                        <p className="directory-tagline" style={{ margin: "0 0 10px", minHeight: "38px", fontSize: "13.5px", lineHeight: 1.45 }}>
                          {biz.tagline || t("verifiedShowroomDesc", "Browse live items, reserve for pickup, or chat directly.")}
                        </p>
                        {biz.address && (
                          <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "#64748b", marginBottom: "10px" }}>
                            <MapPin size={12} color={cardAccent} />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{biz.address}</span>
                          </div>
                        )}
                      </div>

                      <div className="directory-footer" style={{ paddingTop: "12px" }}>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(biz.slug)}
                          title={t("copyLink", "Copy link")}
                          style={{
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "6px",
                            cursor: "pointer",
                            padding: "4px 8px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "11.5px",
                            color: isCopied ? "#16a34a" : "#475569",
                            fontWeight: 600,
                            minWidth: 0,
                          }}
                        >
                          {isCopied ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "120px" }}>
                            /store/{biz.slug}
                          </span>
                        </button>

                        <Link
                          to={`/store/${biz.slug}`}
                          onClick={() => window.scrollTo({ top: 0, left: 0, behavior: "instant" })}
                          className="btn directory-visit-btn"
                          style={{
                            background: "#0d1f19",
                            color: "#ffffff",
                            fontWeight: 700,
                            borderRadius: "8px",
                            fontSize: "12.5px",
                            padding: "7px 12px",
                          }}
                        >
                          {t("exploreShowroom", "Visit Store")} →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* ── 2. EXPLORE BY INDUSTRY VISUAL CARDS (mirrors StoreHome "Shop Categories" grid) ── */}
        <section id="industries" style={{ scrollMarginTop: "80px", marginBottom: "56px" }}>
          <div style={{ marginBottom: "18px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#854d0e", display: "block", marginBottom: "3px" }}>
              {t("industriesEyebrow", "Built For Local Commerce")}
            </span>
            <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3vw, 30px)", margin: 0, fontWeight: 600, color: "#0d1f19" }}>
              {t("industriesTitle", "Browse by Business Category")}
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "14px" }}>
            {industries.map((ind, idx) => {
              const Icon = ind.icon;
              const matchCount = categoryCounts[ind.id] || 0;
              return (
                <button
                  key={ind.id}
                  type="button"
                  data-reveal=""
                  className="luna-industry-tile"
                  onClick={() => handleSelectIndustry(ind.id)}
                  style={{
                    "--reveal-delay": `${idx * 45}ms`,
                    position: "relative",
                    borderRadius: "14px",
                    overflow: "hidden",
                    minHeight: "152px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    padding: "16px",
                    textAlign: "left",
                    border: selectedCategory === ind.id ? "2px solid #fcd34d" : "1px solid rgba(255,255,255,0.12)",
                    background: ind.gradient,
                    color: "#ffffff",
                    cursor: "pointer",
                    boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                    transition: "transform 0.16s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(255,255,255,0.18)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center" }}>
                      <Icon size={18} color="#ffffff" />
                    </div>
                    <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#fcd34d", textTransform: "uppercase", background: "rgba(0,0,0,0.28)", padding: "3px 8px", borderRadius: "99px" }}>
                      {matchCount > 0 ? `${matchCount} Live` : ind.tag}
                    </span>
                  </div>

                  <div style={{ marginTop: "14px" }}>
                    <h3 style={{ margin: "0 0 3px", fontSize: "16px", color: "#ffffff", fontWeight: 700 }}>
                      {ind.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.82)", lineHeight: 1.4 }}>
                      {ind.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 3. UNIFIED LIVE WORKBENCH & THREE PILLARS (#features) ── */}
        <section id="features" style={{ scrollMarginTop: "80px", marginBottom: "56px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "14px", marginBottom: "20px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#854d0e", display: "block", marginBottom: "3px" }}>
                {t("threePillarsEyebrow", "Unified Business Architecture")}
              </span>
              <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3vw, 32px)", color: "#0d1f19", margin: 0, fontWeight: 600 }}>
                {t("threePillarsTitle", "Storefront, Inventory ERP & Customer Chat in One")}
              </h2>
            </div>

            {/* Interactive Tab Switchers */}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {[
                { id: "showroom", icon: Store, label: t("tabClientShowroom", "Storefront") },
                { id: "erp", icon: Layers, label: t("tabBoutiqueErp", "ERP Portal") },
                { id: "concierge", icon: MessageCircle, label: t("tabConciergeChat", "Live Chat") },
              ].map((tab) => {
                const TabIcon = tab.icon;
                const active = activeEcosystemTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveEcosystemTab(tab.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "99px",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      border: active ? "1px solid #0d1f19" : "1px solid #cbd5e1",
                      background: active ? "#0d1f19" : "#ffffff",
                      color: active ? "#ffffff" : "#475569",
                      cursor: "pointer",
                    }}
                  >
                    <TabIcon size={14} color={active ? "#fcd34d" : "#64748b"} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              background: "#ffffff",
              borderRadius: "18px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 12px 32px -12px rgba(13, 31, 25, 0.12)",
              overflow: "hidden",
            }}
          >
            {/* Browser Bar with Sample Mode Pills */}
            <div
              style={{
                background: "#0d1f19",
                padding: "10px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#ef4444" }} />
                <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#f59e0b" }} />
                <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#10b981" }} />
                <span style={{ marginLeft: "8px", fontSize: "12px", color: "rgba(255,255,255,0.7)", fontFamily: "monospace" }}>
                  /store/{activePreviewBiz ? activePreviewBiz.slug : showcaseSample.slug}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                {Object.entries(HERO_SHOWCASE_MODES).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHeroShowcaseKey(key)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "99px",
                      fontSize: "11px",
                      fontWeight: 600,
                      border: "1px solid",
                      borderColor: heroShowcaseKey === key ? "#fcd34d" : "rgba(255,255,255,0.14)",
                      background: heroShowcaseKey === key ? "rgba(252,211,77,0.16)" : "transparent",
                      color: heroShowcaseKey === key ? "#fcd34d" : "rgba(255,255,255,0.68)",
                      cursor: "pointer",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div key={`${activeEcosystemTab}-${heroShowcaseKey}`} className="luna-showcase-split luna-tab-panel">
              {/* Left Column: Context & Feature Summary */}
              <div style={{ padding: "clamp(20px, 4vw, 28px)", background: "#ffffff", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "16px" }}>
                {activeEcosystemTab === "showroom" && (
                  <>
                    <div>
                      <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#854d0e", letterSpacing: "0.08em" }}>
                        {activePreviewBiz?.category || showcaseSample.category}
                      </span>
                      <h3 style={{ fontFamily: "var(--display, serif)", fontSize: "24px", color: "#0d1f19", margin: "4px 0 8px" }}>
                        {t("showroomTabTitle", "Fast, Branded Online Storefront")}
                      </h3>
                      <p style={{ color: "#64748b", fontSize: "14px", lineHeight: 1.55, margin: "0 0 14px" }}>
                        {t("showroomTabDesc", "Replace messy PDFs with a filterable storefront showing photos, specs, variants, and transparent local pricing.")}
                      </p>
                    </div>

                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "14px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
                        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: "10px" }}>
                          <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "#0d1f19", color: "#fcd34d", display: "grid", placeItems: "center", flexShrink: 0 }}>
                            <ShoppingBag size={18} />
                          </div>
                          <div>
                            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>{showcaseSample.itemTitle}</div>
                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>{showcaseSample.itemSpec}</div>
                          </div>
                        </div>
                        <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "99px", background: "#fffbeb", border: "1px solid #fde68a", color: "#b45309" }}>
                          {showcaseSample.stockBadge}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "10px", borderTop: "1px solid #e2e8f0" }}>
                        <strong style={{ fontSize: "16px", color: "#18392f" }}>{showcaseSample.itemPrice}</strong>
                        <span style={{ padding: "5px 12px", borderRadius: "8px", fontSize: "12px", fontWeight: 700, color: "#ffffff", background: "#18392f" }}>
                          {t("reserveNow", "Reserve Item")}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {activeEcosystemTab === "erp" && (
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#854d0e", letterSpacing: "0.08em" }}>
                      {t("businessPortal", "OPERATIONS CONSOLE")}
                    </span>
                    <h3 style={{ fontFamily: "var(--display, serif)", fontSize: "24px", color: "#0f1a16", margin: "4px 0 8px" }}>
                      {t("erpTabTitle", "Complete Inventory & Operations ERP")}
                    </h3>
                    <p style={{ color: "#64748b", fontSize: "14px", lineHeight: 1.6, margin: "0 0 16px" }}>
                      {t("erpTabDesc", "Track SKU quantities, cost & margin valuations, size/storage variants, and incoming reservations without spreadsheets.")}
                    </p>
                    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "9px" }}>
                      <li style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "#334155" }}>
                        <CheckCircle2 size={15} color="#16a34a" /> {t("feature4Desc", "Automatic stock deduction & sold-out toggles")}
                      </li>
                      <li style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "#334155" }}>
                        <CheckCircle2 size={15} color="#16a34a" /> {t("feature3Desc", "Order & pickup pipeline with customer notes")}
                      </li>
                      <li style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "#334155" }}>
                        <CheckCircle2 size={15} color="#16a34a" /> {t("statIsolated", "100% private per-business database")}
                      </li>
                    </ul>
                  </div>
                )}

                {activeEcosystemTab === "concierge" && (
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#854d0e", letterSpacing: "0.08em" }}>
                      {t("chat", "DIRECT CUSTOMER CHAT")}
                    </span>
                    <h3 style={{ fontFamily: "var(--display, serif)", fontSize: "24px", color: "#0f1a16", margin: "4px 0 8px" }}>
                      {t("conciergeTabTitle", "Realtime 1-on-1 Customer Chat")}
                    </h3>
                    <p style={{ color: "#64748b", fontSize: "14px", lineHeight: 1.6, margin: "0 0 16px" }}>
                      {t("conciergeTabDesc", "Products attach automatically to chat threads so your staff immediately see which item, option, or price the customer is asking about.")}
                    </p>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#16a34a", marginBottom: "6px" }}>● {showcaseSample.storeName}</div>
                      <div style={{ background: "#0d1f19", color: "#ffffff", padding: "9px 12px", borderRadius: "10px", fontSize: "12.5px" }}>
                        {showcaseSample.chatMsg}
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", paddingTop: "8px", borderTop: "1px solid #f1f5f9" }}>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {["EN", "አማርኛ", "ትግርኛ", "Afaan Oromoo", "ETB", "USD"].map((tag) => (
                      <span key={tag} style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "99px", background: "#f1f5f9", color: "#18392f" }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  {activePreviewBiz && (
                    <Link
                      to={`/store/${activePreviewBiz.slug}`}
                      style={{ fontSize: "12.5px", color: "#18392f", fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                    >
                      {t("viewStore", "Preview Live Store")} <ExternalLink size={12} />
                    </Link>
                  )}
                </div>
              </div>

              {/* Right Column: Live ERP Portal Snapshot */}
              <div style={{ padding: "clamp(20px, 4vw, 28px)", background: "#0d1f19", color: "#ffffff", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <TrendingUp size={16} color="#fcd34d" />
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>Luna Business Portal</span>
                    </div>
                    <span style={{ fontSize: "11px", color: "#86efac", background: "rgba(22,163,74,0.18)", padding: "3px 9px", borderRadius: "99px", fontWeight: 700 }}>
                      Auto Stock Sync
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
                    <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: "10px", padding: "11px 13px" }}>
                      <span style={{ fontSize: "10.5px", color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>{t("planQuotaLabel", "Catalog Quota")}</span>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#fcd34d", marginTop: "2px" }}>18 / 200</div>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: "10px", padding: "11px 13px" }}>
                      <span style={{ fontSize: "10.5px", color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>{t("reservations", "Order Status")}</span>
                      <div style={{ fontSize: "18px", fontWeight: 800, color: "#ffffff", marginTop: "2px" }}>Confirmed</div>
                    </div>
                  </div>

                  <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "10px", padding: "11px 13px", marginBottom: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "3px" }}>
                      <strong>{showcaseSample.itemTitle}</strong>
                      <span style={{ color: "#86efac", fontWeight: 700 }}>{showcaseSample.stockTransition}</span>
                    </div>
                    <div style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.68)" }}>“{showcaseSample.orderNote}”</div>
                  </div>

                  <div style={{ background: "rgba(24,57,47,0.75)", border: "1px solid rgba(252,211,77,0.22)", borderRadius: "10px", padding: "10px 12px", display: "flex", alignItems: "flex-start", gap: "8px" }}>
                    <Zap size={14} color="#fcd34d" style={{ flexShrink: 0, marginTop: "2px" }} />
                    <div style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.88)", lineHeight: 1.45 }}>
                      {showcaseSample.chatMsg}
                    </div>
                  </div>
                </div>

                <div style={{ paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", color: "rgba(255,255,255,0.65)", flexWrap: "wrap", gap: "8px" }}>
                  <span>✓ {t("statIsolated", "100% Isolated Data")} · 0% Commission</span>
                  <Link to="/register-business" style={{ color: "#fcd34d", textDecoration: "none", fontWeight: 700 }}>
                    {t("startFreeTrial30", "Start 30-Day Free Trial")} →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. SIMPLE PRICING SECTION (#pricing) ── */}
        <section id="pricing" style={{ scrollMarginTop: "80px", marginBottom: "56px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "14px", marginBottom: "24px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#15803d", display: "block", marginBottom: "3px" }}>
                {t("pricingBadge", "First 30 Days Free · 0% Commission")}
              </span>
              <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3vw, 32px)", color: "#0d1f19", margin: 0, fontWeight: 600 }}>
                {t("pricingTitle", "Simple, Predictable Pricing")}
              </h2>
            </div>

            {/* Monthly / Annual Billing Toggle */}
            <div style={{ display: "inline-flex", alignItems: "center", background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "99px", padding: "4px", gap: "4px", boxShadow: "0 2px 8px rgba(15,23,42,0.05)" }}>
              <button
                type="button"
                onClick={() => setBillingPeriod("monthly")}
                style={{
                  padding: "7px 15px",
                  borderRadius: "99px",
                  border: "none",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  background: billingPeriod === "monthly" ? "#0d1f19" : "transparent",
                  color: billingPeriod === "monthly" ? "#ffffff" : "#475569",
                }}
              >
                {t("billingMonthly", "Monthly")}
              </button>
              <button
                type="button"
                onClick={() => setBillingPeriod("annual")}
                style={{
                  padding: "7px 15px",
                  borderRadius: "99px",
                  border: "none",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: billingPeriod === "annual" ? "#0d1f19" : "transparent",
                  color: billingPeriod === "annual" ? "#ffffff" : "#475569",
                }}
              >
                <span>{t("billingAnnual", "Annual")}</span>
                <span style={{ fontSize: "10.5px", fontWeight: 800, padding: "2px 7px", borderRadius: "99px", background: "#fcd34d", color: "#0d1f19" }}>
                  2 Months Free
                </span>
              </button>
            </div>
          </div>

          <div className="luna-pricing-grid">
            {PACKAGES.map((pkg) => {
              const isPopular = pkg.popular;
              const isAnnual = billingPeriod === "annual";
              const displayPrice = isAnnual ? pkg.annualPrice : pkg.price;
              const savings = pkg.price * 12 - pkg.annualPrice;
              return (
                <div key={`${pkg.id}-${billingPeriod}`} className={`luna-pricing-card luna-tab-panel ${isPopular ? "popular" : ""}`} style={{ padding: "24px 22px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px" }}>
                      <h3 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: isPopular ? "#ffffff" : "#0f172a" }}>
                        {pkg.name}
                      </h3>
                      {isPopular && (
                        <span style={{ fontSize: "10.5px", fontWeight: 800, padding: "3px 9px", borderRadius: "99px", background: "#fcd34d", color: "#0d1f19", textTransform: "uppercase" }}>
                          {t("mostPopular", "Most Popular")}
                        </span>
                      )}
                    </div>

                    <p style={{ margin: "0 0 16px", fontSize: "13px", lineHeight: 1.45, color: isPopular ? "rgba(255,255,255,0.75)" : "#64748b" }}>
                      {pkg.tagline}
                    </p>

                    <div style={{ marginBottom: "16px", paddingBottom: "16px", borderBottom: isPopular ? "1px solid rgba(255,255,255,0.12)" : "1px solid #f1f5f9" }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                        <span style={{ fontSize: "30px", fontWeight: 800, color: isPopular ? "#fcd34d" : "#0d1f19", fontVariantNumeric: "tabular-nums" }}>
                          {money(displayPrice, pkg.currency)}
                        </span>
                        <span style={{ fontSize: "12.5px", color: isPopular ? "rgba(255,255,255,0.65)" : "#64748b" }}>
                          / {isAnnual ? t("year", "year") : t("month", pkg.billingCycle)}
                        </span>
                      </div>
                      {isAnnual ? (
                        <div style={{ marginTop: "4px", fontSize: "11.5px", fontWeight: 700, color: isPopular ? "#86efac" : "#15803d" }}>
                          Save {money(savings, pkg.currency)}/yr · {money(Math.round(pkg.annualPrice / 12), pkg.currency)}/mo equiv
                        </div>
                      ) : (
                        <div style={{ marginTop: "4px", fontSize: "11.5px", color: isPopular ? "rgba(255,255,255,0.6)" : "#64748b" }}>
                          Or {money(pkg.annualPrice, pkg.currency)}/yr (2 months free)
                        </div>
                      )}
                    </div>

                    <ul style={{ listStyle: "none", padding: 0, margin: "0 0 22px", display: "flex", flexDirection: "column", gap: "9px" }}>
                      {pkg.features.map((feat) => (
                        <li key={feat} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13px", color: isPopular ? "rgba(255,255,255,0.9)" : "#334155", lineHeight: 1.4 }}>
                          <CheckCircle2 size={15} color={isPopular ? "#86efac" : "#16a34a"} style={{ flexShrink: 0, marginTop: "2px" }} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={`/register-business?plan=${pkg.id}&billing=${billingPeriod}`}
                    className="btn"
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "11px 16px",
                      borderRadius: "10px",
                      fontSize: "13.5px",
                      fontWeight: 700,
                      background: isPopular ? "#fcd34d" : "#0d1f19",
                      borderColor: isPopular ? "#fcd34d" : "#0d1f19",
                      color: isPopular ? "#0d1f19" : "#ffffff",
                      boxSizing: "border-box",
                    }}
                  >
                    {t("startFreeTrial30", "Start 30-Day Free Trial")} <ArrowRight size={14} />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── 5. HOW LUNA WORKS IN 4 STEPS (#how-it-works) ── */}
        <section id="how-it-works" style={{ scrollMarginTop: "80px", marginBottom: "56px" }}>
          <div style={{ marginBottom: "20px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#854d0e", display: "block", marginBottom: "3px" }}>
              {t("simpleOnboarding", "Simple Onboarding")}
            </span>
            <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3vw, 30px)", color: "#0d1f19", margin: 0, fontWeight: 600 }}>
              {t("howItWorks", "How Luna Works in 4 Steps")}
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
            {howItWorksSteps.map((step) => (
              <div
                key={step.number}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "16px",
                  padding: "22px 18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "#0d1f19",
                    color: "#fcd34d",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "16px",
                    fontWeight: 800,
                  }}
                >
                  {step.number}
                </div>
                <h3 style={{ fontSize: "15.5px", fontWeight: 700, color: "#0f172a", margin: 0 }}>{step.title}</h3>
                <p style={{ fontSize: "13px", color: "#64748b", lineHeight: 1.55, margin: 0 }}>{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 6. COMPARISON + FAQ ── */}
        <section style={{ marginBottom: "56px" }}>
          <div className="luna-comparison-grid" style={{ marginBottom: "40px" }}>
            <div className="luna-comparison-card bad" style={{ padding: "24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, background: "#fee2e2", color: "#991b1b", padding: "3px 10px", borderRadius: "99px", textTransform: "uppercase" }}>
                  {t("theOldWay", "The Old Way")}
                </span>
                <strong style={{ fontSize: "15px", color: "#1e293b" }}>Instagram &amp; Telegram DMs</strong>
              </div>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  "Customer inquiries get buried under missed messages",
                  "Manually repeating prices, specs, and stock details",
                  "Accidental double-booking or selling out-of-stock items",
                  "Scattered order notes and zero inventory tracking",
                ].map((item, idx) => (
                  <li key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13px", color: "#64748b" }}>
                    <X size={15} color="#ef4444" style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="luna-comparison-card good" style={{ padding: "24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, background: "rgba(252,211,77,0.2)", color: "#fcd34d", padding: "3px 10px", borderRadius: "99px", textTransform: "uppercase" }}>
                  {t("theLunaWay", "The Luna Standard")}
                </span>
                <strong style={{ fontSize: "15px", color: "#ffffff" }}>Dedicated Small Business OS</strong>
              </div>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  "Shareable online store link (/store/your-brand) for your bio",
                  "Structured order & booking pipeline with customer notes",
                  "Real-time inventory tracking with automatic stock sync",
                  "Direct customer chat with auto-attached product cards",
                ].map((item, idx) => (
                  <li key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13px", color: "rgba(255,255,255,0.88)" }}>
                    <CheckCircle2 size={15} color="#86efac" style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Compact FAQ Accordion */}
          <div style={{ maxWidth: "880px", margin: "0 auto" }}>
            <div style={{ textAlign: "center", marginBottom: "22px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#854d0e" }}>
                {t("faqEyebrow", "Frequently Answered")}
              </span>
              <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3vw, 30px)", color: "#0d1f19", margin: "4px 0 0", fontWeight: 600 }}>
                {t("faqTitle", "Questions About Luna")}
              </h2>
            </div>

            <div className="luna-faq-grid">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={idx} className={`luna-faq-card ${isOpen ? "open" : ""}`}>
                    <button
                      type="button"
                      className="luna-faq-trigger"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        size={17}
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s ease",
                          color: isOpen ? "#18392f" : "#94a3b8",
                          flexShrink: 0,
                        }}
                      />
                    </button>
                    {isOpen && <div className="luna-faq-answer">{faq.a}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 7. STORE STORY-STYLE CTA CARD (mirrors StoreHome bottom card) ── */}
        <section
          style={{
            background: "linear-gradient(135deg, #0d1f19 0%, #18392f 100%)",
            borderRadius: "20px",
            padding: "clamp(28px, 5vw, 48px)",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "24px",
            boxShadow: "0 20px 44px -16px rgba(13, 31, 25, 0.35)",
          }}
        >
          <div style={{ maxWidth: "600px" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "rgba(252, 211, 77, 0.16)",
                color: "#fcd34d",
                padding: "4px 12px",
                borderRadius: "99px",
                fontSize: "11px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: "10px",
              }}
            >
              <BadgeCheck size={13} /> {t("elevateYourBrand", "30 Days Free · Zero Commission")}
            </span>
            <h2 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(24px, 3.5vw, 34px)", margin: "0 0 8px", fontWeight: 600 }}>
              {t("platformCtaTitle", "Ready to launch your business online with Luna?")}
            </h2>
            <p style={{ color: "rgba(255,255,255,0.78)", fontSize: "14.5px", lineHeight: 1.55, margin: 0 }}>
              {t("platformCtaDesc", "Keep 100% of your sales and full ownership of your customer relationships.")}
            </p>
          </div>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <Link
              to="/register-business"
              style={{
                background: "#fcd34d",
                color: "#0d1f19",
                padding: "13px 24px",
                borderRadius: "11px",
                fontWeight: 800,
                fontSize: "14.5px",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                textDecoration: "none",
              }}
            >
              {t("getStartedNow", "Get Started Free")} <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </div>

      {/* ── EDITORIAL FOOTER ── */}
      <footer
        className="platform-site-footer"
        style={{
          background: "linear-gradient(180deg, #0d221c 0%, #06120e 100%)",
          color: "#ffffff",
          borderTop: "1px solid rgba(168, 135, 79, 0.25)",
          padding: "52px clamp(16px, 6vw, 80px) 28px",
        }}
      >
        <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "36px",
              paddingBottom: "38px",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "9px",
                    background: "rgba(252, 211, 77, 0.14)",
                    border: "1px solid rgba(252, 211, 77, 0.35)",
                    display: "grid",
                    placeItems: "center",
                    color: "#fcd34d",
                  }}
                >
                  <Sparkles size={16} />
                </div>
                <span style={{ fontFamily: "var(--display, serif)", fontSize: "24px", fontWeight: 700, color: "#fff" }}>
                  Luna
                </span>
              </div>
              <p style={{ color: "rgba(255, 255, 255, 0.72)", fontSize: "13.5px", lineHeight: 1.6, margin: 0 }}>
                {t("platformFooterTagline", "All-in-one online storefront, inventory ERP, and live customer chat network built for small businesses.")}
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: "11.5px", letterSpacing: "0.14em", textTransform: "uppercase", color: "#a8874f", fontWeight: 700, margin: "0 0 14px" }}>
                {t("platformHome", "Platform")}
              </h4>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px", fontSize: "13.5px" }}>
                <li><a href="#directory" style={{ color: "rgba(255,255,255,0.8)", textDecoration: "none" }}>{t("discoverAteliers", "Explore Businesses")}</a></li>
                <li><a href="#industries" style={{ color: "rgba(255,255,255,0.8)", textDecoration: "none" }}>{t("industries", "Industries")}</a></li>
                <li><a href="#features" style={{ color: "rgba(255,255,255,0.8)", textDecoration: "none" }}>{t("features", "Features")}</a></li>
                <li><a href="#pricing" style={{ color: "rgba(255,255,255,0.8)", textDecoration: "none" }}>{t("pricing", "Pricing & Plans")}</a></li>
              </ul>
            </div>

            <div>
              <h4 style={{ fontSize: "11.5px", letterSpacing: "0.14em", textTransform: "uppercase", color: "#a8874f", fontWeight: 700, margin: "0 0 14px" }}>
                {t("quickActions", "Quick Access")}
              </h4>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px", fontSize: "13.5px" }}>
                <li><Link to="/register-business" style={{ color: "#fcd34d", fontWeight: 600, textDecoration: "none" }}>{t("registerBoutique", "Register Your Business →")}</Link></li>
                <li><Link to="/login" style={{ color: "rgba(255,255,255,0.8)", textDecoration: "none" }}>{t("signIn", "Sign In to Account")}</Link></li>
                <li><span style={{ color: "rgba(255,255,255,0.65)" }}>{t("builtForEthiopia", "EN · አማርኛ · ትግርኛ")}</span></li>
              </ul>
            </div>
          </div>

          <div style={{ paddingTop: "20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", fontSize: "12.5px", color: "rgba(255, 255, 255, 0.5)" }}>
            <div>© {new Date().getFullYear()} Luna. {t("allRightsReserved", "All rights reserved.")}</div>
            <div style={{ color: "#a8874f" }}>{t("statZeroTaxVal", "0% Commission")} · {t("statIsolated", "Private Business Data")}</div>
          </div>
        </div>
      </footer>

      {/* Platform AI Guide */}
      <FloatingAiWidget
        buttonLabel={t("aiAskAssistantBtn", "Ask Luna AI")}
        title="Luna · AI Guide"
        subtitle={t("aiPlatformSub", "Plans, setup & business questions")}
        welcomeTitle={t("aiPlatformWelcome", "Hi! Want to launch a store or find a business on Luna?")}
        welcomeDesc={t(
          "aiPlatformWelcomeDesc",
          "Ask about pricing plans, the 30-day free trial, supported industries, or active stores — in English, አማርኛ, ትግርኛ, or Afaan Oromoo."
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
            label: t("industries", "Supported Industries"),
            to: "/platform#industries",
            keywords: ["industry", "industries", "category", "electronics", "salon", "beauty", "food", "furniture", "service"],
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
