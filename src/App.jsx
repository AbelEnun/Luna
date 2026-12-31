import { lazy, Suspense } from "react";
import { Route, Routes, Navigate, Link, useLocation } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import { TenantProvider, useTenant } from "./context/TenantContext";
import { getBusinessEntitlements } from "./utils/trialHelper";
import { recordStoreNavigationOrigin } from "./utils/navOrigin";
import { useLanguage } from "./context/LanguageContext";
import StoreHeader from "./components/StoreHeader";
import StoreFooter from "./components/StoreFooter";
import StoreTabBar, { useStoreBottomBar } from "./components/StoreTabBar";
import "./storefront.css";
import NotFound from "./pages/NotFound";
import { useAuth } from "./context/AuthContext";

const PlatformHome = lazy(() => import("./pages/PlatformHome"));
const RegisterBusiness = lazy(() => import("./pages/RegisterBusiness"));
const Login = lazy(() => import("./pages/Login"));
const AccountSettings = lazy(() => import("./pages/AccountSettings"));
const SuperAdminGuard = lazy(() => import("./components/SuperAdminGuard"));
const SuperAdmin = lazy(() => import("./pages/superadmin/SuperAdmin"));
const PortalGuard = lazy(() => import("./components/PortalGuard"));
const PortalLayout = lazy(() => import("./components/PortalLayout"));
const PortalOverview = lazy(() => import("./pages/portal/PortalOverview"));
const PortalProducts = lazy(() => import("./pages/portal/PortalProducts"));
const PortalReservations = lazy(() => import("./pages/portal/PortalReservations"));
const PortalInbox = lazy(() => import("./pages/portal/PortalInbox"));
const PortalBranding = lazy(() => import("./pages/portal/PortalBranding"));
const PortalSubscription = lazy(() => import("./pages/portal/PortalSubscription"));
const PortalSupport = lazy(() => import("./pages/portal/PortalSupport"));
const StoreAiAssistant = lazy(() => import("./components/StoreAiAssistant"));
const StoreHome = lazy(() => import("./pages/store/StoreHome"));
const StoreProductPage = lazy(() => import("./pages/store/StoreProductPage"));
const StoreReserve = lazy(() => import("./pages/store/StoreReserve"));
const StoreWishlist = lazy(() => import("./pages/store/StoreWishlist"));
const StoreReservations = lazy(() => import("./pages/store/StoreReservations"));
const StoreChat = lazy(() => import("./pages/store/StoreChat"));

function PageLoader() {
  return (
    <main style={{ minHeight: "65vh", display: "grid", placeItems: "center", background: "#f8fafc" }}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: "40px",
            height: "40px",
            borderRadius: "10px",
            background: "#0d1f19",
            color: "#fcd34d",
            display: "grid",
            placeItems: "center",
            fontWeight: 800,
            fontSize: "18px",
            margin: "0 auto 10px",
          }}
        >
          L
        </div>
        <p style={{ margin: 0, fontSize: "13px", color: "#64748b", fontWeight: 600 }}>Loading…</p>
      </div>
    </main>
  );
}

function StorefrontAccessGate({ children }) {
  const { business, slug, loading, isOwner, isSuperAdmin, cameFromLuna } = useTenant();
  const { t } = useLanguage();

  if (loading) {
    return <PageLoader />;
  }

  // Store pages rely on `business` being loaded, so never render them without it.
  if (!business) {
    return (
      <main className="page narrow center" style={{ padding: "100px 24px" }}>
        <h1 style={{ fontFamily: "var(--display)", fontSize: "32px", marginBottom: "10px" }}>
          {t("storeNotFoundTitle", "Store Not Available")}
        </h1>
        <p className="muted" style={{ marginBottom: "24px" }}>
          {t("storeNotFoundDesc", "We could not load this store. Check the link or your connection and try again.")}
        </p>
        <Link to="/platform" className="btn">
          {t("browseLunaMarketplace", "Browse Luna Marketplace")}
        </Link>
      </main>
    );
  }

  const isRejected = business.status === "rejected";
  const isPending = business.status === "pending";
  const isBlocked = isRejected || isPending || business.status === "suspended";
  const entitlements = getBusinessEntitlements(business);
  if (entitlements.hasStoreAccess && !isBlocked) {
    return (
      <>
        {children}
        <Suspense fallback={null}>
          <StoreAiAssistant />
        </Suspense>
      </>
    );
  }

  if (isOwner || isSuperAdmin) {
    return (
      <>
        <div
          style={{
            background: "#991b1b",
            color: "#ffffff",
            padding: "10px 20px",
            fontSize: "13px",
            textAlign: "center",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong>{t("ownerPreviewPausedNote", "Owner Preview Only:")}</strong>{" "}
            {isPending
              ? t("storefrontPendingOwnerBanner", "Your store is waiting for approval, so only you can see it.")
              : isRejected
              ? t("storefrontRejectedOwnerBanner", "Your business application was not approved, so customers cannot see this store. Please contact platform support.")
              : isBlocked
              ? t("suspendedBannerDesc", "Your business is temporarily suspended. Please contact platform support.")
              : t(
                  "storefrontPausedOwnerBanner",
                  "Your 30-day trial ended or subscription is overdue — customers currently see a paused storefront screen."
                )}
          </span>
          <Link
            to={isBlocked ? `/portal/${slug}/support` : `/portal/${slug}/subscription`}
            style={{
              background: "#ffffff",
              color: "#991b1b",
              padding: "4px 12px",
              borderRadius: "99px",
              fontWeight: 700,
              fontSize: "12px",
              textDecoration: "none",
            }}
          >
            {isBlocked ? t("platformSupport", "Platform Support") : t("activatePlanCta", "Activate Plan")} →
          </Link>
        </div>
        {children}
        <Suspense fallback={null}>
          <StoreAiAssistant />
        </Suspense>
      </>
    );
  }

  return (
    <main style={{ minHeight: "72vh", display: "grid", placeItems: "center", padding: "40px 20px", background: "#f8f6f1" }}>
      <div
        style={{
          maxWidth: "520px",
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "18px",
          padding: "36px 28px",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(15,23,42,0.06)",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "#fef2f2",
            color: "#dc2626",
            display: "grid",
            placeItems: "center",
            fontWeight: 800,
            fontSize: "22px",
            margin: "0 auto 16px",
          }}
        >
          !
        </div>
        <h1 style={{ fontFamily: "var(--display)", fontSize: "28px", margin: "0 0 10px", color: "#0f172a" }}>
          {t("storefrontPausedTitle", "Storefront Temporarily Paused")}
        </h1>
        <p style={{ color: "#64748b", fontSize: "14.5px", lineHeight: 1.6, margin: "0 0 24px" }}>
          {isBlocked
            ? t("storefrontUnavailableDesc", "This store is not available right now.")
            : t(
                "storefrontPausedCustomerDesc",
                `${business.name} is currently updating its Luna subscription. Please check back shortly or explore other businesses on Luna.`
              )}
        </p>
        <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
          {cameFromLuna && (
            <Link to="/platform" className="btn" style={{ padding: "10px 20px", borderRadius: "10px", fontSize: "13.5px", fontWeight: 700 }}>
              {t("browseLunaMarketplace", "Browse Luna Marketplace")}
            </Link>
          )}
          <Link to="/login" className="btn ghost" style={{ padding: "10px 18px", borderRadius: "10px", fontSize: "13.5px", fontWeight: 600 }}>
            {t("storeOwnerSignIn", "Store Owner Sign In")}
          </Link>
        </div>
      </div>
    </main>
  );
}

function StoreWrapper() {
  return (
    <TenantProvider>
      <StorePages />
    </TenantProvider>
  );
}

function StorePages() {
  const { visible, focused } = useStoreBottomBar();
  return (
    <div className={`sf-shell ${visible ? "sf-has-bar" : ""} ${focused ? "sf-no-ai" : ""}`}>
      <StoreHeader />
      <StorefrontAccessGate>
        <Routes>
          <Route index element={<StoreHome />} />
          <Route path="product/:id" element={<StoreProductPage />} />
          <Route path="product/:id/reserve" element={<StoreReserve />} />
          <Route path="wishlist" element={<StoreWishlist />} />
          <Route path="reservations" element={<StoreReservations />} />
          <Route path="chat" element={<StoreChat />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </StorefrontAccessGate>
      <StoreFooter />
      <StoreTabBar />
    </div>
  );
}

function PortalWrapper() {
  return (
    <TenantProvider>
      <PortalGuard>
        <PortalLayout />
      </PortalGuard>
    </TenantProvider>
  );
}

function LegacyAdminRedirect() {
  const { myBusinessSlug, user, isSuperAdmin } = useAuth();
  if (isSuperAdmin) {
    return <Navigate to="/super-admin" replace />;
  }
  if (myBusinessSlug) {
    return <Navigate to={`/portal/${myBusinessSlug}`} replace />;
  }
  return <Navigate to={user ? "/" : "/login"} replace />;
}

function RootRoute() {
  const { user, isSuperAdmin, myBusinessSlug, loading } = useAuth();

  if (loading) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8f6f1" }}>
        <div style={{ textAlign: "center", color: "#18392f" }}>
          <div style={{
            width: "44px", height: "44px", borderRadius: "12px", background: "#0d1f19",
            color: "#fcd34d", display: "grid", placeItems: "center", fontWeight: 800,
            fontSize: "20px", margin: "0 auto 12px"
          }}>L</div>
          <p style={{ margin: 0, fontSize: "13px", color: "#64748b", fontWeight: 600 }}>Loading Luna…</p>
        </div>
      </main>
    );
  }

  if (isSuperAdmin) {
    return <Navigate to="/super-admin" replace />;
  }
  if (user && myBusinessSlug) {
    return <Navigate to={`/portal/${myBusinessSlug}`} replace />;
  }
  return <PlatformHome />;
}

export default function App() {
  const location = useLocation();
  recordStoreNavigationOrigin(location.pathname, location.state);

  return (
    <>
      <ScrollToTop />
      <PwaInstallPrompt />
      <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route path="/" element={<RootRoute />} />
      <Route path="/platform" element={<PlatformHome />} />
      <Route path="/register-business" element={<RegisterBusiness />} />
      <Route path="/login" element={<Login />} />
      <Route path="/account" element={<AccountSettings />} />

      <Route path="/super-admin" element={<SuperAdminGuard><SuperAdmin /></SuperAdminGuard>} />

      <Route path="/portal" element={<LegacyAdminRedirect />} />
      <Route path="/dashboard" element={<LegacyAdminRedirect />} />
      <Route path="/portal/:slug" element={<PortalWrapper />}>
        <Route index element={<PortalOverview />} />
        <Route path="products" element={<PortalProducts />} />
        <Route path="reservations" element={<PortalReservations />} />
        <Route path="inbox" element={<PortalInbox />} />
        <Route path="branding" element={<PortalBranding />} />
        <Route path="subscription" element={<PortalSubscription />} />
        <Route path="support" element={<PortalSupport />} />
      </Route>

      <Route path="/store/:slug/*" element={<StoreWrapper />} />

      <Route path="/admin/*" element={<LegacyAdminRedirect />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
      </Suspense>
    </>
  );
}
