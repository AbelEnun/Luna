import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Ensures that whenever the route pathname changes,
 * the window and fixed dashboard scroll containers reset to top (0, 0).
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });

    document.querySelectorAll(".portal-scroll-area, .superadmin-canvas").forEach((el) => {
      el.scrollTop = 0;
    });
  }, [pathname]);

  return null;
}
