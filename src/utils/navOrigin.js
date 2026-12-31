let lastLocationPath = null;

function isLunaOriginPath(pathname = "") {
  return pathname === "/" || pathname === "/platform" || pathname === "/super-admin";
}

function extractStoreSlug(pathname = "") {
  const match = /^\/store\/([^/?#]+)/i.exec(pathname);
  return match ? match[1].toLowerCase() : "";
}

/**
 * Tracks synchronously on navigation whether a visitor entered `/store/:slug`
 * through Luna platform routes (`/`, `/platform`, `/super-admin`, or state.fromLuna).
 * Direct store visitors (e.g. external links) do not see back-links to Luna.
 */
export function recordStoreNavigationOrigin(pathname, state) {
  if (typeof window === "undefined") return;
  if (lastLocationPath === pathname) return;

  const slug = extractStoreSlug(pathname);
  if (slug) {
    const key = `luna_via_${slug}`;
    if (state?.fromLuna === true || (lastLocationPath !== null && isLunaOriginPath(lastLocationPath))) {
      try {
        window.sessionStorage.setItem(key, "1");
      } catch {
        // Ignore storage restrictions
      }
    } else if (lastLocationPath === null) {
      const navEntry = window.performance?.getEntriesByType?.("navigation")?.[0];
      if (navEntry?.type !== "reload") {
        try {
          window.sessionStorage.removeItem(key);
        } catch {
          // Ignore storage restrictions
        }
      }
    }
  }

  lastLocationPath = pathname;
}

export function didEnterStoreViaLuna(slug, state) {
  if (!slug) return false;
  if (state?.fromLuna === true) return true;
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(`luna_via_${slug.toLowerCase()}`) === "1";
  } catch {
    return false;
  }
}
