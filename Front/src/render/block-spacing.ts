import type { BlockProps, BlockType } from "@/lib/api/types";

export const SPACING_KEYS = [
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

export type SpacingKey = (typeof SPACING_KEYS)[number];

export type BlockSpacing = Record<SpacingKey, number>;

const noMargin = {
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
  marginLeft: 0,
} as const;

function spacing(
  paddingTop: number,
  paddingRight: number,
  paddingBottom: number,
  paddingLeft = paddingRight,
  marginTop = 0,
  marginBottom = 0,
): BlockSpacing {
  return {
    ...noMargin,
    marginTop,
    marginBottom,
    paddingTop,
    paddingRight,
    paddingBottom,
    paddingLeft,
  };
}

/** Valores iniciales alineados con el padding que ya define `landing.css`. */
export const BLOCK_SPACING_DEFAULTS: Record<BlockType, BlockSpacing> = {
  hero: spacing(88, 24, 72),
  section: spacing(56, 24, 56),
  columns: spacing(0, 0, 0),
  "feature-grid": spacing(0, 0, 0),
  headline: spacing(16, 24, 16),
  text: spacing(16, 24, 16),
  link: spacing(16, 24, 16),
  image: spacing(16, 24, 16),
  video: spacing(16, 24, 16),
  button: spacing(16, 24, 16),
  modal: spacing(16, 24, 16),
  card: spacing(24, 24, 24),
  form: spacing(16, 24, 16),
  testimonial: spacing(56, 24, 56),
  "logo-cloud": spacing(16, 24, 16),
  pricing: spacing(16, 24, 16),
  faq: spacing(56, 24, 56),
  countdown: spacing(16, 24, 16),
  cta: spacing(56, 24, 56),
  footer: spacing(32, 24, 32),
};

export function defaultBlockSpacing(type: BlockType): BlockSpacing {
  return BLOCK_SPACING_DEFAULTS[type] ?? BLOCK_SPACING_DEFAULTS.section;
}

export function hasCustomSpacing(props: BlockProps): boolean {
  return SPACING_KEYS.some((key) => {
    const value = props[key];
    if (value === undefined || value === "") return false;
    return Number.isFinite(Number(value));
  });
}

export function resolveSpacing(
  props: BlockProps,
  type: BlockType,
): BlockSpacing {
  const defaults = defaultBlockSpacing(type);

  const read = (key: SpacingKey) => {
    const raw = props[key];
    const value = typeof raw === "number" ? raw : Number(raw);
    return Number.isFinite(value) ? value : defaults[key];
  };

  return {
    marginTop: read("marginTop"),
    marginRight: read("marginRight"),
    marginBottom: read("marginBottom"),
    marginLeft: read("marginLeft"),
    paddingTop: read("paddingTop"),
    paddingRight: read("paddingRight"),
    paddingBottom: read("paddingBottom"),
    paddingLeft: read("paddingLeft"),
  };
}
