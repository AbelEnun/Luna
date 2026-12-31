import { useEffect, useMemo, useState, useCallback } from "react";
import { collection, onSnapshot, query, where, updateDoc, doc, serverTimestamp, writeBatch, deleteField } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { useTenant } from "../context/TenantContext";
import { fileToDataUrl, shrinkPhoto } from "../utils/imageHelper";
import { getBusinessEntitlements } from "../utils/trialHelper";

// Cost prices live in businesses/{id}/product_costs because products are publicly readable.
const costRef = (businessId, productId) => doc(db, "businesses", businessId, "product_costs", productId);

export function useTenantProducts({ publishedOnly = false } = {}) {
  const { business, businessId } = useTenant();
  const [products, setItems] = useState([]);
  const [costs, setCosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!businessId) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, "businesses", businessId, "products");
    const q = publishedOnly ? query(colRef, where("published", "==", true)) : colRef;

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now()));
        setItems(list);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Error fetching tenant products:", err);
        setError(err.message || "Failed to load products.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [businessId, publishedOnly]);

  useEffect(() => {
    setCosts(null);
    if (!businessId || publishedOnly) return;
    return onSnapshot(
      collection(db, "businesses", businessId, "product_costs"),
      (snapshot) => setCosts(new Map(snapshot.docs.map((d) => [d.id, d.data().costPrice]))),
      (err) => console.warn("Could not load cost prices:", err)
    );
  }, [businessId, publishedOnly]);

  // Older products still carry costPrice publicly: move it across when a shop member opens the portal.
  useEffect(() => {
    if (!businessId || publishedOnly || !costs) return;
    const legacy = products.filter((p) => p.costPrice !== undefined).slice(0, 200);
    if (legacy.length === 0) return;
    const batch = writeBatch(db);
    legacy.forEach((p) => {
      if (!costs.has(p.id)) {
        batch.set(costRef(businessId, p.id), { costPrice: Number(p.costPrice) || 0, updatedAt: serverTimestamp() });
      }
      batch.update(doc(db, "businesses", businessId, "products", p.id), { costPrice: deleteField() });
    });
    batch.commit().catch((err) => console.warn("Could not move cost prices:", err));
  }, [businessId, publishedOnly, products, costs]);

  const items = useMemo(
    () => (publishedOnly ? products : products.map((p) => ({ ...p, costPrice: costs?.get(p.id) ?? p.costPrice ?? 0 }))),
    [products, costs, publishedOnly]
  );

  const addProduct = useCallback(
    async (formData, uploadedFiles = []) => {
      if (!businessId) throw new Error("No business selected.");

      if (!formData.editingId && businessId !== "demo-atelier-22" && businessId !== "sample-default") {
        const entitlements = getBusinessEntitlements(business);
        if (!entitlements.hasStoreAccess) {
          throw new Error(
            "Your 30-day free trial has ended or your subscription is overdue. Activate a plan in Plan & Billing to add new items."
          );
        }
        if (Number.isFinite(entitlements.productLimit) && items.length >= entitlements.productLimit) {
          throw new Error(
            `Plan limit reached: your ${entitlements.pkg.name} plan allows up to ${entitlements.productLimit} products. Upgrade in Plan & Billing to add more.`
          );
        }
      }

      const imageUrls = (formData.urls || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      for (const file of uploadedFiles) {
        try {
          const photo = await shrinkPhoto(file);
          const fileRef = ref(storage, `businesses/${businessId}/${crypto.randomUUID()}`);
          await uploadBytes(fileRef, photo, { contentType: photo.type, cacheControl: "public, max-age=31536000, immutable" });
          const url = await getDownloadURL(fileRef);
          imageUrls.push(url);
        } catch (storageErr) {
          console.warn("Storage upload bypassed (saving as compressed image):", storageErr);
          try {
            // Stored inside the product record, which is limited to 1 MB, so keep it small.
            const dataUrl = await fileToDataUrl(file, 700, 700, 0.7);
            imageUrls.push(dataUrl);
          } catch (compressErr) {
            console.error("Image conversion failed:", compressErr);
          }
        }
      }

      if (imageUrls.length === 0) {
        throw new Error("Please add at least one product photo or image URL.");
      }

      const productData = {
        title: formData.title.trim(),
        brand: formData.brand.trim() || "",
        price: Number(formData.price) || 0,
        stockQuantity:
          formData.stockQuantity === "" || formData.stockQuantity === undefined || formData.stockQuantity === null
            ? 1
            : Math.max(0, Number(formData.stockQuantity) || 0),
        sku: formData.sku?.trim() || "",
        category: formData.category?.trim() || "Other",
        description: formData.description.trim() || "",
        sizes: (formData.sizes || "").split(",").map((s) => s.trim()).filter(Boolean),
        images: imageUrls,
        isNew: !!formData.isNew,
        soldOut: !!formData.soldOut,
        published: formData.published !== false,
        updatedAt: serverTimestamp(),
      };

      const productsCol = collection(db, "businesses", businessId, "products");
      const productRef = formData.editingId ? doc(productsCol, formData.editingId) : doc(productsCol);
      const batch = writeBatch(db);
      if (formData.editingId) {
        batch.update(productRef, { ...productData, costPrice: deleteField() });
      } else {
        batch.set(productRef, { ...productData, createdAt: serverTimestamp() });
      }
      batch.set(costRef(businessId, productRef.id), {
        costPrice: Number(formData.costPrice) || 0,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    },
    [businessId, business, items.length]
  );

  const updateProduct = useCallback(
    async (productId, updates) => {
      if (!businessId) return;
      const productRef = doc(db, "businesses", businessId, "products", productId);
      const { costPrice, ...publicUpdates } = updates;
      if (costPrice === undefined) {
        await updateDoc(productRef, { ...publicUpdates, updatedAt: serverTimestamp() });
        return;
      }
      const batch = writeBatch(db);
      batch.update(productRef, { ...publicUpdates, costPrice: deleteField(), updatedAt: serverTimestamp() });
      batch.set(costRef(businessId, productId), { costPrice: Number(costPrice) || 0, updatedAt: serverTimestamp() });
      await batch.commit();
    },
    [businessId]
  );

  const deleteProduct = useCallback(
    async (productId) => {
      if (!businessId) return;
      const batch = writeBatch(db);
      batch.delete(doc(db, "businesses", businessId, "products", productId));
      batch.delete(costRef(businessId, productId));
      await batch.commit();
    },
    [businessId]
  );

  return { items, loading, error, addProduct, updateProduct, deleteProduct, isDemo: false };
}
