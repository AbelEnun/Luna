const parse = (hex) => {
  const m = /^#?([\da-f]{6})$/i.exec(hex || "");
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
};

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastWithWhite = (hex) => 1.05 / (luminance(parse(hex) || [0, 0, 0]) + 0.05);

/** The shop's accent colour, darkened just enough for white text on it to be readable (WCAG AA). */
export function readableAccent(hex, fallback = "#18392f") {
  let rgb = parse(hex);
  if (!rgb) return fallback;
  while (1.05 / (luminance(rgb) + 0.05) < 4.5) rgb = rgb.map((v) => Math.floor(v * 0.95));
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
