import { useLanguage } from "../context/LanguageContext";

export default function SizePicker({ sizes, value, onChange, missing }) {
  const { t } = useLanguage();
  return (
    <fieldset className="sf-field" aria-describedby={missing ? "size-missing" : undefined}>
      <legend>{t("chooseSize", "Choose a size or option")}</legend>
      <div className="sf-options">
        {sizes.map((s) => (
          <label key={s}>
            <input type="radio" name="size" value={s} checked={value === s} onChange={() => onChange(s)} />
            <span>{s}</span>
          </label>
        ))}
      </div>
      {missing && <small id="size-missing" className="sf-need" role="alert">{t("sizeRequired", "Please choose one before reserving.")}</small>}
    </fieldset>
  );
}
