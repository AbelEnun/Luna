import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Check,
  Crown,
  Zap,
  Package,
  ArrowUpRight,
  CreditCard,
  Clock,
  CheckCircle,
  AlertCircle,
  Calendar,
  Copy,
  Upload,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { db } from "../../firebase";
import { useAuth } from "../../context/AuthContext";
import { useTenant } from "../../context/TenantContext";
import { useToast } from "../../context/ToastContext";
import { useLanguage } from "../../context/LanguageContext";
import { PACKAGES, getPackage, money } from "../../config";
import { getBusinessEntitlements } from "../../utils/trialHelper";
import { fileToDataUrl } from "../../utils/imageHelper";

const ICONS = { starter: Package, growth: Zap, enterprise: Crown };

export default function PortalSubscription() {
  const { user } = useAuth();
  const { business, businessId } = useTenant();
  const { show } = useToast();
  const { t } = useLanguage();
  const [requesting, setRequesting] = useState(false);

  // Platform receiving accounts configured by Super Admin
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [copiedAcc, setCopiedAcc] = useState("");

  // Submitted payment proofs for this business
  const [proofs, setProofs] = useState([]);
  const [proofsError, setProofsError] = useState("");

  // Payment screenshot upload form
  const [selectedPayPkg, setSelectedPayPkg] = useState("starter");
  const [billingPeriod, setBillingPeriod] = useState("monthly");
  const [accountUsed, setAccountUsed] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [receiptPreview, setReceiptPreview] = useState("");
  const [submittingProof, setSubmittingProof] = useState(false);

  const entitlements = getBusinessEntitlements(business);
  const currentPkg = entitlements.pkg;
  const subStatus = entitlements.isOverdue ? "overdue" : entitlements.subStatus;
  const trialInfo = entitlements.trialInfo;

  useEffect(() => {
    setSelectedPayPkg(business?.upgradeRequested || business?.package || "starter");
    if (business?.billingCycle === "annual" || business?.billingCycle === "monthly") {
      setBillingPeriod(business.billingCycle);
    }
  }, [business?.upgradeRequested, business?.package, business?.billingCycle]);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "platform_settings", "main"),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const accounts = Array.isArray(d.paymentAccounts) ? d.paymentAccounts : [];
        setPaymentAccounts(accounts);
        setPaymentInstructions(d.paymentInstructions || "");
        if (accounts.length > 0) {
          setAccountUsed((prev) => prev || `${accounts[0].provider} (${accounts[0].accountNumber})`);
        }
      },
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!businessId) return;
    const q = query(collection(db, "payment_proofs"), where("businessId", "==", businessId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setProofs(list);
        setProofsError("");
      },
      (err) => {
        setProofsError(err?.message || "Could not load payment receipt status.");
      }
    );
    return () => unsub();
  }, [businessId]);

  const requestUpgrade = async (targetPkgId) => {
    if (!businessId || requesting) return;
    setRequesting(true);
    try {
      await updateDoc(doc(db, "businesses", businessId), {
        upgradeRequested: targetPkgId,
        upgradeRequestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedPayPkg(targetPkgId);
      show(`Upgrade request for ${getPackage(targetPkgId)?.name} plan noted! Upload your payment receipt below to activate.`);
    } catch {
      show("Could not send upgrade request.", "error");
    } finally {
      setRequesting(false);
    }
  };

  const handleCopyAccount = async (accountNumber) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedAcc(accountNumber);
      show(t("accountCopied", "Account number copied!"));
      setTimeout(() => setCopiedAcc(""), 2000);
    } catch {
      show("Could not copy automatically.", "error");
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let dataUrl = await fileToDataUrl(file, 900, 900, 0.72);
      if (dataUrl.length > 650000) {
        dataUrl = await fileToDataUrl(file, 640, 640, 0.58);
      }
      setReceiptPreview(dataUrl);
    } catch {
      show(t("invalidImageFile", "Could not read image file. Please select a JPG or PNG screenshot."), "error");
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!businessId || !user) return;
    if (!receiptPreview) {
      show(t("uploadReceiptFirst", "Please attach a picture or screenshot of your payment receipt."), "error");
      return;
    }

    const chosenPkg = getPackage(selectedPayPkg);
    const dueAmount = billingPeriod === "annual" ? chosenPkg.annualPrice : chosenPkg.price;
    setSubmittingProof(true);
    try {
      await addDoc(collection(db, "payment_proofs"), {
        businessId,
        businessName: business?.name || "",
        businessSlug: business?.slug || "",
        ownerId: user.uid,
        ownerEmail: user.email || business?.email || "",
        packageId: chosenPkg.id,
        packageName: chosenPkg.name,
        billingCycle: billingPeriod,
        amount: dueAmount,
        currency: chosenPkg.currency || "ETB",
        accountUsed: accountUsed.trim() || "Bank / Mobile Transfer",
        reference: reference.trim(),
        note: note.trim(),
        receiptImageUrl: receiptPreview,
        status: "pending",
        createdAt: serverTimestamp(),
      });

      setReference("");
      setNote("");
      setReceiptPreview("");
      show(t("paymentProofSubmitted", "Payment screenshot submitted! Super Admin will verify and activate your subscription shortly."));
    } catch (err) {
      const msg =
        err?.code === "permission-denied"
          ? "Permission denied by Firestore rules. Deploy updated firestore.rules (npx firebase deploy --only firestore:rules)."
          : err?.message || "Could not submit payment screenshot.";
      show(msg, "error");
    } finally {
      setSubmittingProof(false);
    }
  };

  const StatusBanner = () => {
    const banners = {
      trial: {
        bg: "#eff6ff",
        border: "#bfdbfe",
        icon: <Clock size={18} color="#3b82f6" />,
        text: t("trialBannerText", "You are on a free trial. Send your payment screenshot below anytime to activate your paid plan."),
        color: "#1d4ed8",
      },
      active: {
        bg: "#f0fdf4",
        border: "#bbf7d0",
        icon: <CheckCircle size={18} color="#16a34a" />,
        text: t("activeBannerText", "Your subscription is active. Thank you!"),
        color: "#15803d",
      },
      overdue: {
        bg: "#fef2f2",
        border: "#fecaca",
        icon: <AlertCircle size={18} color="#dc2626" />,
        text: t("overdueBannerText", "Your payment is overdue. Transfer to an account below and upload your receipt to reactivate."),
        color: "#dc2626",
      },
    };
    const b = banners[subStatus] || banners.trial;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px 18px", borderRadius: "12px", background: b.bg, border: `1px solid ${b.border}`, marginBottom: "28px" }}>
        {b.icon}
        <p style={{ margin: 0, fontSize: "14px", color: b.color }}>{b.text}</p>
      </div>
    );
  };

  const payingPkgObj = getPackage(selectedPayPkg);

  return (
    <div style={{ maxWidth: "1060px" }}>
      <div className="portal-page-header">
        <div>
          <span className="eyebrow">{t("subscription", "Subscription")}</span>
          <h1>{t("planAndBilling", "Plan and Billing")}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t("manageSubscriptionDesc", "Manage your subscription, copy platform payment accounts, and upload payment screenshots for activation.")}
          </p>
        </div>
      </div>

      <StatusBanner />

      {/* ── Day Counter & First Month Free Trial Card ── */}
      <div
        style={{
          background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
          borderRadius: "16px",
          border: "1.5px solid #e2e8f0",
          padding: "24px 28px",
          marginBottom: "28px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px", marginBottom: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: trialInfo.isTrial ? "rgba(59, 130, 246, 0.12)" : "rgba(22, 163, 74, 0.12)",
                color: trialInfo.isTrial ? "#2563eb" : "#16a34a",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Calendar size={24} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#0f172a" }}>
                  {t("dayActiveLabel", "Day")} {trialInfo.daysActive} {t("sinceCreation", "since creation")}
                </h3>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "99px",
                    background: trialInfo.isTrial ? "#eff6ff" : "#f0fdf4",
                    color: trialInfo.isTrial ? "#2563eb" : "#16a34a",
                    border: trialInfo.isTrial ? "1px solid #bfdbfe" : "1px solid #bbf7d0",
                  }}
                >
                  {trialInfo.isTrial ? t("trialActiveBadge", "Free Trial Active") : t("statusActive", "Active")}
                </span>
              </div>
              <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                Registered on <strong>{trialInfo.createdFormatted}</strong> ·{" "}
                {trialInfo.isTrial ? `${t("firstMonthFree", "Your first month is completely free")} (30 days)` : "30-day complimentary trial concluded"}
              </p>
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "28px", fontWeight: 800, color: trialInfo.isTrial ? "#2563eb" : "#16a34a" }}>
              {trialInfo.isTrial ? `${trialInfo.trialDaysRemaining}d` : `Day ${trialInfo.daysActive}`}
            </div>
            <div style={{ fontSize: "12px", color: "#64748b" }}>
              {trialInfo.isTrial ? t("daysRemainingLabel", "days remaining") : "operational age"}
            </div>
          </div>
        </div>

        {trialInfo.isTrial && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#475569", fontWeight: 600, marginBottom: "6px" }}>
              <span>1st Month Free Trial Progress: Day {trialInfo.daysActive} of 30</span>
              <span>{trialInfo.trialDaysRemaining} days remaining</span>
            </div>
            <div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "99px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${trialInfo.trialProgressPercent}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #3b82f6 0%, #10b981 100%)",
                  borderRadius: "99px",
                  transition: "width 0.4s ease",
                }}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", marginTop: "4px" }}>
              <span>Day 1 (Created)</span>
              <span>Day 30 (Trial Ends {trialInfo.trialEndsFormatted})</span>
            </div>
          </div>
        )}
      </div>

      {/* Current Plan Card */}
      <div className="portal-panel" style={{ marginBottom: "28px", borderTop: `4px solid ${currentPkg?.color}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <span className="eyebrow">{t("currentPlan", "Current Plan")}</span>
            <h2 style={{ color: currentPkg?.color, margin: "4px 0 2px" }}>{currentPkg?.name}</h2>
            <p className="muted" style={{ margin: 0 }}>{currentPkg?.tagline}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "36px", fontWeight: 800, color: "#111" }}>
              {(business?.billingCycle === "annual" ? currentPkg?.annualPrice : currentPkg?.price)?.toLocaleString()}
            </div>
            <div style={{ fontSize: "13px", color: "#6b7280" }}>
              {business?.billingCycle === "annual" ? t("etbPerYearPlan", "ETB per year") : t("etbPerMonthPlan", "ETB per month")}
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", marginTop: "20px", padding: "16px", background: "#f8fafc", borderRadius: "10px" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "4px" }}>{t("maxProducts", "Max Products")}</div>
            <strong style={{ fontSize: "20px", color: currentPkg?.color }}>{currentPkg?.limits?.products === Infinity ? t("unlimited", "Unlimited") : currentPkg?.limits?.products}</strong>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "4px" }}>Staff Accounts</div>
            <strong style={{ fontSize: "20px", color: currentPkg?.color }}>{currentPkg?.limits?.staff === Infinity ? t("unlimited", "Unlimited") : currentPkg?.limits?.staff}</strong>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "4px" }}>{t("status", "Subscription Status")}</div>
            <strong style={{ fontSize: "16px", color: subStatus === "active" ? "#16a34a" : subStatus === "overdue" ? "#dc2626" : "#3b82f6", textTransform: "capitalize" }}>{t(subStatus, subStatus)}</strong>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "4px" }}>Billing</div>
            <strong style={{ fontSize: "16px", textTransform: "capitalize" }}>{business?.billingCycle === "annual" ? "Annual" : "Monthly"}</strong>
            {entitlements.subscriptionEndsFormatted && (
              <div style={{ fontSize: "11px", color: entitlements.isPaidExpired ? "#dc2626" : "#15803d", fontWeight: 600, marginTop: "2px" }}>
                {entitlements.isPaidExpired
                  ? `Expired ${entitlements.subscriptionEndsFormatted}`
                  : `Valid until ${entitlements.subscriptionEndsFormatted} (${entitlements.paidDaysRemaining}d)`}
              </div>
            )}
          </div>
        </div>

        <ul style={{ listStyle: "none", padding: 0, marginTop: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: "6px" }}>
          {currentPkg?.features?.map((f, i) => (
            <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13px", color: "#374151" }}>
              <Check size={14} color={currentPkg?.color} style={{ flexShrink: 0, marginTop: "2px" }} />{f}
            </li>
          ))}
        </ul>
      </div>

      {/* ── Payment Accounts & Receipt Upload Section ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "20px", marginBottom: "28px" }}>
        {/* Left: Platform Payment Accounts set by Super Admin */}
        <div className="portal-panel" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div className="panel-header" style={{ marginBottom: 0 }}>
            <h3 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CreditCard size={17} color="#18392f" />
              <span>{t("paymentAccountsTitle", "1. Transfer to Luna Account")}</span>
            </h3>
          </div>

          <p className="muted" style={{ margin: 0, fontSize: "13.5px" }}>
            {t("transferInstructionHint", "Send your monthly subscription fee to one of the official Luna accounts below, then upload a screenshot of your payment receipt.")}
          </p>

          {paymentAccounts.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {paymentAccounts.map((acc, idx) => (
                <div
                  key={`${acc.provider}-${idx}`}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#18392f", textTransform: "uppercase" }}>
                      {acc.provider || "Bank / Mobile"}
                    </div>
                    {acc.accountName && (
                      <div style={{ fontSize: "12.5px", color: "#475569" }}>{acc.accountName}</div>
                    )}
                    <div style={{ fontSize: "15px", fontWeight: 800, fontFamily: "monospace", color: "#0f172a", marginTop: "2px" }}>
                      {acc.accountNumber}
                    </div>
                  </div>

                  {acc.accountNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopyAccount(acc.accountNumber)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "7px 11px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        background: copiedAcc === acc.accountNumber ? "#16a34a" : "#ffffff",
                        color: copiedAcc === acc.accountNumber ? "#ffffff" : "#18392f",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      {copiedAcc === acc.accountNumber ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedAcc === acc.accountNumber ? t("copied", "Copied") : t("copy", "Copy")}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: "14px", borderRadius: "10px", background: "#fffbeb", border: "1px solid #fde68a", fontSize: "13px", color: "#92400e" }}>
              {paymentInstructions || "Platform admin has not added bank/Telebirr numbers yet. Message Platform Support if you need account details."}
            </div>
          )}

          {paymentAccounts.length > 0 && paymentInstructions && (
            <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "12.5px", color: "#475569", whiteSpace: "pre-line" }}>
              {paymentInstructions}
            </div>
          )}

          <div style={{ marginTop: "auto", padding: "12px 14px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
            <span className="muted">Your Reference Code</span>
            <code style={{ fontWeight: 700 }}>{business?.slug?.toUpperCase()}-{new Date().getFullYear()}</code>
          </div>
        </div>

        {/* Right: Upload Receipt Screenshot */}
        <form onSubmit={handleSubmitProof} className="portal-panel" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div className="panel-header" style={{ marginBottom: 0 }}>
            <h3 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Upload size={17} color="#18392f" />
              <span>{t("uploadPaymentProofTitle", "2. Upload Payment Receipt Picture")}</span>
            </h3>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: "10px" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              <span>{t("planPaidForLabel", "Plan Paid For")}</span>
              <select
                className="portal-input"
                value={selectedPayPkg}
                onChange={(e) => setSelectedPayPkg(e.target.value)}
              >
                {PACKAGES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {money(billingPeriod === "annual" ? p.annualPrice : p.price, p.currency)} / {billingPeriod === "annual" ? "yr" : "mo"}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              <span>{t("billingPeriodLabel", "Billing Cycle")}</span>
              <select
                className="portal-input"
                value={billingPeriod}
                onChange={(e) => setBillingPeriod(e.target.value)}
              >
                <option value="monthly">{t("billingMonthly", "Monthly")}</option>
                <option value="annual">{t("billingAnnual", "Annual (2 Months Free)")}</option>
              </select>
            </label>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
            <span>{t("accountPaidToLabel", "Account / Method Transferred To")}</span>
            {paymentAccounts.length > 0 ? (
              <select
                className="portal-input"
                value={accountUsed}
                onChange={(e) => setAccountUsed(e.target.value)}
              >
                {paymentAccounts.map((acc, idx) => {
                  const val = `${acc.provider} (${acc.accountNumber})`;
                  return (
                    <option key={`${val}-${idx}`} value={val}>
                      {val}
                    </option>
                  );
                })}
                <option value="Other / Bank Transfer">Other / Bank Transfer</option>
              </select>
            ) : (
              <input
                type="text"
                className="portal-input"
                value={accountUsed}
                onChange={(e) => setAccountUsed(e.target.value)}
                placeholder="e.g. CBE / Telebirr"
              />
            )}
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))", gap: "10px" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              <span>{t("txnRefLabel", "Transaction Ref (optional)")}</span>
              <input
                type="text"
                className="portal-input"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. FT2431..."
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
              <span>{t("amountPaidLabel", "Amount Due")}</span>
              <input
                type="text"
                className="portal-input"
                value={money(billingPeriod === "annual" ? payingPkgObj?.annualPrice || 0 : payingPkgObj?.price || 0, payingPkgObj?.currency || "ETB")}
                disabled
                style={{ background: "#f1f5f9", fontWeight: 700 }}
              />
            </label>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
            <span>{t("receiptScreenshotLabel", "Receipt Screenshot / Photo")} *</span>
            {!receiptPreview ? (
              <label
                style={{
                  border: "1.5px dashed #cbd5e1",
                  borderRadius: "12px",
                  padding: "20px",
                  textAlign: "center",
                  cursor: "pointer",
                  background: "#f8fafc",
                  color: "#475569",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <ImageIcon size={24} color="#18392f" />
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  {t("clickToUploadReceipt", "Click to upload payment screenshot (JPG / PNG)")}
                </span>
                <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: "none" }} />
              </label>
            ) : (
              <div style={{ position: "relative", borderRadius: "12px", overflow: "hidden", border: "1px solid #cbd5e1", background: "#f8fafc" }}>
                <img
                  src={receiptPreview}
                  alt="Receipt preview"
                  style={{ width: "100%", maxHeight: "200px", objectFit: "contain", display: "block" }}
                />
                <button
                  type="button"
                  onClick={() => setReceiptPreview("")}
                  aria-label="Remove screenshot"
                  style={{
                    position: "absolute",
                    top: "8px",
                    right: "8px",
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    border: "none",
                    background: "rgba(15,23,42,0.75)",
                    color: "#ffffff",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>
            <span>{t("paymentNoteOptional", "Note for Admin (optional)")}</span>
            <input
              type="text"
              className="portal-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Paid for Growth plan via Telebirr"
            />
          </label>

          <button
            type="submit"
            disabled={submittingProof}
            className="btn"
            style={{ marginTop: "auto", padding: "12px 18px", borderRadius: "10px", fontWeight: 700, fontSize: "14px" }}
          >
            {submittingProof ? t("submitting", "Uploading Receipt…") : t("submitPaymentProofBtn", "Submit Payment Picture for Activation")}
          </button>
        </form>
      </div>

      {/* ── Submitted Payment Proofs History ── */}
      {proofsError && (
        <div style={{ padding: "12px 16px", marginBottom: "20px", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontSize: "13px" }}>
          <strong>Firestore Rules Needed:</strong> {proofsError} — deploy updated <code>firestore.rules</code> (<code>npx firebase deploy --only firestore:rules</code>) to enable payment receipt uploads.
        </div>
      )}
      {proofs.length > 0 && (
        <div className="portal-panel" style={{ marginBottom: "28px" }}>
          <div className="panel-header">
            <h3>{t("submittedReceiptsHistory", "Submitted Payment Receipts")} ({proofs.length})</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {proofs.map((p) => {
              const isApproved = p.status === "approved";
              const isRejected = p.status === "rejected";
              return (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {p.receiptImageUrl && (
                      <img
                        src={p.receiptImageUrl}
                        alt="Receipt"
                        style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                      />
                    )}
                    <div>
                      <strong style={{ fontSize: "14px", color: "#0f172a" }}>
                        {p.packageName} ({p.billingCycle === "annual" ? "Annual" : "Monthly"}) · {money(p.amount, p.currency || "ETB")}
                      </strong>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>
                        {p.accountUsed} {p.reference ? `· Ref: ${p.reference}` : ""}
                      </div>
                      {isRejected && p.rejectionReason && (
                        <div style={{ fontSize: "12px", color: "#b91c1c", marginTop: "2px" }}>
                          {p.rejectionReason}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      padding: "4px 10px",
                      borderRadius: "99px",
                      background: isApproved ? "#dcfce7" : isRejected ? "#fee2e2" : "#fef3c7",
                      color: isApproved ? "#15803d" : isRejected ? "#b91c1c" : "#b45309",
                      textTransform: "uppercase",
                    }}
                  >
                    {isApproved ? t("verifiedActivated", "Verified & Activated") : isRejected ? t("rejected", "Rejected") : t("pendingVerification", "Pending Review")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upgrade Options */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
        <h3 style={{ margin: 0 }}>Available Plans</h3>
        <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: "99px", padding: "3px", gap: "3px" }}>
          <button
            type="button"
            onClick={() => setBillingPeriod("monthly")}
            style={{
              padding: "6px 13px", borderRadius: "99px", border: "none", fontSize: "12px", fontWeight: 700, cursor: "pointer",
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
              padding: "6px 13px", borderRadius: "99px", border: "none", fontSize: "12px", fontWeight: 700, cursor: "pointer",
              background: billingPeriod === "annual" ? "#0d1f19" : "transparent",
              color: billingPeriod === "annual" ? "#ffffff" : "#475569",
            }}
          >
            {t("billingAnnual", "Annual")} (2 Mo Free)
          </button>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "16px" }}>
        {PACKAGES.map((pkg) => {
          const Icon = ICONS[pkg.id] || Package;
          const isCurrent = pkg.id === business?.package;
          const isHigher = pkg.price > (currentPkg?.price || 0);
          const isAnnual = billingPeriod === "annual";
          const shownPrice = isAnnual ? pkg.annualPrice : pkg.price;
          return (
            <div key={pkg.id} style={{ border: `2px solid ${isCurrent ? pkg.color : "#e2e8f0"}`, borderRadius: "14px", padding: "20px", position: "relative", background: isCurrent ? `${pkg.color}06` : "#fff" }}>
              {isCurrent && (
                <div style={{ position: "absolute", top: "-10px", right: "16px", background: pkg.color, color: "#fff", padding: "2px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: 700 }}>CURRENT PLAN</div>
              )}
              {pkg.popular && !isCurrent && (
                <div style={{ position: "absolute", top: "-10px", right: "16px", background: "#f59e0b", color: "#fff", padding: "2px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: 700 }}>POPULAR</div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "9px", background: `${pkg.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={18} color={pkg.color} />
                </div>
                <div>
                  <strong style={{ color: pkg.color }}>{pkg.name}</strong>
                  <div style={{ fontSize: "20px", fontWeight: 800, color: "#111" }}>
                    {shownPrice.toLocaleString()}{" "}
                    <span style={{ fontSize: "12px", fontWeight: 400, color: "#6b7280" }}>
                      {isAnnual ? "ETB/yr" : "ETB/mo"}
                    </span>
                  </div>
                </div>
              </div>
              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px" }}>
                {pkg.features.slice(0, 4).map((f, i) => (
                  <li key={i} style={{ display: "flex", gap: "7px", fontSize: "12px", color: "#374151", padding: "3px 0" }}>
                    <Check size={12} color={pkg.color} style={{ flexShrink: 0, marginTop: "2px" }} />{f}
                  </li>
                ))}
              </ul>
              {isCurrent ? (
                <div style={{ padding: "8px", background: pkg.color, borderRadius: "8px", textAlign: "center", color: "#fff", fontSize: "13px", fontWeight: 600 }}>{t("selectedPlan", "Your Current Plan")}</div>
              ) : isHigher ? (
                <button
                  onClick={() => requestUpgrade(pkg.id)}
                  disabled={requesting || business?.upgradeRequested === pkg.id}
                  style={{ width: "100%", padding: "9px", background: pkg.color, color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                >
                  {business?.upgradeRequested === pkg.id ? t("upgradeRequested", "Request Sent!") : <><ArrowUpRight size={14} /> {t("requestUpgrade", "Request Upgrade")}</>}
                </button>
              ) : (
                <div style={{ padding: "8px", background: "#f1f5f9", borderRadius: "8px", textAlign: "center", color: "#6b7280", fontSize: "13px" }}>Downgrade — contact support</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
