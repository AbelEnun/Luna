import { useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { money } from "../config";
import { niceMax } from "../utils/salesStats";

const LOCALES = { en: "en-GB", am: "am-ET", ti: "ti-ET", om: "om-ET" };
const compact = (n) => (n >= 10000 ? `${+(n / 1000).toFixed(1)}K` : n.toLocaleString());

/** Daily sales columns, with the value of a day on hover, tap or keyboard focus. */
export default function SalesChart({ daily, currency }) {
  const { t, lang } = useLanguage();
  const [active, setActive] = useState(null);
  const max = niceMax(Math.max(...daily.map((d) => d.total)));
  const label = (d) => d.date.toLocaleDateString(LOCALES[lang], { day: "numeric", month: "short", calendar: "gregory" });
  const last = daily.length - 1;
  const shown = active === null ? null : daily[active];

  return (
    <figure className="sales-chart">
      <div className="sales-chart-plot" onMouseLeave={() => setActive(null)}>
        <span className="sales-chart-tick" style={{ bottom: "100%" }}>{compact(max)}</span>
        <span className="sales-chart-tick" style={{ bottom: "50%" }}>{compact(max / 2)}</span>
        <span className="sales-chart-tick base" style={{ bottom: 0 }}>0</span>
        <div className="sales-chart-bars">
          {daily.map((d, i) => (
            <button
              key={d.key}
              type="button"
              className="sales-chart-band"
              aria-label={`${label(d)}: ${money(d.total, currency)}, ${d.orders} ${t("ordersWord", "orders")}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              <span className={active === i ? "on" : ""} style={{ height: d.total > 0 ? `max(3px, ${(d.total / max) * 100}%)` : 0 }} />
            </button>
          ))}
        </div>
        {shown && (
          <div className="sales-chart-tip" style={{ left: `${Math.min(80, Math.max(20, ((active + 0.5) / daily.length) * 100))}%` }}>
            <strong>{money(shown.total, currency)}</strong>
            <span>{label(shown)} · {shown.orders} {t("ordersWord", "orders")}</span>
          </div>
        )}
      </div>
      <div className="sales-chart-axis" aria-hidden="true">
        <span>{label(daily[0])}</span>
        <span>{label(daily[Math.floor(last / 2)])}</span>
        <span>{t("today", "Today")}</span>
      </div>
      <details className="sales-chart-table">
        <summary>{t("showAsTable", "Show as table")}</summary>
        <table>
          <thead><tr><th>{t("dateCol", "Date")}</th><th>{t("ordersCol", "Orders")}</th><th>{t("salesCol", "Sales")}</th></tr></thead>
          <tbody>
            {[...daily].reverse().map((d) => (
              <tr key={d.key}><td>{label(d)}</td><td>{d.orders}</td><td>{money(d.total, currency)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
