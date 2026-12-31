import { useMemo, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { CheckCircle2, AlertTriangle, Trash2, ArrowUpRight, Image as ImageIcon, X } from "lucide-react";
import { db } from "../firebase";
import { useTenant } from "../context/TenantContext";
import { useTenantProducts } from "../hooks/useTenantProducts";
import { useTenantReservations } from "../hooks/useTenantReservations";
import { useToast } from "../context/ToastContext";
import { useLanguage } from "../context/LanguageContext";
import { CATEGORIES, getPackage, money } from "../config";
import { getBoutiqueAgeAndTrial } from "../utils/trialHelper";
import { fileToDataUrl } from "../utils/imageHelper";
import FloatingAiWidget from "./FloatingAiWidget";

const ALLOWED_STORE_SETTINGS = new Set([
  "name",
  "tagline",
  "aboutText",
  "currency",
  "announcement",
  "accentColor",
  "phone",
  "whatsapp",
  "telegram",
  "instagram",
  "email",
  "address",
  "openingHours",
]);

const showValue = (v) => {
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return "—";
  if (typeof v === "boolean") return v ? "yes" : "no";
  return Array.isArray(v) ? v.join(", ") : String(v);
};

function extractActionBlock(rawText = "") {
  const regex = /```(?:luna-action|json)?\s*\n?([\s\S]*?)```/gi;
  let match;
  let parsed = null;
  let cleanText = rawText;

  while ((match = regex.exec(rawText)) !== null) {
    try {
      const candidate = JSON.parse(match[1].trim());
      if (candidate && typeof candidate.action === "string") {
        parsed = candidate;
        cleanText = cleanText.replace(match[0], "").trim();
        break;
      }
    } catch {
      // Not an action JSON block
    }
  }

  return { parsed, cleanText };
}

export default function PortalAiAgent({ pendingReservations = 0, unreadCount = 0, storeUrl = "" }) {
  const { business, businessId, slug } = useTenant();
  const { items: products, addProduct, updateProduct, deleteProduct } = useTenantProducts({ publishedOnly: false });
  const { items: reservations, updateStatus } = useTenantReservations({ admin: true });
  const { show } = useToast();
  const { t } = useLanguage();
  const [deletedIds, setDeletedIds] = useState({});
  // Changes the assistant proposed. Nothing is saved until the owner presses Apply.
  const [applied, setApplied] = useState({});
  const proposals = useRef(new Map());
  const [photoPool, setPhotoPool] = useState([]);
  const photoPoolRef = useRef([]);

  const updatePhotoPool = (next) => {
    photoPoolRef.current = next;
    setPhotoPool(next);
  };

  const trialInfo = getBoutiqueAgeAndTrial(business);
  const pkg = getPackage(business?.package);

  const propose = (title, changes, run) => {
    const id = crypto.randomUUID();
    proposals.current.set(id, run);
    return { kind: "confirm_change", id, title, changes };
  };

  const applyProposal = async (id) => {
    setApplied((prev) => ({ ...prev, [id]: "busy" }));
    try {
      await proposals.current.get(id)();
      proposals.current.delete(id);
      setApplied((prev) => ({ ...prev, [id]: "done" }));
    } catch (err) {
      setApplied((prev) => ({ ...prev, [id]: undefined }));
      show(err?.message || "Could not save the change.", "error");
    }
  };

  const findProduct = (id, titleMatch) => {
    if (id) {
      const byId = products.find((p) => p.id === id);
      if (byId) return byId;
    }
    if (titleMatch) {
      const needle = String(titleMatch).trim().toLowerCase();
      const exact = products.filter((p) => (p.title || "").toLowerCase() === needle);
      const matches = exact.length ? exact : products.filter((p) => (p.title || "").toLowerCase().includes(needle));
      if (matches.length > 1) {
        throw new Error(`Several products match "${titleMatch}": ${matches.slice(0, 4).map((p) => p.title).join(", ")}. Which one do you mean?`);
      }
      return matches[0] || null;
    }
    return null;
  };

  const findReservation = (id, matchText) => {
    if (id) {
      const byId = reservations.find((r) => r.id === id);
      if (byId) return byId;
    }
    if (matchText) {
      const needle = String(matchText).trim().toLowerCase();
      const matches = reservations.filter((r) =>
        `${r.customerName || ""} ${r.productTitle || ""} ${r.status || ""}`.toLowerCase().includes(needle)
      );
      const open = matches.filter((r) => ["requested", "confirmed"].includes(r.status || "requested"));
      const candidates = open.length ? open : matches;
      if (candidates.length > 1) {
        throw new Error(`${candidates.length} orders match "${matchText}". Please name both the customer and the product.`);
      }
      return candidates[0] || null;
    }
    return null;
  };

  const handleAssistantReply = async (rawReply, turnAttachments = []) => {
    const activeAttachments =
      turnAttachments.length > 0 ? turnAttachments : photoPoolRef.current;

    if (turnAttachments.length > 0) {
      updatePhotoPool([...photoPoolRef.current, ...turnAttachments].slice(-4));
    }

    const { parsed, cleanText } = extractActionBlock(rawReply);
    if (!parsed) {
      return { cleanText: rawReply, actionResult: null };
    }

    const fallbackText = cleanText || t("aiProposalDefault", "Here is what I will change:");

    try {
      if (parsed.action === "create_product") {
        const title = String(parsed.title || "").trim();
        const price = Number(parsed.price);
        if (!title || !Number.isFinite(price) || price < 0) {
          return {
            cleanText: fallbackText,
            actionResult: {
              ok: false,
              summary: "Please include a valid product title and price to create the item.",
            },
          };
        }

        const photoFiles = activeAttachments.map((a) => a.file).filter(Boolean);
        const imageUrlsText = String(parsed.imageUrl || parsed.urls || "").trim();

        if (photoFiles.length === 0 && !imageUrlsText) {
          return {
            cleanText: fallbackText,
            actionResult: {
              ok: false,
              summary: `Attach at least one photo for "${title}" using the image button below, then say "create it".`,
            },
          };
        }

        const matchedCategory =
          CATEGORIES.find((c) => c.toLowerCase() === String(parsed.category || "").trim().toLowerCase()) ||
          String(parsed.category || "").trim() ||
          CATEGORIES[0];

        const stockQty =
          parsed.stockQuantity !== undefined && Number.isFinite(Number(parsed.stockQuantity))
            ? Math.max(0, Number(parsed.stockQuantity))
            : 1;

        const sizesStr = Array.isArray(parsed.sizes)
          ? parsed.sizes.join(", ")
          : String(parsed.sizes || "");

        await addProduct(
          {
            title,
            brand: String(parsed.brand || ""),
            price: String(price),
            costPrice: parsed.costPrice !== undefined ? String(parsed.costPrice) : "",
            stockQuantity: String(stockQty),
            sku: String(parsed.sku || ""),
            category: matchedCategory,
            sizes: sizesStr,
            description: String(parsed.description || ""),
            urls: imageUrlsText,
            isNew: parsed.isNew !== false,
            soldOut: stockQty === 0,
            published: parsed.published !== false,
            editingId: "",
          },
          photoFiles
        );

        updatePhotoPool([]);
        show(`Created product "${title}"!`);
        return {
          cleanText: fallbackText,
          actionResult: {
            ok: true,
            summary: `Created "${title}" (${money(price, business?.currency || "ETB")} · Stock: ${stockQty})`,
            to: `/portal/${slug}/products`,
            linkLabel: "Open Products",
          },
        };
      }

      if (parsed.action === "update_product") {
        const target = findProduct(parsed.productId, parsed.titleMatch || parsed.title);
        if (!target) {
          return {
            cleanText: fallbackText,
            actionResult: {
              ok: false,
              summary: `Could not find matching product "${parsed.titleMatch || parsed.productId || ""}".`,
            },
          };
        }

        const rawUpdates = parsed.updates || {};
        const updates = {};
        if (rawUpdates.title !== undefined) updates.title = String(rawUpdates.title).trim();
        if (rawUpdates.brand !== undefined) updates.brand = String(rawUpdates.brand).trim();
        if (rawUpdates.description !== undefined) updates.description = String(rawUpdates.description).trim();
        if (rawUpdates.category !== undefined) updates.category = String(rawUpdates.category).trim();
        if (rawUpdates.price !== undefined && Number.isFinite(Number(rawUpdates.price))) {
          updates.price = Number(rawUpdates.price);
        }
        if (rawUpdates.costPrice !== undefined && Number.isFinite(Number(rawUpdates.costPrice))) {
          updates.costPrice = Number(rawUpdates.costPrice);
        }
        if (rawUpdates.stockQuantity !== undefined && Number.isFinite(Number(rawUpdates.stockQuantity))) {
          const nextStock = Math.max(0, Number(rawUpdates.stockQuantity));
          updates.stockQuantity = nextStock;
          if (rawUpdates.soldOut === undefined) {
            updates.soldOut = nextStock === 0;
          }
        }
        if (rawUpdates.soldOut !== undefined) updates.soldOut = Boolean(rawUpdates.soldOut);
        if (rawUpdates.published !== undefined) updates.published = Boolean(rawUpdates.published);
        if (rawUpdates.sizes !== undefined) {
          updates.sizes = Array.isArray(rawUpdates.sizes)
            ? rawUpdates.sizes.map((s) => String(s).trim()).filter(Boolean)
            : String(rawUpdates.sizes)
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
        }

        const photoFiles = activeAttachments.map((a) => a.file).filter(Boolean);
        if (photoFiles.length > 0) {
          const uploadedUrls = [];
          for (const f of photoFiles) {
            try {
              uploadedUrls.push(await fileToDataUrl(f, 900, 900, 0.78));
            } catch {
              // skip unreadable
            }
          }
          if (uploadedUrls.length > 0) {
            updates.images = uploadedUrls;
            updatePhotoPool([]);
          }
        }

        const changes = Object.entries(updates).map(([key, value]) =>
          key === "images" ? { key, from: `${target.images?.length || 0}`, to: `${value.length}` } : { key, from: showValue(target[key]), to: showValue(value) }
        );
        if (changes.length === 0) {
          return { cleanText: fallbackText, actionResult: { ok: false, summary: "There was nothing to change." } };
        }
        return { cleanText: fallbackText, actionResult: propose(target.title, changes, () => updateProduct(target.id, updates)) };
      }

      if (parsed.action === "update_reservation_status") {
        const nextStatus = String(parsed.status || "").toLowerCase();
        if (!["requested", "confirmed", "completed", "cancelled"].includes(nextStatus)) {
          return {
            cleanText: fallbackText,
            actionResult: { ok: false, summary: `Invalid reservation status "${nextStatus}".` },
          };
        }

        const targetRes = findReservation(parsed.reservationId, parsed.customerOrProductMatch);
        if (!targetRes) {
          return {
            cleanText: fallbackText,
            actionResult: {
              ok: false,
              summary: `Could not find matching reservation "${parsed.customerOrProductMatch || ""}".`,
            },
          };
        }

        return {
          cleanText: fallbackText,
          actionResult: propose(
            `${targetRes.customerName || "Customer"} · ${targetRes.productTitle}`,
            [{ key: "status", from: targetRes.status || "requested", to: nextStatus }],
            () => updateStatus(targetRes.id, nextStatus)
          ),
        };
      }

      if (parsed.action === "update_store_settings") {
        if (!businessId) throw new Error("No active business selected.");
        const rawUpdates = parsed.updates || {};
        const cleanUpdates = {};
        for (const [k, v] of Object.entries(rawUpdates)) {
          if (ALLOWED_STORE_SETTINGS.has(k) && v !== undefined && v !== null) {
            cleanUpdates[k] = String(v).trim();
          }
        }
        if (Object.keys(cleanUpdates).length === 0) {
          return {
            cleanText: fallbackText,
            actionResult: { ok: false, summary: "No valid store settings fields provided." },
          };
        }
        return {
          cleanText: fallbackText,
          actionResult: propose(
            business?.name || "Store",
            Object.entries(cleanUpdates).map(([key, value]) => ({ key, from: showValue(business?.[key]), to: showValue(value) })),
            () => updateDoc(doc(db, "businesses", businessId), { ...cleanUpdates, updatedAt: serverTimestamp() })
          ),
        };
      }

      if (parsed.action === "delete_product") {
        const target = findProduct(parsed.productId, parsed.titleMatch || parsed.title);
        if (!target) {
          return {
            cleanText: fallbackText,
            actionResult: { ok: false, summary: "Could not find that product to delete." },
          };
        }
        return {
          cleanText: fallbackText,
          actionResult: {
            kind: "confirm_delete",
            productId: target.id,
            title: target.title,
          },
        };
      }
    } catch (err) {
      return {
        cleanText: fallbackText,
        actionResult: {
          ok: false,
          summary: err?.message || "Could not complete action.",
          to: err?.message?.includes("Plan limit") || err?.message?.includes("trial")
            ? `/portal/${slug}/subscription`
            : undefined,
          linkLabel: "Manage Plan",
        },
      };
    }

    return { cleanText: fallbackText, actionResult: null };
  };

  const contextPayload = useMemo(
    () => ({
      businessName: business?.name || "Luna Business",
      category: business?.category || "",
      currency: business?.currency || "ETB",
      plan: pkg?.name || "Starter",
      productLimit: Number.isFinite(pkg?.limits?.products) ? pkg.limits.products : "Unlimited",
      trialDaysRemaining: trialInfo.trialDaysRemaining,
      pendingReservations,
      unreadCustomerChats: unreadCount,
      storeUrl,
      catalogCount: products.length,
      catalogItems: products.slice(0, 30).map((p) => ({
        id: p.id,
        title: p.title,
        price: p.price,
        stockQuantity: p.stockQuantity ?? 0,
        soldOut: !!p.soldOut,
        published: p.published !== false,
        category: p.category || "",
      })),
      recentReservations: reservations.slice(0, 15).map((r) => ({
        id: r.id,
        customerName: r.customerName || "Customer",
        productTitle: r.productTitle || "",
        status: r.status || "requested",
      })),
      validCategories: CATEGORIES,
      readyProductPhotosCount: photoPool.length,
      agentProtocol: `IMPORTANT PORTAL AGENT CAPABILITIES:
You are speaking with the verified business owner inside their Luna ERP Portal. You CAN actually perform real portal actions!
Ready product photos currently attached in memory: ${photoPool.length} (plus any attached in the user's latest message).
When the owner asks to create a product:
- You need a title, numeric price, and at least one photo (either attached by the owner now/recently, or an image URL).
- If they haven't attached a photo yet and didn't provide an image URL, let them know they can tap the photo icon in the chat bar to attach a picture (or give a price if missing).
- If a photo IS attached and you have title + price, immediately emit the \`\`\`luna-action\`\`\` block!

Append ONE fenced code block at the very end of your response using tag \`\`\`luna-action ... \`\`\`:

Supported JSON action schemas:
1) Create a product:
\`\`\`luna-action
{"action":"create_product","title":"Item Name","brand":"Brand","category":"${CATEGORIES[0]}","price":1200,"stockQuantity":5,"sizes":"S, M, L","description":"Crisp 2-sentence customer description.","isNew":true,"published":true}
\`\`\`
2) Update an existing product (use exact id from catalogItems or titleMatch):
\`\`\`luna-action
{"action":"update_product","productId":"","titleMatch":"Item Name","updates":{"price":1500,"stockQuantity":10,"soldOut":false,"published":true}}
\`\`\`
3) Update a reservation status (confirmed auto-decrements stock):
\`\`\`luna-action
{"action":"update_reservation_status","reservationId":"","customerOrProductMatch":"Customer or product name","status":"confirmed"}
\`\`\`
4) Update storefront branding/contact info:
\`\`\`luna-action
{"action":"update_store_settings","updates":{"announcement":"New arrivals out now!","openingHours":"Mon-Sat 9am-8pm","tagline":"..."}}
\`\`\`
5) Delete a product (will prompt owner confirmation button):
\`\`\`luna-action
{"action":"delete_product","productId":"","titleMatch":"Item Name"}
\`\`\`

The owner sees every update as a proposal with old and new values and must press "Apply change" before it is saved. So say what you are proposing; never say an update is already done.
Do NOT emit an action block for general advice or questions. Never mention internal JSON syntax to the user.`,
    }),
    [business, pkg, trialInfo.trialDaysRemaining, pendingReservations, unreadCount, storeUrl, products, reservations]
  );

  return (
    <FloatingAiWidget
      buttonLabel={t("aiPortalCopilotBtn", "Luna AI Agent")}
      title={`${business?.name || "Portal"} · AI Agent`}
      subtitle={t("aiPortalCopilotSub", "Create products, update stock & orders")}
      welcomeTitle={t("aiPortalWelcomeTitle", "I can manage your store for you!")}
      welcomeDesc={t(
        "aiPortalWelcomeDesc",
        "Tell me to create a product, change prices or stock, confirm a reservation, or update your store announcement."
      )}
      quickPrompts={[
        "Create a Wireless Mouse for 1,800 ETB, 8 in stock, Electronics",
        "Set our storefront announcement to Free delivery in town this week!",
        "Which products are low on stock or sold out?",
      ]}
      placeholder={t("aiPortalPlaceholder", "Attach photo, speak, or type a task…")}
      accentColor={business?.accentColor || "#18392f"}
      resetKey={slug}
      allowAttachments={true}
      extraBanner={
        photoPool.length > 0 ? (
          <div
            style={{
              padding: "7px 14px",
              background: "#f0fdf4",
              borderBottom: "1px solid #bbf7d0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              fontSize: "12px",
              color: "#166534",
              fontWeight: 600,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ImageIcon size={13} />
              {photoPool.length} {t("aiPhotosReady", "product photo(s) ready for creation")}
            </span>
            <button
              type="button"
              onClick={() => updatePhotoPool([])}
              aria-label="Clear ready photos"
              style={{ background: "none", border: "none", color: "#15803d", cursor: "pointer", padding: 0, display: "grid", placeItems: "center" }}
            >
              <X size={14} />
            </button>
          </div>
        ) : null
      }
      onAssistantReply={handleAssistantReply}
      renderActionResult={(res, close) => {
        if (!res) return null;
        if (res.kind === "confirm_change") {
          const state = applied[res.id];
          return (
            <div className="ai-proposal">
              <strong>{res.title}</strong>
              <ul>
                {res.changes.map((c) => (
                  <li key={c.key}><span>{c.key}</span> <s>{c.from}</s> → <b>{c.to}</b></li>
                ))}
              </ul>
              {state === "done" ? (
                <em><CheckCircle2 size={14} /> {t("aiSaved", "Saved")}</em>
              ) : proposals.current.has(res.id) ? (
                <button type="button" className="home-btn primary" disabled={state === "busy"} onClick={() => applyProposal(res.id)}>
                  {state === "busy" ? t("saving", "Saving…") : t("aiApply", "Apply change")}
                </button>
              ) : (
                <em>{t("aiExpired", "Not saved. Ask again to make this change.")}</em>
              )}
            </div>
          );
        }
        if (res.kind === "confirm_delete") {
          const done = Boolean(deletedIds[res.productId]);
          return (
            <div
              style={{
                padding: "9px 11px",
                borderRadius: "10px",
                background: done ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${done ? "#bbf7d0" : "#fecaca"}`,
                fontSize: "12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <span style={{ color: done ? "#166534" : "#991b1b", fontWeight: 600 }}>
                {done ? `Deleted "${res.title}"` : `Delete "${res.title}" permanently?`}
              </span>
              {!done && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteProduct(res.productId);
                      setDeletedIds((prev) => ({ ...prev, [res.productId]: true }));
                      show(`Deleted "${res.title}".`);
                    } catch (err) {
                      show(err?.message || "Could not delete product.", "error");
                    }
                  }}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "7px",
                    border: "none",
                    background: "#dc2626",
                    color: "#ffffff",
                    fontSize: "11.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <Trash2 size={12} /> Confirm
                </button>
              )}
            </div>
          );
        }

        return (
          <div
            style={{
              padding: "9px 11px",
              borderRadius: "10px",
              background: res.ok ? "#f0fdf4" : "#fef2f2",
              border: `1px solid ${res.ok ? "#bbf7d0" : "#fecaca"}`,
              color: res.ok ? "#166534" : "#991b1b",
              fontSize: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "5px",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "6px", fontWeight: 700 }}>
              {res.ok ? (
                <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: "1px" }} />
              ) : (
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: "1px" }} />
              )}
              <span>{res.summary}</span>
            </div>
            {res.to && (
              <Link
                to={res.to}
                onClick={close}
                style={{
                  color: res.ok ? "#15803d" : "#991b1b",
                  fontWeight: 700,
                  textDecoration: "underline",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  alignSelf: "flex-start",
                }}
              >
                <span>{res.linkLabel || "View"}</span>
                <ArrowUpRight size={12} />
              </Link>
            )}
          </div>
        );
      }}
      quickLinks={[
        {
          label: t("productsAndCatalog", "Products & Catalog"),
          to: `/portal/${slug}/products`,
          keywords: ["product", "catalog", "item", "stock", "price", "add", "create", "sku"],
        },
        {
          label: t("reservations", "Orders & Reservations"),
          to: `/portal/${slug}/reservations`,
          keywords: ["order", "reservation", "hold", "confirm", "pending", "cancel"],
        },
        {
          label: t("conciergeInbox", "Customer Inbox"),
          to: `/portal/${slug}/inbox`,
          keywords: ["chat", "inbox", "message", "reply", "customer"],
        },
        {
          label: t("storefrontDesign", "Storefront Design"),
          to: `/portal/${slug}/branding`,
          keywords: ["brand", "logo", "color", "hero", "banner", "design", "hours", "address", "announcement"],
        },
        {
          label: t("planAndBilling", "Plan & Billing"),
          to: `/portal/${slug}/subscription`,
          keywords: ["plan", "trial", "billing", "subscription", "upgrade", "starter", "growth", "enterprise"],
        },
        {
          label: t("viewLiveStore", "Visit Live Storefront"),
          to: `/store/${slug}`,
          keywords: ["storefront", "live store", "public link", "preview", "share"],
        },
      ]}
      context={contextPayload}
    />
  );
}
