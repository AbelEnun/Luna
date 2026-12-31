import { useCallback, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  runTransaction,
  updateDoc,
  doc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useTenant } from "../context/TenantContext";
import { getBusinessEntitlements } from "../utils/trialHelper";

const COMMITTED_STATUSES = ["confirmed", "completed"];

export function useTenantReservations({ admin = false } = {}) {
  const { user } = useAuth();
  const { business, businessId } = useTenant();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!businessId || (!admin && !user)) {
      setItems([]);
      setLoading(false);
      return;
    }

    // Demo store fallback
    if (businessId === "demo-atelier-22" || businessId === "sample-default") {
      setItems([
        {
          id: "res-demo-1",
          customerName: "Bethlehem T.",
          customerEmail: "bethlehem@example.com",
          productId: "sample-1",
          productTitle: "Silk Organza Trench",
          productImage: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80",
          size: "M",
          status: "requested",
          note: "Fitting requested for Friday afternoon at 4pm.",
          createdAt: { toMillis: () => Date.now() - 3600000 },
        },
        {
          id: "res-demo-2",
          customerName: "Dawit M.",
          customerEmail: "dawit@example.com",
          productId: "sample-2",
          productTitle: "Sculpted Nappa Loafer",
          productImage: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=300&q=80",
          size: "42",
          status: "confirmed",
          note: "Gift packaging requested.",
          createdAt: { toMillis: () => Date.now() - 14400000 },
        }
      ]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const colRef = collection(db, "businesses", businessId, "reservations");
    const q = admin ? colRef : query(colRef, where("customerId", "==", user.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setItems(list);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading reservations:", err);
        setError(err.message || "Could not load reservations.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [businessId, admin, user]);

  const create = useCallback(
    async (product, note = "", size = "", extra = {}) => {
      if (!user || !businessId) return false;
      const entitlements = getBusinessEntitlements(business);
      if (!entitlements.hasStoreAccess) {
        throw new Error("This storefront is temporarily paused while its subscription is inactive.");
      }
      const stockNum = product?.stockQuantity !== undefined ? Number(product.stockQuantity) : null;
      const qty = Math.max(1, Math.floor(Number(extra?.quantity || 1)));
      if (product?.soldOut || (stockNum !== null && stockNum <= 0)) {
        throw new Error("Sorry, this item is currently out of stock.");
      }
      if (stockNum !== null && qty > stockNum) {
        throw new Error(`Only ${stockNum} left in stock.`);
      }
      await addDoc(collection(db, "businesses", businessId, "reservations"), {
        customerId: user.uid,
        customerName: user.displayName || user.email || "Customer",
        customerEmail: user.email || "",
        customerPhone: String(extra?.phone || "").trim(),
        deliveryAddress: String(extra?.deliveryAddress || "").trim(),
        productId: product.id,
        productTitle: product.title,
        productImage: product.images?.[0] || "",
        productPrice: product.price || 0,
        size: size || "",
        quantity: qty,
        note: note.trim(),
        status: "requested",
        createdAt: serverTimestamp(),
      });
      return true;
    },
    [user, businessId, business]
  );

  const cancelReservation = useCallback(
    async (reservationId) => {
      if (!businessId || !reservationId) return;
      await updateDoc(doc(db, "businesses", businessId, "reservations", reservationId), {
        status: "cancelled",
        updatedAt: serverTimestamp(),
      });
    },
    [businessId]
  );

  const updateStatus = useCallback(
    async (reservationId, status) => {
      if (!businessId) return;

      // Demo store fallback
      if (businessId === "demo-atelier-22" || businessId === "sample-default") {
        setItems((prev) => prev.map((r) => (r.id === reservationId ? { ...r, status } : r)));
        return;
      }

      const resRef = doc(db, "businesses", businessId, "reservations", reservationId);
      await runTransaction(db, async (tx) => {
        const resSnap = await tx.get(resRef);
        if (!resSnap.exists()) throw new Error("Reservation not found.");

        const resData = resSnap.data();
        const prevStatus = resData.status || "requested";
        if (prevStatus === status) return;

        const wasDeducted =
          resData.stockDeducted === true ||
          (resData.stockDeducted === undefined && COMMITTED_STATUSES.includes(prevStatus));
        const willConsumeStock = COMMITTED_STATUSES.includes(status);

        const prodRef = resData.productId
          ? doc(db, "businesses", businessId, "products", resData.productId)
          : null;
        const prodSnap = prodRef ? await tx.get(prodRef) : null;

        if (!wasDeducted && willConsumeStock) {
          const qty = Math.max(1, Number(resData.quantity || 1));
          if (prodSnap?.exists()) {
            const prodData = prodSnap.data();
            const currentStock = Number(prodData.stockQuantity ?? 0);
            if (currentStock < qty) {
              throw new Error(`Cannot confirm: only ${currentStock} left in stock (order needs ${qty}).`);
            }
            const nextStock = Math.max(0, currentStock - qty);
            tx.update(prodRef, {
              stockQuantity: nextStock,
              soldOut: nextStock === 0 ? true : !!prodData.soldOut,
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(resRef, {
            status,
            stockDeducted: true,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        if (wasDeducted && !willConsumeStock && prevStatus !== "completed") {
          const qty = Math.max(1, Number(resData.quantity || 1));
          if (prodSnap?.exists()) {
            const prodData = prodSnap.data();
            const currentStock = Math.max(0, Number(prodData.stockQuantity ?? 0));
            const nextStock = currentStock + qty;
            tx.update(prodRef, {
              stockQuantity: nextStock,
              soldOut: false,
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(resRef, {
            status,
            stockDeducted: false,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        tx.update(resRef, {
          status,
          stockDeducted: wasDeducted,
          updatedAt: serverTimestamp(),
        });
      });
    },
    [businessId]
  );

  return { items, loading, error, create, updateStatus, cancelReservation };
}
