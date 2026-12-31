import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { useTenant } from "../context/TenantContext";

/** One live product. undefined while loading, null when it does not exist or cannot be read. */
export function useStoreProduct(id) {
  const { businessId } = useTenant();
  const [product, setProduct] = useState(undefined);

  useEffect(() => {
    setProduct(undefined);
    if (!businessId || !id) {
      setProduct(null);
      return;
    }
    return onSnapshot(
      doc(db, "businesses", businessId, "products", id),
      (snap) => setProduct(snap.exists() ? { id: snap.id, ...snap.data() } : null),
      () => setProduct(null)
    );
  }, [businessId, id]);

  return product;
}
