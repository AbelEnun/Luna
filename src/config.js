export const PACKAGES = [
  {
    id: "starter", name: "Starter",
    tagline: "Perfect for new shops & small businesses launching online",
    price: 499, annualPrice: 4990, currency: "ETB", billingCycle: "month", color: "#4f46e5",
    features: [
      "Up to 30 catalog items", "Public storefront link (/store/:slug)",
      "Order & pickup hold requests", "Real-time 1-on-1 customer chat",
      "4 languages: English, አማርኛ, ትግርኛ, Afaan Oromoo", "Email & portal support",
    ],
    limits: { products: 30, staff: 1 }, popular: false,
  },
  {
    id: "growth", name: "Growth",
    tagline: "For growing businesses scaling sales & inventory",
    price: 999, annualPrice: 9990, currency: "ETB", billingCycle: "month", color: "#18392f",
    features: [
      "Up to 200 catalog items", "Customers can save items for later",
      "Custom logo, hero banner & accent color", "AI storefront & business portal assistant",
      "Inventory valuation analytics", "Priority support",
    ],
    limits: { products: 200, staff: 3 }, popular: true,
  },
  {
    id: "enterprise", name: "Enterprise",
    tagline: "Full-featured ERP & unlimited catalog for established brands",
    price: 1999, annualPrice: 19990, currency: "ETB", billingCycle: "month", color: "#a8874f",
    features: [
      "Unlimited catalog items", "Full ERP: SKUs, margins & auto stock sync",
      "AI product auto-fill, voice & image tools", "Custom branding & store announcements",
      "Dedicated onboarding assistance", "2-hour priority support",
    ],
    limits: { products: Infinity, staff: Infinity }, popular: false,
  },
];
export const BUSINESS_CATEGORIES = [
  "Electronics & Gadgets",
  "Boutique & Fashion",
  "Shoes & Footwear",
  "Beauty & Cosmetics",
  "Home, Decor & Furniture",
  "Grocery, Food & Bakery",
  "Health & Pharmacy",
  "Bags, Leather & Accessories",
  "Jewelry & Watches",
  "Books, Art & Gifts",
  "Services & Repair",
  "General Retail & Other",
];
export const CURRENCIES = [
  { code: "ETB", symbol: "ETB", name: "Ethiopian Birr" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "EUR", name: "Euro" },
  { code: "GBP", symbol: "GBP", name: "British Pound" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
];
export const APPLICATION_STATUS = {
  pending:   { label: "Pending Review", color: "#f59e0b", bg: "#fef3c7" },
  approved:  { label: "Active",         color: "#16a34a", bg: "#dcfce7" },
  rejected:  { label: "Rejected",       color: "#dc2626", bg: "#fee2e2" },
  suspended: { label: "Suspended",      color: "#6b7280", bg: "#f3f4f6" },
};
export const CATEGORIES = [
  "Electronics",
  "Phones & Accessories",
  "Computers & Audio",
  "Clothing & Fashion",
  "Shoes & Bags",
  "Beauty & Personal Care",
  "Home & Appliances",
  "Food & Beverages",
  "Accessories & Gifts",
  "Services",
  "Other",
];
export const DEFAULT_BUSINESS = {
  name: "Luna Demo Store", slug: "luna-store",
  tagline: "Quality products and trusted local service, available to browse and reserve online.",
  logoUrl: "", heroImageUrl: "", heroTitle: "Welcome to our store",
  aboutText: "Browse our live catalog, reserve items for pickup, or chat directly with our team.",
  category: "General Retail & Other", phone: "+251 91 123 4567",
  whatsapp: "https://wa.me/251911234567", telegram: "https://t.me/lunabusiness",
  instagram: "https://instagram.com/lunabusiness", email: "contact@lunabusiness.com",
  address: "Bole Medhanialem, Addis Ababa",
  openingHours: "Mon - Sat: 9:00 AM - 8:00 PM", currency: "ETB",
  announcement: "New items added weekly — message us anytime for inquiries.",
  accentColor: "#18392f", status: "approved", package: "growth",
};
export const DEFAULT_SHOP = DEFAULT_BUSINESS;
export const SHOP = DEFAULT_SHOP;
export const money = (n, currency = "ETB") =>
  `${Number(n || 0).toLocaleString()} ${currency || ""}`.trim();
export const slugify = (text) =>
  String(text || "").toLowerCase().trim()
    .replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
export const getPackage = (id) => PACKAGES.find((p) => p.id === id) || PACKAGES[0];
