const AI_ENDPOINT = (import.meta.env.VITE_AI_ENDPOINT || "").trim().replace(/\/+$/, "");

export function isAiConfigured() {
  return Boolean(AI_ENDPOINT);
}

/**
 * Calls Luna's Cloudflare Worker AI proxy (which safely holds GEMINI_API_KEY).
 */
export async function askLunaAi({ mode = "storefront_assistant", messages = [], prompt = "", context = {} }) {
  if (!AI_ENDPOINT) {
    throw new Error("AI assistant is not configured yet (VITE_AI_ENDPOINT missing).");
  }

  const res = await fetch(AI_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode,
      messages,
      prompt,
      context,
    }),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error(`AI request failed (${res.status}).`);
  }

  if (!res.ok) {
    throw new Error(data?.error || `AI request failed (${res.status}).`);
  }

  return data?.reply || "";
}

/**
 * Generates structured catalog copy (description, category, sizes) from a product title.
 */
export async function generateProductCopy({
  title,
  brand = "",
  category = "",
  currency = "ETB",
  categories = [],
  language = "English",
}) {
  const raw = await askLunaAi({
    mode: "catalog_copilot",
    prompt: `Product title: ${title}${brand ? `, Brand: ${brand}` : ""}${category ? `, Current category: ${category}` : ""}`,
    context: {
      currency,
      categories,
      language,
    },
  });

  const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const parsed = JSON.parse(cleaned);
  return {
    description: typeof parsed.description === "string" ? parsed.description.trim() : "",
    category: typeof parsed.category === "string" ? parsed.category.trim() : "",
    sizes: typeof parsed.sizes === "string" ? parsed.sizes.trim() : "",
  };
}
