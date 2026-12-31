import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";

const projectId = "demo-boutique-rules";
let testEnv;

const approvedBusiness = {
  ownerId: "owner",
  staffIds: ["owner", "staff"],
  status: "approved",
  slug: "sample-shop",
};

async function seedBusiness() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, "businesses", "shop-a"), approvedBusiness);
    await setDoc(doc(firestore, "businesses", "shop-a", "products", "piece-a"), {
      title: "Sample piece",
      price: 100,
      published: true,
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
    storage: {
      rules: readFileSync(new URL("../../storage.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
});

after(async () => {
  await testEnv?.cleanup();
});

test("business registration cannot self-approve", async () => {
  const owner = testEnv.authenticatedContext("new-owner").firestore();
  const pendingBusiness = {
    ownerId: "new-owner",
    staffIds: ["new-owner"],
    status: "pending",
    package: "growth",
    subscriptionStatus: "trial",
    createdAt: serverTimestamp(),
  };

  await assertSucceeds(setDoc(doc(owner, "businesses", "pending-shop"), pendingBusiness));
  await assertFails(setDoc(doc(owner, "businesses", "approved-shop"), {
    ...pendingBusiness,
    status: "approved",
  }));
  await assertFails(setDoc(doc(owner, "businesses", "other-owner-shop"), {
    ...pendingBusiness,
    ownerId: "someone-else",
  }));
  await assertFails(setDoc(doc(owner, "super_admins", "new-owner"), {
    role: "platform_owner",
  }));
});

test("business registration cannot grant itself paid access or a longer trial", async () => {
  const owner = testEnv.authenticatedContext("new-owner").firestore();
  // Same fields that src/pages/RegisterBusiness.jsx submits.
  const registration = {
    name: "New Shop",
    slug: "new-shop",
    ownerId: "new-owner",
    staffIds: ["new-owner"],
    category: "Boutique & Fashion",
    currency: "ETB",
    tagline: "Tagline",
    aboutText: "About",
    phone: "",
    whatsapp: "",
    email: "new-owner@example.test",
    logoUrl: "",
    accentColor: "#18392f",
    announcement: "Welcome",
    openingHours: "Mon - Sat",
    status: "pending",
    package: "enterprise",
    billingCycle: "monthly",
    monthlyFee: 1999,
    annualFee: 19990,
    subscriptionStatus: "trial",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const attempt = (id, overrides) =>
    setDoc(doc(owner, "businesses", id), { ...registration, ...overrides });
  const nextYear = Timestamp.fromMillis(Date.now() + 365 * 86400000);

  await assertSucceeds(attempt("valid", {}));
  await assertFails(attempt("paid", { subscriptionStatus: "active" }));
  await assertFails(attempt("future-trial", { createdAt: nextYear }));
  await assertFails(attempt("paid-until", { subscriptionEndsAt: nextYear }));
  await assertFails(attempt("unknown-plan", { package: "free-forever" }));

  const { createdAt, ...withoutCreatedAt } = registration;
  await assertFails(setDoc(doc(owner, "businesses", "undated"), withoutCreatedAt));
  const { subscriptionStatus, ...withoutStatus } = registration;
  await assertFails(setDoc(doc(owner, "businesses", "no-status"), withoutStatus));

  await assertFails(updateDoc(doc(owner, "businesses", "valid"), { subscriptionStatus: "active" }));
  await assertFails(updateDoc(doc(owner, "businesses", "valid"), { createdAt: nextYear }));
});

test("profiles and tenant products have the intended read/write boundaries", async () => {
  await seedBusiness();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users", "customer-a"), {
      name: "Customer A",
      role: "customer",
    });
  });

  const customer = testEnv.authenticatedContext("customer-a").firestore();
  const stranger = testEnv.authenticatedContext("customer-b").firestore();
  const owner = testEnv.authenticatedContext("owner").firestore();
  const staff = testEnv.authenticatedContext("staff").firestore();
  const productPath = ["businesses", "shop-a", "products", "piece-a"];

  await assertSucceeds(getDoc(doc(customer, "users", "customer-a")));
  await assertFails(getDoc(doc(stranger, "users", "customer-a")));
  await assertSucceeds(getDoc(doc(testEnv.unauthenticatedContext().firestore(), ...productPath)));
  await assertFails(updateDoc(doc(stranger, ...productPath), { price: 1 }));
  await assertSucceeds(updateDoc(doc(owner, ...productPath), { price: 120 }));
  await assertSucceeds(updateDoc(doc(staff, ...productPath), { price: 130 }));
});

test("cost prices and unpublished products stay private to the shop", async () => {
  await seedBusiness();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "businesses", "shop-a", "products", "legacy"), { title: "Old", published: true, costPrice: 40, stockQuantity: 2 });
    await setDoc(doc(db, "businesses", "shop-a", "products", "draft"), { title: "Draft", published: false });
  });
  const owner = testEnv.authenticatedContext("owner").firestore();
  const visitor = testEnv.unauthenticatedContext().firestore();
  const stranger = testEnv.authenticatedContext("customer-b").firestore();
  const products = (db) => collection(db, "businesses", "shop-a", "products");
  const cost = (db) => doc(db, "businesses", "shop-a", "product_costs", "piece-a");

  await assertSucceeds(getDocs(query(products(visitor), where("published", "==", true))));
  await assertFails(getDocs(products(visitor)));
  await assertFails(getDoc(doc(products(stranger), "draft")));
  await assertSucceeds(getDocs(products(owner)));

  await assertSucceeds(setDoc(cost(owner), { costPrice: 60, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(cost(owner)));
  await assertFails(getDoc(cost(visitor)));
  await assertFails(getDoc(cost(stranger)));
  await assertFails(setDoc(cost(stranger), { costPrice: 1 }));

  await assertFails(setDoc(doc(products(owner), "leaky"), { title: "Leaky", published: true, costPrice: 5 }));
  await assertSucceeds(updateDoc(doc(products(owner), "legacy"), { stockQuantity: 1 }));
  await assertFails(updateDoc(doc(products(owner), "legacy"), { costPrice: 41 }));
  await assertSucceeds(updateDoc(doc(products(owner), "legacy"), { costPrice: deleteField() }));
});

test("only a super admin can change another user's role label", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "super_admins", "root"), { role: "platform_owner" });
    await setDoc(doc(db, "users", "customer-a"), { name: "A", email: "a@example.test", role: "customer" });
  });
  const root = testEnv.authenticatedContext("root").firestore();
  const stranger = testEnv.authenticatedContext("customer-b").firestore();
  const own = testEnv.authenticatedContext("customer-a").firestore();
  await assertSucceeds(updateDoc(doc(root, "users", "customer-a"), { role: "business_owner" }));
  await assertFails(updateDoc(doc(root, "users", "customer-a"), { email: "x@example.test" }));
  await assertFails(updateDoc(doc(stranger, "users", "customer-a"), { role: "customer" }));
  await assertFails(updateDoc(doc(own, "users", "customer-a"), { role: "super_admin" }));
});

test("reservations are private to their customer and approved business members", async () => {
  await seedBusiness();
  const customer = testEnv.authenticatedContext("customer-a").firestore();
  const otherCustomer = testEnv.authenticatedContext("customer-b").firestore();
  const owner = testEnv.authenticatedContext("owner").firestore();
  const reservation = {
    customerId: "customer-a",
    customerName: "Customer A",
    customerEmail: "customer-a@example.test",
    productId: "piece-a",
    productTitle: "Sample piece",
    productImage: "",
    productPrice: 100,
    size: "M",
    note: "",
    quantity: 1,
    status: "requested",
    createdAt: serverTimestamp(),
  };
  const reservationPath = ["businesses", "shop-a", "reservations", "request-a"];

  await assertSucceeds(setDoc(doc(customer, ...reservationPath), reservation));
  await assertFails(getDoc(doc(otherCustomer, ...reservationPath)));
  await assertSucceeds(getDoc(doc(customer, ...reservationPath)));
  await assertSucceeds(getDocs(collection(owner, "businesses", "shop-a", "reservations")));
  await assertFails(updateDoc(doc(customer, ...reservationPath), { status: "confirmed" }));
  await assertSucceeds(updateDoc(doc(owner, ...reservationPath), { status: "confirmed" }));
  await assertFails(setDoc(doc(otherCustomer, "businesses", "shop-a", "reservations", "spoofed"), {
    ...reservation,
    customerId: "customer-a",
  }));
});

test("chat threads and messages cannot be accessed across customers or tenants", async () => {
  await seedBusiness();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, "businesses", "shop-a", "chats", "customer-a"), {
      customerId: "customer-a",
      customerName: "Customer A",
      unreadByBusiness: true,
      unreadByCustomer: false,
      lastMessage: "Hello",
      lastMessageAt: Timestamp.now(),
    });
    await setDoc(doc(firestore, "businesses", "shop-a", "chats", "customer-a", "messages", "message-a"), {
      senderId: "customer-a",
      senderRole: "customer",
      text: "Hello",
      createdAt: Timestamp.now(),
    });
  });

  const customer = testEnv.authenticatedContext("customer-a").firestore();
  const stranger = testEnv.authenticatedContext("customer-b").firestore();
  const owner = testEnv.authenticatedContext("owner").firestore();
  const threadPath = ["businesses", "shop-a", "chats", "customer-a"];
  const messagePath = [...threadPath, "messages", "message-a"];

  await assertSucceeds(getDoc(doc(customer, ...threadPath)));
  await assertFails(getDoc(doc(stranger, ...threadPath)));
  await assertSucceeds(getDoc(doc(owner, ...threadPath)));
  await assertSucceeds(getDoc(doc(customer, ...messagePath)));
  await assertFails(getDoc(doc(stranger, ...messagePath)));
  await assertSucceeds(addDoc(collection(customer, ...threadPath, "messages"), {
    senderId: "customer-a",
    senderRole: "customer",
    text: "Question",
    createdAt: Timestamp.now(),
  }));
  await assertFails(addDoc(collection(stranger, ...threadPath, "messages"), {
    senderId: "customer-b",
    senderRole: "customer",
    text: "Unauthorized",
    createdAt: Timestamp.now(),
  }));

  const firstCustomer = testEnv.authenticatedContext("customer-c").firestore();
  const firstMessageBatch = writeBatch(firstCustomer);
  firstMessageBatch.set(doc(firstCustomer, "businesses", "shop-a", "chats", "customer-c"), {
    customerId: "customer-c",
    customerName: "Customer C",
    unreadByBusiness: true,
    lastMessage: "First message",
    lastMessageAt: Timestamp.now(),
  });
  firstMessageBatch.set(doc(collection(firstCustomer, "businesses", "shop-a", "chats", "customer-c", "messages")), {
    senderId: "customer-c",
    senderRole: "customer",
    text: "First message",
    createdAt: Timestamp.now(),
  });
  await assertSucceeds(firstMessageBatch.commit());

  await assertFails(addDoc(collection(customer, "businesses", "shop-a", "chats", "orphan-chat", "messages"), {
    senderId: "customer-a",
    senderRole: "customer",
    text: "Orphan",
    createdAt: Timestamp.now(),
  }));
});

test("only approved business members can upload business images", async () => {
  await seedBusiness();
  const owner = testEnv.authenticatedContext("owner").storage();
  const otherUser = testEnv.authenticatedContext("customer-a").storage();
  const unauthenticated = testEnv.unauthenticatedContext().storage();
  const image = new Uint8Array([137, 80, 78, 71]);
  const metadata = { contentType: "image/png" };

  await assertSucceeds(uploadBytes(ref(owner, "businesses/shop-a/photo.png"), image, metadata));
  await assertFails(uploadBytes(ref(otherUser, "businesses/shop-a/unauthorized.png"), image, metadata));
  await assertFails(uploadBytes(ref(unauthenticated, "businesses/shop-a/anonymous.png"), image, metadata));
});

test("an order must use the catalogue's own price and name, and a sensible quantity", async () => {
  await seedBusiness();
  const customer = testEnv.authenticatedContext("buyer").firestore();
  const place = (id, changes = {}) =>
    setDoc(doc(customer, "businesses", "shop-a", "reservations", id), {
      customerId: "buyer",
      customerName: "Buyer",
      productId: "piece-a",
      productTitle: "Sample piece",
      productPrice: 100,
      quantity: 2,
      status: "requested",
      createdAt: serverTimestamp(),
      ...changes,
    });

  await assertSucceeds(place("honest"));
  await assertFails(place("cheap", { productPrice: 1 }));
  await assertFails(place("renamed", { productTitle: "Something else" }));
  await assertFails(place("zero", { quantity: 0 }));
  await assertFails(place("fraction", { quantity: 1.5 }));
  await assertFails(place("huge", { quantity: 1000 }));
  await assertFails(place("backdated", { createdAt: Timestamp.fromMillis(0) }));
});
