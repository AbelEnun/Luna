import { useEffect } from "react";

/**
 * Observes `[data-reveal]` elements within a container/document and marks them
 * `data-reveal="visible"` as they enter the viewport. Respects reduced-motion
 * and automatically picks up newly rendered items when `depKey` changes.
 */
export function useScrollReveal(depKey = "") {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll("[data-reveal]:not([data-reveal='visible'])"));
    if (nodes.length === 0) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      nodes.forEach((el) => el.setAttribute("data-reveal", "visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-reveal", "visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [depKey]);
}
