import { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Search,
  X,
  Package,
  AlertTriangle,
  Lock,
  Sparkles,
  LayoutGrid,
  List,
  SlidersHorizontal,
} from "lucide-react";
import { useTenant } from "../../context/TenantContext";
import { useTenantProducts } from "../../hooks/useTenantProducts";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { CATEGORIES, money } from "../../config";
import { getBusinessEntitlements } from "../../utils/trialHelper";
import { generateProductCopy, isAiConfigured } from "../../utils/aiClient";
import ConfirmDialog from "../../components/ConfirmDialog";

const BLANK_FORM = {
  title: "",
  brand: "",
  price: "",
  costPrice: "",
  stockQuantity: "1",
  sku: "",
  category: CATEGORIES[0],
  sizes: "",
  description: "",
  urls: "",
  isNew: true,
  soldOut: false,
  published: true,
  editingId: "",
};

const fieldLabelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "12.5px",
  fontWeight: 600,
  color: "#334155",
};

export default function PortalProducts() {
  const { business, slug } = useTenant();
  const { items: products, loading, error, addProduct, updateProduct, deleteProduct } = useTenantProducts({ publishedOnly: false });
  const { show } = useToast();
  const { t, lang } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const entitlements = getBusinessEntitlements(business);
  const atProductLimit = Number.isFinite(entitlements.productLimit) && products.length >= entitlements.productLimit;
  const canAddNewProduct = entitlements.hasStoreAccess && !atProductLimit;

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);
  const [customCategory, setCustomCategory] = useState(false);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Store-style unified toolbar controls
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortBy, setSortBy] = useState("featured");
  const [viewMode, setViewMode] = useState("cards");

  useEffect(() => {
    const paramQ = searchParams.get("search") || "";
    if (paramQ) setSearchTerm(paramQ);
  }, [searchParams]);

  const set = (key) => (e) => {
    setForm((current) => ({
      ...current,
      [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  };

  const handleEdit = (product) => {
    const prodCategory = product.category || CATEGORIES[0];
    setCustomCategory(!CATEGORIES.includes(prodCategory));
    setForm({
      title: product.title,
      brand: product.brand || "",
      price: product.price || "",
      costPrice: product.costPrice || "",
      stockQuantity: product.stockQuantity || "1",
      sku: product.sku || "",
      category: prodCategory,
      sizes: (product.sizes || []).join(", "),
      description: product.description || "",
      urls: (product.images || []).join("\n"),
      isNew: !!product.isNew,
      soldOut: !!product.soldOut,
      published: product.published !== false,
      editingId: product.id,
    });
    setFormOpen(true);
    const scroller = document.querySelector(".portal-scroll-area");
    if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setForm(BLANK_FORM);
    setCustomCategory(false);
    setFiles([]);
    setFormError("");
    setFormOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");

    try {
      await addProduct(form, files);
      show(form.editingId ? "Product updated successfully." : "Product posted to storefront.");
      resetForm();
    } catch (err) {
      setFormError(err.message || "Failed to save product.");
    } finally {
      setBusy(false);
    }
  };

  const handleAiFill = async () => {
    if (!form.title.trim()) {
      show(t("aiEnterTitleFirst", "Enter a product or item title first so AI can write the details."), "error");
      return;
    }
    setAiBusy(true);
    setFormError("");
    try {
      const langName =
        lang === "am"
          ? "Amharic"
          : lang === "ti"
          ? "Tigrigna"
          : lang === "om"
          ? "Afaan Oromoo"
          : "English";
      const result = await generateProductCopy({
        title: form.title.trim(),
        brand: form.brand.trim(),
        category: form.category,
        currency: business?.currency || "ETB",
        categories: CATEGORIES,
        language: langName,
      });

      setForm((cur) => ({
        ...cur,
        description: result.description || cur.description,
        sizes: !cur.sizes.trim() && result.sizes ? result.sizes : cur.sizes,
        category: !customCategory && result.category && CATEGORIES.includes(result.category) ? result.category : cur.category,
      }));
      show(t("aiCatalogFilled", "AI generated description & details — review before saving."));
    } catch (err) {
      show(err?.message || t("aiRequestError", "Could not generate AI suggestions."), "error");
    } finally {
      setAiBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(deleteTarget.id);
      show("Product deleted.");
      setDeleteTarget(null);
    } catch (err) {
      show(err.message || "Could not delete product.", "error");
    }
  };

  const availableCategories = useMemo(() => {
    const cats = new Set();
    products.forEach((p) => {
      if (p.category && typeof p.category === "string" && p.category.trim()) {
        cats.add(p.category.trim());
      }
    });
    return Array.from(cats);
  }, [products]);

  const statusCounts = useMemo(() => {
    return {
      all: products.length,
      visible: products.filter((p) => p.published !== false).length,
      hidden: products.filter((p) => p.published === false).length,
      soldout: products.filter((p) => p.soldOut).length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (statusFilter === "visible" && p.published === false) return false;
      if (statusFilter === "hidden" && p.published !== false) return false;
      if (statusFilter === "soldout" && !p.soldOut) return false;
      if (categoryFilter !== "All" && p.category !== categoryFilter) return false;
      if (!needle) return true;
      return `${p.title} ${p.brand || ""} ${p.sku || ""} ${p.category || ""}`.toLowerCase().includes(needle);
    });

    if (sortBy === "price_asc") return [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sortBy === "price_desc") return [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    if (sortBy === "stock_low") return [...list].sort((a, b) => Number(a.stockQuantity || 0) - Number(b.stockQuantity || 0));
    return list;
  }, [products, searchTerm, statusFilter, categoryFilter, sortBy]);

  const showForm = (formOpen || (!loading && products.length === 0)) && (Boolean(form.editingId) || canAddNewProduct);

  const usagePercent = Number.isFinite(entitlements.productLimit)
    ? Math.min(100, Math.round((products.length / Math.max(1, entitlements.productLimit)) * 100))
    : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Page Header */}
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="eyebrow">{t("inventoryERP", "Inventory ERP")}</span>
          <h1>{t("productsAndCatalog", "Products & Catalog")}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t("manageShowroomPieces", "Manage catalog items, SKUs, inventory stock, and pricing.")}
          </p>
        </div>

        <button
          type="button"
          className={showForm && !form.editingId ? "btn ghost" : "btn"}
          disabled={!showForm && !canAddNewProduct}
          onClick={() => {
            if (showForm) {
              resetForm();
            } else if (canAddNewProduct) {
              setForm(BLANK_FORM);
              setCustomCategory(false);
              setFormOpen(true);
            }
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "10px 18px",
            borderRadius: "10px",
            fontSize: "13.5px",
            fontWeight: 700,
            opacity: !showForm && !canAddNewProduct ? 0.55 : 1,
            cursor: !showForm && !canAddNewProduct ? "not-allowed" : "pointer",
          }}
        >
          {showForm ? <X size={16} /> : !canAddNewProduct ? <Lock size={16} /> : <Plus size={16} />}
          <span>
            {showForm
              ? t("close", "Close Form")
              : !entitlements.hasStoreAccess
              ? t("trialEndedLocked", "Subscription Required")
              : atProductLimit
              ? t("planLimitReachedShort", "Plan Limit Reached")
              : t("addNewShowroomPiece", "Add New Product")}
          </span>
        </button>
      </div>

      {/* Plan Quota & Trial Access Bar */}
      <div
        className="portal-card"
        style={{
          padding: "14px 18px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "14px",
          background: !entitlements.hasStoreAccess || atProductLimit ? "#fffbeb" : "#ffffff",
          borderColor: !entitlements.hasStoreAccess ? "#fecaca" : atProductLimit ? "#fde68a" : "#e2e8f0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: "1 1 280px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: !entitlements.hasStoreAccess ? "#fee2e2" : atProductLimit ? "#fef3c7" : "#f1f5f9",
              color: !entitlements.hasStoreAccess ? "#dc2626" : atProductLimit ? "#d97706" : "#18392f",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            {!entitlements.hasStoreAccess || atProductLimit ? <AlertTriangle size={18} /> : <Package size={18} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>
                {entitlements.pkg.name} {t("planQuotaLabel", "Plan Quota")}:{" "}
                {Number.isFinite(entitlements.productLimit)
                  ? `${products.length} / ${entitlements.productLimit} ${t("itemsLabel", "items")}`
                  : `${products.length} / ${t("unlimited", "Unlimited")}`}
              </strong>
              {!entitlements.hasStoreAccess && (
                <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "99px", background: "#fee2e2", color: "#b91c1c" }}>
                  {entitlements.isOverdue ? t("overdueStatus", "Overdue") : t("trialExpiredLabel", "Trial Ended")}
                </span>
              )}
            </div>
            {Number.isFinite(entitlements.productLimit) && (
              <div style={{ marginTop: "6px", width: "100%", maxWidth: "280px", height: "6px", borderRadius: "99px", background: "#e2e8f0", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${usagePercent}%`,
                    height: "100%",
                    background: atProductLimit ? "#d97706" : usagePercent >= 80 ? "#f59e0b" : "#18392f",
                    borderRadius: "99px",
                    transition: "width 0.25s ease",
                  }}
                />
              </div>
            )}
            {(!entitlements.hasStoreAccess || atProductLimit) && (
              <p style={{ margin: "6px 0 0", fontSize: "12.5px", color: !entitlements.hasStoreAccess ? "#991b1b" : "#92400e" }}>
                {!entitlements.hasStoreAccess
                  ? t("trialLockedAddDesc", "Your 30-day free trial has ended or payment is overdue. You can still edit existing items, or activate your plan to publish new ones.")
                  : t("planLimitAddDesc", "You have reached your plan's catalog limit. Upgrade your plan in Billing to add more items.")}
              </p>
            )}
          </div>
        </div>

        <Link
          to={`/portal/${slug}/subscription`}
          className="btn ghost"
          style={{
            padding: "8px 14px",
            borderRadius: "9px",
            fontSize: "12.5px",
            fontWeight: 700,
            background: "#ffffff",
            borderColor: !entitlements.hasStoreAccess || atProductLimit ? "#d97706" : "#cbd5e1",
            color: !entitlements.hasStoreAccess ? "#b91c1c" : atProductLimit ? "#b45309" : "#18392f",
            whiteSpace: "nowrap",
          }}
        >
          {!entitlements.hasStoreAccess
            ? t("activatePlanCta", "Activate Plan")
            : atProductLimit
            ? t("upgradePlanCta", "Upgrade Plan")
            : t("managePlanCta", "Manage Plan")}
        </Link>
      </div>

      {/* Collapsible Product Form Card */}
      {showForm && (
        <form className="portal-card" onSubmit={handleSubmit} style={{ padding: "22px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "12px", borderBottom: "1px solid #f1f5f9" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#0f172a" }}>
                {form.editingId ? t("editProduct", "Edit Product") : t("addNewShowroomPiece", "Add New Product or Item")}
              </h2>
              <span style={{ fontSize: "12px", color: "#64748b" }}>
                Enter pricing, stock, options, and photos to publish on your storefront.
              </span>
            </div>
            {form.editingId && (
              <button type="button" className="link" onClick={resetForm} style={{ fontSize: "13px", fontWeight: 600 }}>
                {t("cancelEdit", "Cancel Edit")}
              </button>
            )}
          </div>

          <div className="portal-form-grid-3">
            <label style={fieldLabelStyle}>
              <span>{t("productTitle", "Product / Item Title")} *</span>
              <input className="portal-input" value={form.title} onChange={set("title")} placeholder="e.g. iPhone 15 Pro, Linen Shirt, Hair Serum" required />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("designerBrand", "Brand / Maker")}</span>
              <input className="portal-input" value={form.brand} onChange={set("brand")} placeholder="e.g. Apple, Samsung, Local Studio" />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("category", "Category")}</span>
              <select
                className="portal-input"
                value={customCategory ? "__custom__" : form.category}
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setCustomCategory(true);
                    setForm((cur) => ({ ...cur, category: "" }));
                  } else {
                    setCustomCategory(false);
                    setForm((cur) => ({ ...cur, category: e.target.value }));
                  }
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">+ Custom Category…</option>
              </select>
              {customCategory && (
                <input
                  className="portal-input"
                  value={form.category}
                  onChange={set("category")}
                  placeholder="Enter custom category (e.g. Laptops, Cakes)"
                  required
                />
              )}
            </label>
          </div>

          <div className="portal-form-grid-4">
            <label style={fieldLabelStyle}>
              <span>{t("retailPrice", "Retail Price")} ({business?.currency || "ETB"}) *</span>
              <input className="portal-input" type="number" min="0" value={form.price} onChange={set("price")} required />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("costPrice", "Cost Price")} ({business?.currency || "ETB"})</span>
              <input className="portal-input" type="number" min="0" value={form.costPrice} onChange={set("costPrice")} placeholder="Internal ERP cost" />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("stockQuantity", "Stock Quantity")} *</span>
              <input className="portal-input" type="number" min="0" value={form.stockQuantity} onChange={set("stockQuantity")} required />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("skuCode", "SKU Code")}</span>
              <input className="portal-input" value={form.sku} onChange={set("sku")} placeholder="e.g. SKU-204" />
            </label>
          </div>

          <label style={fieldLabelStyle}>
            <span>{t("sizesCommaSeparated", "Options / Variants (comma separated — optional)")}</span>
            <input className="portal-input" value={form.sizes} onChange={set("sizes")} placeholder="e.g. 128GB, 256GB or Black, Silver or S, M, L" />
          </label>

          <label style={fieldLabelStyle}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <span>{t("editorialDescription", "Description & Specifications")}</span>
              {isAiConfigured() && (
                <button
                  type="button"
                  onClick={handleAiFill}
                  disabled={aiBusy}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border: "1px solid rgba(24,57,47,0.22)",
                    background: "rgba(24,57,47,0.06)",
                    color: "#18392f",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: aiBusy ? "wait" : "pointer",
                  }}
                >
                  <Sparkles size={13} color="#d97706" />
                  <span>{aiBusy ? t("aiGenerating", "Generating…") : t("aiAutoFillBtn", "Auto-Fill with AI")}</span>
                </button>
              )}
            </div>
            <textarea className="portal-input" rows="3" value={form.description} onChange={set("description")} placeholder="Describe key specs, condition, warranty, materials, or service details…" />
          </label>

          <div className="portal-form-grid-2">
            <label style={fieldLabelStyle}>
              <span>{t("uploadPhotos", "Upload Photos")}</span>
              <input className="portal-input" type="file" accept="image/*" multiple onChange={(e) => setFiles([...e.target.files])} style={{ padding: "8px 10px" }} />
            </label>
            <label style={fieldLabelStyle}>
              <span>{t("orImageUrls", "Or Image URLs (one per line)")}</span>
              <textarea className="portal-input" rows="2" value={form.urls} onChange={set("urls")} placeholder="https://images.unsplash.com/…" />
            </label>
          </div>

          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", padding: "12px 16px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
              <input type="checkbox" checked={form.isNew} onChange={set("isNew")} />
              <span>{t("showInJustArrived", 'Show in "New Arrivals"')}</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
              <input type="checkbox" checked={form.published} onChange={set("published")} />
              <span>{t("visibleInPublicStorefront", "Visible in Public Storefront")}</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
              <input type="checkbox" checked={form.soldOut} onChange={set("soldOut")} />
              <span>{t("markAsSoldOut", "Mark as Sold Out")}</span>
            </label>
          </div>

          {formError && (
            <p style={{ margin: 0, padding: "10px 14px", borderRadius: "8px", background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", fontSize: "13px" }} role="alert">
              {formError}
            </p>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            {products.length > 0 && (
              <button type="button" className="btn ghost" onClick={resetForm} style={{ borderRadius: "10px", padding: "10px 18px" }}>
                {t("cancel", "Cancel")}
              </button>
            )}
            <button className="btn" type="submit" disabled={busy} style={{ borderRadius: "10px", padding: "10px 24px", fontWeight: 700 }}>
              {busy ? t("saving", "Saving…") : form.editingId ? t("saveChanges", "Save Changes") : t("postProduct", "Post Product")}
            </button>
          </div>
        </form>
      )}

      {/* ── STORE-STYLE UNIFIED FILTER, SEARCH & VIEW TOOLBAR ── */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "14px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          boxShadow: "0 4px 16px -6px rgba(15, 23, 42, 0.05)",
        }}
      >
        {/* Row 1: Status & Category Filter Pills */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            {[
              { id: "all", label: t("all", "All") },
              { id: "visible", label: t("visibleLabel", "Visible") },
              { id: "hidden", label: t("hiddenLabel", "Hidden") },
              { id: "soldout", label: t("soldOutBadge", "Sold Out") },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  style={{
                    padding: "6px 13px",
                    borderRadius: "99px",
                    fontSize: "12.5px",
                    fontWeight: active ? 700 : 500,
                    border: active ? "1px solid #18392f" : "1px solid #e2e8f0",
                    background: active ? "#18392f" : "#f8fafc",
                    color: active ? "#ffffff" : "#475569",
                    cursor: "pointer",
                  }}
                >
                  {tab.label} ({statusCounts[tab.id] ?? 0})
                </button>
              );
            })}

            {availableCategories.length > 1 && (
              <>
                <span style={{ color: "#cbd5e1", padding: "0 4px" }}>|</span>
                {["All", ...availableCategories].map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategoryFilter(c)}
                      style={{
                        padding: "5px 11px",
                        borderRadius: "99px",
                        fontSize: "12px",
                        fontWeight: active ? 700 : 500,
                        border: active ? "1px solid #854d0e" : "1px solid #e2e8f0",
                        background: active ? "#fffbeb" : "#ffffff",
                        color: active ? "#854d0e" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {c === "All" ? t("allCategories", "All Categories") : c}
                    </button>
                  );
                })}
              </>
            )}
          </div>

          <span style={{ fontSize: "12.5px", color: "#64748b", fontWeight: 600 }}>
            {filteredProducts.length} / {products.length} {t("itemsLabel", "items")}
          </span>
        </div>

        {/* Row 2: Search, Sort & Grid/Table Toggle */}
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
          <div style={{ position: "relative", minWidth: 0, flex: "1 1 220px", maxWidth: "360px" }}>
            <Search size={14} color="#94a3b8" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }} />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (searchParams.get("search")) setSearchParams({});
              }}
              placeholder={t("searchCatalogPlaceholder", "Search title, SKU, brand…")}
              style={{
                width: "100%",
                padding: "8px 28px 8px 32px",
                borderRadius: "9px",
                border: "1px solid #cbd5e1",
                fontSize: "13px",
                background: "#f8fafc",
                boxSizing: "border-box",
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSearchParams({});
                }}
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
                aria-label="Sort inventory"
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
                <option value="stock_low">{t("sortStockLow", "Stock: Lowest First")}</option>
              </select>
            </div>

            <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "9px" }}>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                title="Card grid view"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "5px 10px",
                  borderRadius: "7px",
                  border: "none",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: viewMode === "cards" ? "#ffffff" : "transparent",
                  color: viewMode === "cards" ? "#0f172a" : "#64748b",
                  cursor: "pointer",
                }}
              >
                <LayoutGrid size={13} /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Table view"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "5px 10px",
                  borderRadius: "7px",
                  border: "none",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: viewMode === "table" ? "#ffffff" : "transparent",
                  color: viewMode === "table" ? "#0f172a" : "#64748b",
                  cursor: "pointer",
                }}
              >
                <List size={13} /> Table
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory Display */}
      {loading && (
        <div className="store-catalog-grid" aria-label="Loading products">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="portal-card" style={{ overflow: "hidden" }}>
              <div className="luna-skeleton" style={{ aspectRatio: "4 / 3", borderRadius: 0 }} />
              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div className="luna-skeleton" style={{ height: "14px", width: "70%" }} />
                <div className="luna-skeleton" style={{ height: "12px", width: "40%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {error && <p className="error" role="alert" style={{ padding: "14px 18px" }}>{error}</p>}

      {!loading && filteredProducts.length === 0 ? (
        <div className="portal-card" style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
          <Package size={36} color="#cbd5e1" style={{ margin: "0 auto 10px" }} />
          <p style={{ margin: "0 0 4px", fontWeight: 600, color: "#334155" }}>No matching products found.</p>
          <span style={{ fontSize: "13px" }}>
            {products.length === 0 ? "Use the form above to add your first product or item." : "Try clearing your search or filter."}
          </span>
        </div>
      ) : viewMode === "cards" ? (
        /* Visual Store-Style Product Management Grid */
        <div className="store-catalog-grid">
          {filteredProducts.map((p) => {
            const margin = p.costPrice && p.price ? Math.round(((p.price - p.costPrice) / p.price) * 100) : null;
            const isLowStock = Number(p.stockQuantity) <= 2;

            return (
              <article
                key={p.id}
                className="portal-card"
                style={{ overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "space-between" }}
              >
                <div>
                  <div style={{ position: "relative", aspectRatio: "4 / 3", background: "#f1f5f9", overflow: "hidden" }}>
                    {p.images?.[0] ? (
                      <img src={p.images[0]} alt={p.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#94a3b8" }}>
                        <Package size={32} />
                      </div>
                    )}

                    <div style={{ position: "absolute", top: "10px", left: "10px", display: "flex", gap: "5px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "10.5px",
                          fontWeight: 700,
                          padding: "3px 8px",
                          borderRadius: "99px",
                          background: p.published !== false ? "rgba(22,163,74,0.92)" : "rgba(71,85,105,0.92)",
                          color: "#ffffff",
                        }}
                      >
                        {p.published !== false ? "Visible" : "Hidden"}
                      </span>
                      {p.soldOut && (
                        <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "3px 8px", borderRadius: "99px", background: "#dc2626", color: "#ffffff" }}>
                          {t("soldOutBadge", "Sold Out")}
                        </span>
                      )}
                    </div>

                    <span
                      style={{
                        position: "absolute",
                        bottom: "10px",
                        right: "10px",
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: "99px",
                        background: isLowStock ? "#fef3c7" : "rgba(15,23,42,0.8)",
                        color: isLowStock ? "#b45309" : "#ffffff",
                      }}
                    >
                      {p.stockQuantity || 0} {t("inStock", "in stock")}
                    </span>
                  </div>

                  <div style={{ padding: "14px 16px 10px" }}>
                    <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#854d0e", letterSpacing: "0.05em" }}>
                      {p.category || "Item"} {p.sku ? `· ${p.sku}` : ""}
                    </span>
                    <h3 style={{ margin: "3px 0 4px", fontSize: "15.5px", fontWeight: 700, color: "#0f172a", lineHeight: 1.3 }}>
                      {p.title}
                    </h3>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "16px", color: "#18392f" }}>{money(p.price, business?.currency)}</strong>
                      {margin !== null && (
                        <span style={{ fontSize: "11.5px", color: "#15803d", fontWeight: 600 }}>{margin}% margin</span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: "10px 14px 14px",
                    borderTop: "1px solid #f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "6px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", gap: "5px" }}>
                    <button
                      type="button"
                      className={`toggle-pill ${p.published !== false ? "on" : "off"}`}
                      onClick={() => updateProduct(p.id, { published: p.published === false })}
                      title="Toggle public visibility"
                    >
                      {p.published !== false ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button
                      type="button"
                      className={`toggle-pill ${p.soldOut ? "sold" : ""}`}
                      onClick={() => updateProduct(p.id, { soldOut: !p.soldOut })}
                      title="Toggle sold out"
                    >
                      {p.soldOut ? "Sold Out" : "Available"}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => handleEdit(p)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        color: "#0f172a",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <Edit size={12} /> {t("edit", "Edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      title={t("delete", "Delete")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "28px",
                        height: "28px",
                        borderRadius: "7px",
                        border: "1px solid #fecaca",
                        background: "#fef2f2",
                        color: "#dc2626",
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Dense Table View */
        <div className="portal-card" style={{ overflow: "hidden" }}>
          <div className="inventory-table-wrap">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>{t("products", "Product")}</th>
                  <th>{t("skuCode", "SKU")}</th>
                  <th>{t("inventory", "Stock")}</th>
                  <th>{t("retailPrice", "Retail Price")}</th>
                  <th>Cost / Margin</th>
                  <th>{t("status", "Storefront Status")}</th>
                  <th style={{ textAlign: "right" }}>{t("actionsCol", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const margin = p.costPrice && p.price ? Math.round(((p.price - p.costPrice) / p.price) * 100) : null;
                  const isLowStock = Number(p.stockQuantity) <= 2;

                  return (
                    <tr key={p.id}>
                      <td className="table-product-cell">
                        {p.images?.[0] ? (
                          <img src={p.images[0]} alt="" className="table-thumb" style={{ width: "44px", height: "48px", borderRadius: "8px", flexShrink: 0 }} />
                        ) : (
                          <div style={{ width: "44px", height: "48px", borderRadius: "8px", background: "#f1f5f9", display: "grid", placeItems: "center", color: "#94a3b8", flexShrink: 0 }}>
                            <Package size={18} />
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", color: "#0f172a" }}>{p.title}</strong>
                          <span className="muted" style={{ fontSize: "12px" }}>{p.brand ? `${p.brand} · ` : ""}{p.category}</span>
                        </div>
                      </td>
                      <td><code>{p.sku || "—"}</code></td>
                      <td>
                        <span className={`stock-badge ${isLowStock ? "stock-low" : "stock-ok"}`}>
                          {p.stockQuantity || 0} {t("inStock", "in stock")}
                        </span>
                      </td>
                      <td><strong>{money(p.price, business?.currency)}</strong></td>
                      <td>
                        {p.costPrice ? (
                          <span>
                            {money(p.costPrice, business?.currency)}
                            {margin !== null && <small className="margin-tag"> ({margin}% margin)</small>}
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <div className="table-toggles">
                          <button
                            type="button"
                            className={`toggle-pill ${p.published !== false ? "on" : "off"}`}
                            onClick={() => updateProduct(p.id, { published: p.published === false })}
                            title="Toggle public visibility"
                          >
                            {p.published !== false ? <Eye size={13} /> : <EyeOff size={13} />}
                            {p.published !== false ? "Visible" : "Hidden"}
                          </button>

                          <button
                            type="button"
                            className={`toggle-pill ${p.soldOut ? "sold" : ""}`}
                            onClick={() => updateProduct(p.id, { soldOut: !p.soldOut })}
                            title="Toggle sold out"
                          >
                            {p.soldOut ? t("soldOutBadge", "Sold Out") : t("available", "Available")}
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid #cbd5e1",
                              background: "#ffffff",
                              color: "#0f172a",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Edit size={12} /> {t("edit", "Edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title={t("delete", "Delete")}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "30px",
                              height: "30px",
                              borderRadius: "7px",
                              border: "1px solid #fecaca",
                              background: "#fef2f2",
                              color: "#dc2626",
                              cursor: "pointer",
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("confirmDeleteProductTitle", `Delete "${deleteTarget?.title}"?`)}
        description={t("confirmDeleteProductDesc", "This item will be removed from your catalog and public storefront.")}
        confirmLabel={t("delete", "Delete")}
        cancelLabel={t("cancel", "Cancel")}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
