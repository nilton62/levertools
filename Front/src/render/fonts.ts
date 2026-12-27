import type { Block, ThemeId } from "@/lib/api/types";

export type FontCategory = "Sans" | "Serif" | "Display" | "Script";

export interface FontOption {
  id: string;
  label: string;
  family: string;
  stack: string;
  category: FontCategory;
  /** Pesos solicitados a Google Fonts. `null` deja solo el 400 por defecto. */
  weights: string | null;
}

export const FONT_OPTIONS: readonly FontOption[] = [
  // Sans
  { id: "inter", label: "Inter", family: "Inter", stack: "Inter, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "poppins", label: "Poppins", family: "Poppins", stack: "Poppins, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "montserrat", label: "Montserrat", family: "Montserrat", stack: "Montserrat, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "roboto", label: "Roboto", family: "Roboto", stack: "Roboto, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "open-sans", label: "Open Sans", family: "Open Sans", stack: "'Open Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "lato", label: "Lato", family: "Lato", stack: "Lato, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "raleway", label: "Raleway", family: "Raleway", stack: "Raleway, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "nunito", label: "Nunito", family: "Nunito", stack: "Nunito, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "nunito-sans", label: "Nunito Sans", family: "Nunito Sans", stack: "'Nunito Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "manrope", label: "Manrope", family: "Manrope", stack: "Manrope, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "dm-sans", label: "DM Sans", family: "DM Sans", stack: "'DM Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "plus-jakarta-sans", label: "Plus Jakarta Sans", family: "Plus Jakarta Sans", stack: "'Plus Jakarta Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "outfit", label: "Outfit", family: "Outfit", stack: "Outfit, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "sora", label: "Sora", family: "Sora", stack: "Sora, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "space-grotesk", label: "Space Grotesk", family: "Space Grotesk", stack: "'Space Grotesk', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "rubik", label: "Rubik", family: "Rubik", stack: "Rubik, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "work-sans", label: "Work Sans", family: "Work Sans", stack: "'Work Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "figtree", label: "Figtree", family: "Figtree", stack: "Figtree, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "karla", label: "Karla", family: "Karla", stack: "Karla, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "mulish", label: "Mulish", family: "Mulish", stack: "Mulish, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "urbanist", label: "Urbanist", family: "Urbanist", stack: "Urbanist, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "barlow", label: "Barlow", family: "Barlow", stack: "Barlow, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "archivo", label: "Archivo", family: "Archivo", stack: "Archivo, system-ui, sans-serif", category: "Sans", weights: "400;700" },
  { id: "public-sans", label: "Public Sans", family: "Public Sans", stack: "'Public Sans', system-ui, sans-serif", category: "Sans", weights: "400;700" },

  // Display
  { id: "oswald", label: "Oswald", family: "Oswald", stack: "Oswald, Impact, sans-serif", category: "Display", weights: "400;700" },
  { id: "bebas-neue", label: "Bebas Neue", family: "Bebas Neue", stack: "'Bebas Neue', Impact, sans-serif", category: "Display", weights: null },
  { id: "anton", label: "Anton", family: "Anton", stack: "Anton, Impact, sans-serif", category: "Display", weights: null },
  { id: "archivo-black", label: "Archivo Black", family: "Archivo Black", stack: "'Archivo Black', Impact, sans-serif", category: "Display", weights: null },
  { id: "righteous", label: "Righteous", family: "Righteous", stack: "Righteous, system-ui, sans-serif", category: "Display", weights: null },
  { id: "fredoka", label: "Fredoka", family: "Fredoka", stack: "Fredoka, system-ui, sans-serif", category: "Display", weights: "400;700" },
  { id: "comfortaa", label: "Comfortaa", family: "Comfortaa", stack: "Comfortaa, system-ui, sans-serif", category: "Display", weights: "400;700" },

  // Serif
  { id: "playfair-display", label: "Playfair Display", family: "Playfair Display", stack: "'Playfair Display', Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "merriweather", label: "Merriweather", family: "Merriweather", stack: "Merriweather, Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "lora", label: "Lora", family: "Lora", stack: "Lora, Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "libre-baskerville", label: "Libre Baskerville", family: "Libre Baskerville", stack: "'Libre Baskerville', Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "cormorant-garamond", label: "Cormorant Garamond", family: "Cormorant Garamond", stack: "'Cormorant Garamond', Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "dm-serif-display", label: "DM Serif Display", family: "DM Serif Display", stack: "'DM Serif Display', Georgia, serif", category: "Serif", weights: null },
  { id: "bitter", label: "Bitter", family: "Bitter", stack: "Bitter, Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "crimson-text", label: "Crimson Text", family: "Crimson Text", stack: "'Crimson Text', Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "source-serif-4", label: "Source Serif 4", family: "Source Serif 4", stack: "'Source Serif 4', Georgia, serif", category: "Serif", weights: "400;700" },
  { id: "noto-serif", label: "Noto Serif", family: "Noto Serif", stack: "'Noto Serif', Georgia, serif", category: "Serif", weights: "400;700" },

  // Script
  { id: "caveat", label: "Caveat", family: "Caveat", stack: "Caveat, cursive", category: "Script", weights: "400;700" },
  { id: "dancing-script", label: "Dancing Script", family: "Dancing Script", stack: "'Dancing Script', cursive", category: "Script", weights: "400;700" },
  { id: "pacifico", label: "Pacifico", family: "Pacifico", stack: "Pacifico, cursive", category: "Script", weights: null },
  { id: "lobster", label: "Lobster", family: "Lobster", stack: "Lobster, cursive", category: "Script", weights: null },
];

export const FONT_CATEGORIES: FontCategory[] = [
  "Sans",
  "Serif",
  "Display",
  "Script",
];

const FONT_BY_ID = new Map(FONT_OPTIONS.map((font) => [font.id, font]));

export function getFont(id: unknown): FontOption | undefined {
  return typeof id === "string" ? FONT_BY_ID.get(id) : undefined;
}

export function fontStack(id: unknown): string | undefined {
  return getFont(id)?.stack;
}

export function googleFontsUrl(ids: string[]): string {
  const unique = Array.from(new Set(ids))
    .map((id) => FONT_BY_ID.get(id))
    .filter((font): font is FontOption => Boolean(font));

  const families = unique.map((font) => {
    const name = font.family.replace(/ /g, "+");
    return font.weights
      ? `family=${name}:wght@${font.weights}`
      : `family=${name}`;
  });

  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}

export const ALL_GOOGLE_FONTS_URL = googleFontsUrl(
  FONT_OPTIONS.map((font) => font.id),
);

export function collectFontIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    const family = block.props.fontFamily;
    if (typeof family === "string" && FONT_BY_ID.has(family)) ids.push(family);
    if (block.children?.length) ids.push(...collectFontIds(block.children));
  }
  return ids;
}

const THEME_FONT_IDS: Record<ThemeId, string[]> = {
  aurora: ["inter"],
  minimal: ["inter"],
  neon: ["space-grotesk", "inter"],
  editorial: [],
  product: ["inter"],
};

export function exportFontIds(themeId: ThemeId, blocks: Block[]): string[] {
  return Array.from(
    new Set([...(THEME_FONT_IDS[themeId] ?? []), ...collectFontIds(blocks)]),
  );
}

export function supportsBlockFont(type: Block["type"]): boolean {
  return type !== "image" && type !== "video";
}
