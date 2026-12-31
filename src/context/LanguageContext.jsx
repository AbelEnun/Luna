import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from "react";
import en from "../locales/en.js";

export const LANGUAGES = [
  { code: "en", name: "English", label: "EN", flag: "🇬🇧" },
  { code: "am", name: "አማርኛ",   label: "አማ", flag: "🇪🇹" },
  { code: "ti", name: "ትግርኛ",   label: "ትግ", flag: "🇪🇹" },
  { code: "om", name: "Afaan Oromoo", label: "OM", flag: "🇪🇹" },
];

// English ships with the app; other languages download only when chosen.
const LOADERS = {
  am: () => import("../locales/am.js"),
  ti: () => import("../locales/ti.js"),
  om: () => import("../locales/om.js"),
};

const loadDictionary = async (code) => (LOADERS[code] ? (await LOADERS[code]()).default : en);

const savedLanguage = () => {
  try {
    return localStorage.getItem("boutique_language") || "en";
  } catch {
    return "en";
  }
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [{ lang, dict }, setLanguage] = useState({ lang: "en", dict: en });
  const [ready, setReady] = useState(() => !LOADERS[savedLanguage()]);
  const requestRef = useRef(0);

  const setLang = useCallback(async (nextLang) => {
    if (!LANGUAGES.some((l) => l.code === nextLang)) return;
    const request = ++requestRef.current;
    try {
      const nextDict = await loadDictionary(nextLang);
      if (request !== requestRef.current) return; // a newer choice was made meanwhile
      setLanguage({ lang: nextLang, dict: nextDict });
      try {
        localStorage.setItem("boutique_language", nextLang);
      } catch {
        // storage can be unavailable in private browsing
      }
    } catch (err) {
      console.warn("Could not load language:", err);
    }
  }, []);

  useEffect(() => {
    const saved = savedLanguage();
    if (LOADERS[saved]) setLang(saved).finally(() => setReady(true));
  }, [setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Translation helper function
  const t = useCallback(
    (key, fallback = "") => {
      if (dict[key] !== undefined) return dict[key];
      if (en[key] !== undefined) return en[key];
      return fallback || key;
    },
    [dict]
  );

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      languages: LANGUAGES,
      currentLanguage: LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0],
      isEthiopic: lang === "am" || lang === "ti",
    }),
    [lang, setLang, t]
  );

  return <LanguageContext.Provider value={value}>{ready ? children : null}</LanguageContext.Provider>;
}

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};

