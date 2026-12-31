import { Link } from "react-router-dom";
import { useTenant } from "../context/TenantContext";
import { useLanguage } from "../context/LanguageContext";

export default function ProductMissing() {
  const { slug } = useTenant();
  const { t } = useLanguage();
  return (
    <main className="sf">
      <div className="sf-wrap">
        <div className="sf-empty">
          <strong>{t("pieceNotFound", "Item Not Found")}</strong>
          {t("itemGone", "This item is no longer available in this store.")}
          <div><Link to={`/store/${slug}`} className="sf-btn">{t("returnToShowroom", "Return to Storefront")}</Link></div>
        </div>
      </div>
    </main>
  );
}
