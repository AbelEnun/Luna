import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { addDoc, collection, getDocs, query, serverTimestamp, setDoc, doc, where } from "firebase/firestore";
import { Store, ArrowRight, Check, Package, Zap, Crown, Lock, User, Mail, ArrowLeft, Upload, X } from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useLanguage } from "../context/LanguageContext";
import { BUSINESS_CATEGORIES, CURRENCIES, PACKAGES, slugify, money } from "../config";
import { fileToDataUrl } from "../utils/imageHelper";
import LanguageSwitcher from "../components/LanguageSwitcher";
import FirebaseEmailVerification from "../components/FirebaseEmailVerification";

const PACKAGE_ICONS = { starter: Package, growth: Zap, enterprise: Crown };

export default function RegisterBusiness() {
  const { user, login, signup, refreshUserData, sendVerificationEmail } = useAuth();
  const { show } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedPlan = searchParams.get("plan");
  const initialPlan = PACKAGES.some((p) => p.id === requestedPlan) ? requestedPlan : "growth";
  const initialBilling = searchParams.get("billing") === "annual" ? "annual" : "monthly";

  const [step, setStep] = useState(1); // 1=plan, 2=business info, 3=account, 4=verify email
  const [selectedPackage, setSelectedPackage] = useState(initialPlan);
  const [billingPeriod, setBillingPeriod] = useState(initialBilling);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    category: BUSINESS_CATEGORIES[0],
    currency: "ETB",
    logoUrl: "",
    tagline: "",
    aboutText: "",
    phone: "",
    whatsapp: "",
    ownerName: user?.displayName || "",
    ownerEmail: user?.email || "",
    password: "",
    confirmPassword: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [permissionErrorGuide, setPermissionErrorGuide] = useState(false);
  const [pendingSlug, setPendingSlug] = useState("");

  const handleNameChange = (e) => {
    const name = e.target.value;
    setForm((cur) => ({ ...cur, name, slug: cur.slugManual ? cur.slug : slugify(name) }));
  };
  const handleSlugChange = (e) => {
    setForm((cur) => ({ ...cur, slug: slugify(e.target.value), slugManual: true }));
  };
  const update = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setPermissionErrorGuide(false);

    try {
      const slug = slugify(form.slug || form.name);
      if (!slug || slug.length < 2) throw new Error("Please specify a valid URL identifier (at least 2 characters).");

      let ownerUid = user?.uid;
      let ownerEmail = user?.email || form.ownerEmail;
      let isNewAccount = false;

      if (!user) {
        if (!form.password || form.password.length < 6) throw new Error("Password must be at least 6 characters.");
        if (form.password !== form.confirmPassword) throw new Error("Passwords do not match.");
        let newUser;
        try {
          newUser = await signup(form.ownerName, form.ownerEmail, form.password, "business_owner");
          isNewAccount = true;
        } catch (signupErr) {
          if (signupErr.code === "auth/email-already-in-use") {
            try {
              const cred = await login(form.ownerEmail, form.password);
              newUser = cred.user;
            } catch {
              throw new Error("This email is already registered. Please sign in first at /login or verify your password.");
            }
          } else {
            throw signupErr;
          }
        }
        ownerUid = newUser.uid;
        ownerEmail = newUser.email;
      }

      try {
        const existingQuery = query(collection(db, "businesses"), where("slug", "==", slug));
        const existingSnap = await getDocs(existingQuery);
        if (!existingSnap.empty) throw new Error(`The link identifier "${slug}" is already taken.`);
      } catch (slugErr) {
        if (slugErr.message?.includes("already taken")) throw slugErr;
      }

      const pkg = PACKAGES.find((p) => p.id === selectedPackage) || PACKAGES[1];

      const businessData = {
        name: form.name.trim(),
        slug,
        ownerId: ownerUid,
        staffIds: [ownerUid],
        category: form.category,
        currency: form.currency,
        tagline: form.tagline.trim() || `Explore products, offers, and updates from ${form.name.trim()}.`,
        aboutText: form.aboutText.trim() || `${form.name.trim()} offers quality products and dedicated customer service.`,
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        email: ownerEmail,
        logoUrl: form.logoUrl || "",
        accentColor: "#18392f",
        announcement: "Welcome to our new online store.",
        openingHours: "Mon - Sat: 10:00 AM - 7:00 PM",
        status: "pending",
        package: selectedPackage,
        billingCycle: billingPeriod,
        monthlyFee: pkg.price,
        annualFee: pkg.annualPrice,
        subscriptionStatus: "trial",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const newBizRef = await addDoc(collection(db, "businesses"), businessData);

      try {
        await setDoc(
          doc(db, "users", ownerUid),
          {
            role: "business_owner",
            businessId: newBizRef.id,
            businessSlug: slug,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (profileErr) {
        console.warn("Profile update:", profileErr);
      }

      if (isNewAccount) {
        try {
          await sendVerificationEmail();
        } catch (verifErr) {
          console.warn("Could not send verification email:", verifErr);
        }
        setPendingSlug(slug);
        setStep(4);
        return;
      }

      await refreshUserData();
      show(`Application submitted! ${form.name} is pending platform approval.`);
      navigate(`/portal/${slug}`);
    } catch (err) {
      const isPermission = err.code === "permission-denied" || err.message?.includes("insufficient permissions");
      if (isPermission) setPermissionErrorGuide(true);
      setError(err.message || "Failed to register business.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "9px",
    border: "1.5px solid #e2e8f0",
    fontSize: "13.5px",
    outline: "none",
    boxSizing: "border-box",
    background: "#f8fafc",
    color: "#0f172a",
  };
  const labelStyle = {
    display: "block",
    fontSize: "12px",
    fontWeight: 600,
    color: "#334155",
    marginBottom: "4px",
  };

  const STEP_LABELS = [
    t("choosePlan", "Choose Plan"),
    t("businessInfo", "Business Info"),
    t("account", "Account"),
    t("verifyEmail", "Verify Email"),
  ];

  const chosenPkg = PACKAGES.find((p) => p.id === selectedPackage) || PACKAGES[1];
  const isAnnual = billingPeriod === "annual";
  const chosenPrice = isAnnual ? chosenPkg.annualPrice : chosenPkg.price;

  return (
    <div className="auth-shell">
      {/* Left Fixed Luxury Progress Panel */}
      <aside className="auth-left">
        <div className="luna-moon-orb" aria-hidden="true" />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          <Link to="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "9px",
                background: "rgba(252,211,77,0.16)",
                border: "1px solid rgba(252,211,77,0.34)",
                display: "grid",
                placeItems: "center",
                fontSize: "17px",
                fontWeight: 800,
                color: "#fcd34d",
              }}
            >
              L
            </div>
            <div>
              <strong style={{ color: "#ffffff", fontSize: "16px", display: "block" }}>Luna</strong>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Business Onboarding
              </span>
            </div>
          </Link>

          <Link
            to="/platform"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              color: "rgba(255,255,255,0.75)",
              fontSize: "12px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={13} /> {t("home", "Home")}
          </Link>
        </div>

        {/* Live Store & Plan Preview Card */}
        <div>
          <div
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "16px",
              padding: "18px",
              marginBottom: "24px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px" }}>
              <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#fcd34d", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Selected Plan
              </span>
              <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "99px", background: "rgba(52,211,153,0.18)", color: "#6ee7b7" }}>
                30-Day Free Trial
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px" }}>
              <strong style={{ fontSize: "20px", color: "#ffffff" }}>{chosenPkg.name}</strong>
              <span style={{ fontSize: "16px", fontWeight: 800, color: "#fcd34d" }}>
                {money(chosenPrice, chosenPkg.currency)}/{isAnnual ? "yr" : "mo"}
              </span>
            </div>
            <div style={{ marginTop: "8px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: "12px", color: "rgba(255,255,255,0.72)" }}>
              Storefront: <strong>{form.name || "Your Business"}</strong>{" "}
              <code style={{ background: "rgba(0,0,0,0.3)", color: "#86efac", fontSize: "11px", padding: "1px 6px", borderRadius: "4px" }}>
                /store/{form.slug || "your-store"}
              </code>
            </div>
          </div>

          {/* 4-Step Vertical Progress */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {STEP_LABELS.map((label, i) => {
              const num = i + 1;
              const done = step > num;
              const active = step === num;
              return (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "11px" }}>
                  <div
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: "50%",
                      background: done ? "#16a34a" : active ? "#fcd34d" : "rgba(255,255,255,0.1)",
                      color: active ? "#0d1f19" : "#ffffff",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "12px",
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {done ? <Check size={13} /> : num}
                  </div>
                  <span style={{ fontSize: "13.5px", fontWeight: active ? 700 : 500, color: active ? "#ffffff" : done ? "#86efac" : "rgba(255,255,255,0.55)" }}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", color: "rgba(255,255,255,0.6)" }}>
          <span>0% Sales Commission</span>
          <Link to="/login" style={{ color: "#fcd34d", textDecoration: "none", fontWeight: 600 }}>
            Already registered? Sign in →
          </Link>
        </div>
      </aside>

      {/* Right Non-Scrolling Form Workspace */}
      <main className="auth-right">
        <div className="auth-center" style={{ maxWidth: "780px" }}>
          {/* Compact Top Bar on Mobile / Tablet */}
          <div className="auth-mobile-bar">
            <Link to="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#0d1f19", display: "grid", placeItems: "center", fontSize: "15px", fontWeight: 800, color: "#fcd34d" }}>L</div>
              <strong style={{ color: "#0d1f19", fontSize: "16px" }}>Luna</strong>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <LanguageSwitcher />
              <Link to="/login" style={{ fontSize: "12.5px", fontWeight: 700, color: "#18392f", textDecoration: "none" }}>
                Sign in →
              </Link>
            </div>
          </div>

          {/* Mobile Step Pills */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "14px", flexWrap: "wrap" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#15803d", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Step {step} of 4 · {STEP_LABELS[step - 1]}
              </span>
              <h1 style={{ fontFamily: "var(--display, serif)", fontSize: "clamp(22px, 3vw, 28px)", fontWeight: 700, color: "#0d1f19", margin: "2px 0 0" }}>
                {step === 1
                  ? t("chooseYourPlan", "Choose Your Plan")
                  : step === 2
                  ? t("boutiqueIdentity", "Tell Us About Your Business")
                  : step === 3
                  ? t("ownerCredentials", "Create Your Owner Login")
                  : "Verify Your Business Email"}
              </h1>
            </div>
            <div className="hide-xs">
              <LanguageSwitcher />
            </div>
          </div>

          {/* ─── STEP 1: Plan Selection ─── */}
          {step === 1 && (
            <div style={{ background: "#ffffff", borderRadius: "18px", padding: "clamp(18px, 2.8vw, 26px)", border: "1px solid #e2e8f0", boxShadow: "0 10px 28px -12px rgba(15,23,42,0.08)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
                <p style={{ color: "#64748b", fontSize: "13px", margin: 0 }}>
                  {t("upgradeAnytime", "First 30 days are free. You can switch anytime.")}
                </p>

                <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: "99px", padding: "3px", gap: "3px" }}>
                  <button
                    type="button"
                    onClick={() => setBillingPeriod("monthly")}
                    style={{
                      padding: "5px 12px",
                      borderRadius: "99px",
                      border: "none",
                      fontSize: "12px",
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
                      padding: "5px 12px",
                      borderRadius: "99px",
                      border: "none",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      background: billingPeriod === "annual" ? "#0d1f19" : "transparent",
                      color: billingPeriod === "annual" ? "#ffffff" : "#475569",
                    }}
                  >
                    <span>{t("billingAnnual", "Annual")}</span>
                    <span style={{ fontSize: "10px", fontWeight: 800, padding: "1px 6px", borderRadius: "99px", background: "#fcd34d", color: "#0d1f19" }}>
                      2 Mo Free
                    </span>
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "18px" }}>
                {PACKAGES.map((pkg) => {
                  const Icon = PACKAGE_ICONS[pkg.id] || Package;
                  const isSelected = selectedPackage === pkg.id;
                  const shownPrice = isAnnual ? pkg.annualPrice : pkg.price;
                  return (
                    <div
                      key={pkg.id}
                      onClick={() => setSelectedPackage(pkg.id)}
                      style={{
                        border: `2px solid ${isSelected ? pkg.color : "#e2e8f0"}`,
                        borderRadius: "14px",
                        padding: "16px",
                        cursor: "pointer",
                        background: isSelected ? `${pkg.color}08` : "#ffffff",
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: `${pkg.color}15`, display: "grid", placeItems: "center" }}>
                              <Icon size={15} color={pkg.color} />
                            </div>
                            <strong style={{ color: pkg.color, fontSize: "14px" }}>{pkg.name}</strong>
                          </div>
                          {pkg.popular && (
                            <span style={{ fontSize: "9.5px", fontWeight: 800, padding: "2px 7px", borderRadius: "99px", background: "#fcd34d", color: "#0d1f19" }}>
                              POPULAR
                            </span>
                          )}
                        </div>

                        <div style={{ marginBottom: "10px" }}>
                          <span style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a" }}>{shownPrice.toLocaleString()}</span>
                          <span style={{ fontSize: "11.5px", color: "#64748b", marginLeft: "4px" }}>{isAnnual ? "ETB/yr" : "ETB/mo"}</span>
                        </div>

                        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                          {pkg.features.slice(0, 3).map((f, i) => (
                            <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: "6px", marginBottom: "4px", fontSize: "12px", color: "#475569" }}>
                              <Check size={12} color={pkg.color} style={{ flexShrink: 0, marginTop: "2px" }} />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {isSelected && (
                        <div style={{ marginTop: "10px", padding: "5px", background: pkg.color, borderRadius: "7px", textAlign: "center", color: "#ffffff", fontSize: "11.5px", fontWeight: 700 }}>
                          ✓ {t("selectedPlan", "Selected")}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "linear-gradient(135deg, #0d1f19 0%, #18392f 100%)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "11px 22px",
                    fontWeight: 700,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  {t("continueWithPlan", "Continue with")} {chosenPkg.name} <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* ─── STEP 2: Compact Business Info ─── */}
          {step === 2 && (
            <div style={{ background: "#ffffff", borderRadius: "18px", padding: "clamp(18px, 2.8vw, 26px)", border: "1px solid #e2e8f0", boxShadow: "0 10px 28px -12px rgba(15,23,42,0.08)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div className="auth-form-grid-2">
                  <div>
                    <label style={labelStyle}>{t("boutiqueName", "Business Name")} *</label>
                    <input style={inputStyle} value={form.name} onChange={handleNameChange} placeholder="e.g. Horizon Electronics" required />
                  </div>
                  <div>
                    <label style={labelStyle}>{t("customStorefrontLink", "Storefront URL Slug")} *</label>
                    <div style={{ display: "flex", borderRadius: "9px", border: "1.5px solid #e2e8f0", overflow: "hidden", background: "#f8fafc" }}>
                      <span style={{ padding: "9px 10px", background: "#f1f5f9", fontSize: "12.5px", color: "#64748b", borderRight: "1px solid #e2e8f0", whiteSpace: "nowrap" }}>
                        /store/
                      </span>
                      <input
                        value={form.slug}
                        onChange={handleSlugChange}
                        placeholder="horizon-tech"
                        required
                        style={{ flex: 1, padding: "9px 10px", border: "none", outline: "none", fontSize: "13.5px", background: "transparent", color: "#0f172a", minWidth: 0 }}
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-form-grid-2">
                  <div>
                    <label style={labelStyle}>{t("category", "Business Category")}</label>
                    <select value={form.category} onChange={update("category")} style={inputStyle}>
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>{t("currency", "Currency")}</label>
                    <select value={form.currency} onChange={update("currency")} style={inputStyle}>
                      {CURRENCIES.map((cur) => (
                        <option key={cur.code} value={cur.code}>{cur.code} — {cur.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "10px 12px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "9px", border: "1px dashed #cbd5e1", background: "#ffffff", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}>
                      {form.logoUrl ? (
                        <img src={form.logoUrl} alt="Store logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                      ) : (
                        <Store size={17} color="#94a3b8" />
                      )}
                    </div>
                    <div>
                      <strong style={{ display: "block", fontSize: "12.5px", color: "#0f172a" }}>
                        {t("storeLogoOptional", "Store Logo (Optional)")}
                      </strong>
                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                        PNG, JPG, or SVG from your phone or computer
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "7px 12px", borderRadius: "8px", background: "#0d1f19", color: "#ffffff", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
                      <Upload size={13} color="#fcd34d" />
                      <span>{form.logoUrl ? t("changeLogo", "Change") : t("uploadFromDevice", "Upload Logo")}</span>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          try {
                            const dataUrl = await fileToDataUrl(file, 360, 360, 0.85, true);
                            setForm((cur) => ({ ...cur, logoUrl: dataUrl }));
                          } catch {
                            show("Could not read logo image.", "error");
                          }
                        }}
                      />
                    </label>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((cur) => ({ ...cur, logoUrl: "" }))}
                        aria-label="Remove logo"
                        style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", display: "grid", placeItems: "center", cursor: "pointer" }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>{t("shortTagline", "Short Tagline")}</label>
                  <input style={inputStyle} value={form.tagline} onChange={update("tagline")} placeholder="e.g. Trusted smartphones, laptops & accessories" />
                </div>

                <div className="auth-form-grid-2">
                  <div>
                    <label style={labelStyle}>{t("phoneNumber", "Phone Number")}</label>
                    <input style={inputStyle} value={form.phone} onChange={update("phone")} placeholder="+251 91 123 4567" />
                  </div>
                  <div>
                    <label style={labelStyle}>{t("whatsAppNumber", "WhatsApp Link (optional)")}</label>
                    <input style={inputStyle} value={form.whatsapp} onChange={update("whatsapp")} placeholder="https://wa.me/..." />
                  </div>
                </div>

                {error && (
                  <p style={{ margin: 0, color: "#dc2626", fontSize: "12.5px", padding: "9px 12px", background: "#fef2f2", borderRadius: "8px", border: "1px solid #fca5a5" }}>
                    {error}
                  </p>
                )}

                <div style={{ display: "flex", gap: "10px", justifyContent: "space-between", paddingTop: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    style={{ padding: "10px 18px", borderRadius: "10px", border: "1.5px solid #e2e8f0", background: "#ffffff", fontWeight: 600, fontSize: "13.5px", cursor: "pointer", color: "#334155" }}
                  >
                    {t("back", "← Back")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!form.name || !form.slug) {
                        setError("Please fill in business name and URL slug.");
                        return;
                      }
                      setError("");
                      setStep(3);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      background: "linear-gradient(135deg, #0d1f19 0%, #18392f 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "10px 22px",
                      fontWeight: 700,
                      fontSize: "13.5px",
                      cursor: "pointer",
                    }}
                  >
                    {t("continueBtn", "Continue")} <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ─── STEP 3: Owner Account + Submit ─── */}
          {step === 3 && (
            <form
              onSubmit={handleSubmit}
              style={{ background: "#ffffff", borderRadius: "18px", padding: "clamp(18px, 2.8vw, 26px)", border: "1px solid #e2e8f0", boxShadow: "0 10px 28px -12px rgba(15,23,42,0.08)", display: "flex", flexDirection: "column", gap: "14px" }}
            >
              {/* Compact Order Summary Strip */}
              <div style={{ background: "#0d1f19", borderRadius: "12px", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", color: "#ffffff" }}>
                <div>
                  <strong style={{ fontSize: "15px", display: "block" }}>{form.name || "Your Business"}</strong>
                  <code style={{ color: "#86efac", fontSize: "11.5px", background: "rgba(255,255,255,0.08)", padding: "1px 6px", borderRadius: "4px" }}>
                    /store/{form.slug}
                  </code>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ fontSize: "12px", color: "#fcd34d", fontWeight: 700, display: "block" }}>
                    {chosenPkg.name} ({isAnnual ? "Annual" : "Monthly"})
                  </span>
                  <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.72)" }}>
                    {money(chosenPrice, chosenPkg.currency)}/{isAnnual ? "yr" : "mo"} · 30d Free
                  </span>
                </div>
              </div>

              {permissionErrorGuide && (
                <div style={{ padding: "10px 12px", borderRadius: "9px", background: "#fef2f2", border: "1px solid #f87171", color: "#991b1b", fontSize: "12.5px" }}>
                  <strong>Firebase Rules Need Publishing:</strong> Deploy <code>firestore.rules</code> via Firebase CLI.
                </div>
              )}

              {!user ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div className="auth-form-grid-2">
                    <div>
                      <label style={labelStyle}>{t("yourFullName", "Full Name")} *</label>
                      <div style={{ position: "relative" }}>
                        <User size={14} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                        <input value={form.ownerName} onChange={update("ownerName")} placeholder="e.g. Sara K." required style={{ ...inputStyle, paddingLeft: "33px" }} />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>{t("emailAddress", "Email Address")} *</label>
                      <div style={{ position: "relative" }}>
                        <Mail size={14} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                        <input type="email" value={form.ownerEmail} onChange={update("ownerEmail")} placeholder="owner@business.com" required style={{ ...inputStyle, paddingLeft: "33px" }} />
                      </div>
                    </div>
                  </div>

                  <div className="auth-form-grid-2">
                    <div>
                      <label style={labelStyle}>{t("password", "Password")} *</label>
                      <div style={{ position: "relative" }}>
                        <Lock size={14} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                        <input type="password" minLength={6} value={form.password} onChange={update("password")} placeholder="Min 6 chars" required style={{ ...inputStyle, paddingLeft: "33px" }} />
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>{t("confirmPassword", "Confirm Password")} *</label>
                      <div style={{ position: "relative" }}>
                        <Lock size={14} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                        <input type="password" value={form.confirmPassword} onChange={update("confirmPassword")} placeholder="Re-enter password" required style={{ ...inputStyle, paddingLeft: "33px" }} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                  <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: "#0d1f19", display: "grid", placeItems: "center", flexShrink: 0 }}>
                    <Check size={16} color="#86efac" />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, color: "#15803d", fontSize: "13.5px" }}>Signed in as {user.email}</p>
                    <p style={{ margin: 0, color: "#16a34a", fontSize: "12px" }}>This account will own {form.name || "your store"}.</p>
                  </div>
                </div>
              )}

              {error && !permissionErrorGuide && (
                <p style={{ margin: 0, color: "#dc2626", fontSize: "12.5px", padding: "9px 12px", background: "#fef2f2", borderRadius: "8px", border: "1px solid #fca5a5" }}>
                  {error}
                </p>
              )}

              <div style={{ display: "flex", gap: "10px", justifyContent: "space-between", alignItems: "center", paddingTop: "4px" }}>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  style={{ padding: "10px 18px", borderRadius: "10px", border: "1.5px solid #e2e8f0", background: "#ffffff", fontWeight: 600, fontSize: "13.5px", cursor: "pointer", color: "#334155" }}
                >
                  {t("back", "← Back")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: submitting ? "#94a3b8" : "linear-gradient(135deg, #0d1f19 0%, #18392f 100%)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "11px 22px",
                    fontWeight: 700,
                    fontSize: "13.5px",
                    cursor: submitting ? "not-allowed" : "pointer",
                  }}
                >
                  {submitting ? t("submittingApplication", "Submitting…") : (
                    <>
                      Submit Application <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ─── STEP 4: Firebase Email Verification ─── */}
          {step === 4 && (
            <div style={{ maxWidth: "460px", margin: "0 auto", background: "#ffffff", borderRadius: "18px", padding: "clamp(22px, 3vw, 32px)", border: "1px solid #e2e8f0", boxShadow: "0 10px 28px -12px rgba(15,23,42,0.08)" }}>
              <FirebaseEmailVerification
                email={form.ownerEmail || user?.email}
                title="Verify Your Business Email"
                subtitle="Google Firebase has sent a verification email to:"
                onVerified={async () => {
                  await refreshUserData();
                  show(`Application submitted! ${form.name} is verified and pending platform approval.`);
                  navigate(`/portal/${pendingSlug || slugify(form.slug || form.name)}`);
                }}
                onCancel={() => setStep(3)}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
