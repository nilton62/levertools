import type {
  Block,
  BlockBackgroundStyle,
  BlockBorderStyle,
  BlockButtonStyle,
  BlockEffectsStyle,
  BlockFormStyle,
  BlockMediaStyle,
  BlockResponsiveStyle,
  BlockStyle,
  BlockTextStyle,
  ResponsiveTextStyle,
  StyleShadow,
} from "@/lib/api/types";
import type { CSSProperties } from "react";

import { fontStack } from "./fonts";
import { normalizeTextAlign } from "./rich-text";

export const SHADOW_VALUES: Record<StyleShadow, string> = {
  none: "none",
  sm: "0 2px 8px rgba(0, 0, 0, 0.18)",
  md: "0 12px 34px rgba(0, 0, 0, 0.28)",
  lg: "0 24px 60px rgba(0, 0, 0, 0.38)",
  xl: "0 40px 100px rgba(0, 0, 0, 0.5)",
};

function numeric(value: unknown): number | undefined {
  if (value === undefined || value === "") return undefined;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function backgroundToStyle(
  background?: BlockBackgroundStyle,
): CSSProperties {
  if (!background || background.type === "none") return {};

  if (background.type === "color" && background.color) {
    return {
      backgroundColor: background.color,
      backgroundImage: "none",
    };
  }

  if (background.type === "gradient") {
    const from = background.gradientFrom ?? "#22d3ee";
    const to = background.gradientTo ?? "#a78bfa";
    const angle = background.gradientAngle ?? 135;
    return { backgroundImage: `linear-gradient(${angle}deg, ${from}, ${to})` };
  }

  if (background.type === "image" && background.image) {
    return {
      backgroundImage: `url("${background.image}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }

  return {};
}

export function borderToStyle(border?: BlockBorderStyle): CSSProperties {
  if (!border) return {};
  const hasBorder =
    border.width !== undefined ||
    border.style !== undefined ||
    border.color !== undefined;
  const style = border.style ?? "solid";
  const width = border.width ?? (style === "none" ? 0 : 1);
  return {
    ...(hasBorder
      ? {
          borderWidth: `${width}px`,
          borderStyle: style,
          borderColor: border.color ?? "var(--lp-border)",
        }
      : {}),
    ...(border.radius !== undefined
      ? { borderRadius: `${border.radius}px` }
      : {}),
  };
}

export function effectsToStyle(effects?: BlockEffectsStyle): CSSProperties {
  if (!effects) return {};
  return {
    ...(effects.shadow && effects.shadow !== "none"
      ? { boxShadow: SHADOW_VALUES[effects.shadow] }
      : {}),
    ...(effects.opacity !== undefined ? { opacity: effects.opacity } : {}),
  };
}

export function blockStyleToInline(style?: BlockStyle): CSSProperties {
  if (!style) return {};
  return {
    ...backgroundToStyle(style.background),
    ...borderToStyle(style.border),
    ...effectsToStyle(style.effects),
    ...(style.layout?.gap !== undefined
      ? ({ "--lp-block-gap": `${style.layout.gap}px` } as CSSProperties)
      : {}),
    ...(style.layout?.align
      ? ({ "--lp-block-align": style.layout.align } as CSSProperties)
      : {}),
  };
}

export function blockStyleClasses(block: Block): string {
  const classes = ["lp-block", `lp-block--${block.type}`];
  const hidden = block.style?.advanced?.hiddenOn ?? [];
  if (hidden.includes("desktop")) classes.push("lp-hide-desktop");
  if (hidden.includes("tablet")) classes.push("lp-hide-tablet");
  if (hidden.includes("mobile")) classes.push("lp-hide-mobile");
  return classes.join(" ");
}

export function blockAnchor(block: Block): string | undefined {
  const anchor = block.style?.advanced?.anchorId?.trim();
  return anchor || undefined;
}

export interface ResolvedTextStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: BlockTextStyle["textTransform"];
  color?: string;
  align?: "left" | "center" | "right";
}

export function resolveTextStyle(block: Block, field: string): ResolvedTextStyle {
  const custom = block.style?.typography?.[field] ?? {};
  const legacyFont = fontStack(block.props.fontFamily);
  const customFont = custom.fontFamily
    ? (fontStack(custom.fontFamily) ?? custom.fontFamily)
    : undefined;
  const legacySize = numeric(block.props[`${field}Size`]);
  const legacyAlign = normalizeTextAlign(block.props[`${field}Align`]);

  return {
    ...(customFont !== undefined || legacyFont !== undefined
      ? { fontFamily: customFont ?? legacyFont }
      : {}),
    ...(legacySize !== undefined || custom.fontSize !== undefined
      ? { fontSize: legacySize ?? custom.fontSize }
      : {}),
    ...(custom.fontWeight !== undefined
      ? { fontWeight: custom.fontWeight }
      : {}),
    ...(custom.lineHeight !== undefined
      ? { lineHeight: custom.lineHeight }
      : {}),
    ...(custom.letterSpacing !== undefined
      ? { letterSpacing: custom.letterSpacing }
      : {}),
    ...(custom.textTransform ? { textTransform: custom.textTransform } : {}),
    ...(custom.color ? { color: custom.color } : {}),
    ...(legacyAlign !== undefined || custom.align !== undefined
      ? { align: legacyAlign ?? custom.align }
      : {}),
  };
}

export function resolveResponsiveTextStyle(
  block: Block,
  field: string,
): { tablet?: ResponsiveTextStyle; mobile?: ResponsiveTextStyle } {
  return {
    tablet: block.style?.responsive?.tablet?.typography?.[field],
    mobile: block.style?.responsive?.mobile?.typography?.[field],
  };
}

export function mediaStyleToCss(media?: BlockMediaStyle): CSSProperties {
  if (!media) return {};
  return {
    ...(media.fit ? { objectFit: media.fit } : {}),
    ...(media.objectPosition ? { objectPosition: media.objectPosition } : {}),
    ...(media.aspectRatio ? { aspectRatio: media.aspectRatio } : {}),
    ...(media.radius !== undefined
      ? { borderRadius: `${media.radius}px` }
      : {}),
  };
}

export function mediaOverlay(media?: BlockMediaStyle): string | undefined {
  return media?.overlay || undefined;
}

export function buttonVariantClass(style?: BlockButtonStyle): string {
  const variant = style?.variant ?? "solid";
  const size = style?.size ?? "md";
  return [
    variant !== "solid" ? `lp-button--${variant}` : "",
    size !== "md" ? `lp-button--${size}` : "",
    style?.fullWidth ? "lp-button--full" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buttonStyleToCss(style?: BlockButtonStyle): CSSProperties {
  if (!style) return {};
  return {
    ...(style.background ? { background: style.background } : {}),
    ...(style.textColor ? { color: style.textColor } : {}),
    ...(style.borderColor
      ? {
          borderColor: style.borderColor,
          borderWidth: "1px",
          borderStyle: "solid",
        }
      : {}),
    ...(style.radius !== undefined
      ? { borderRadius: `${style.radius}px` }
      : {}),
    ...(style.shadow && style.shadow !== "none"
      ? { boxShadow: SHADOW_VALUES[style.shadow] }
      : {}),
    ...(style.fullWidth ? { width: "100%" } : {}),
    ...(style.paddingX !== undefined || style.paddingY !== undefined
      ? {
          padding: `${style.paddingY ?? 0}px ${style.paddingX ?? 22}px`,
        }
      : {}),
    ...(style.hoverBackground
      ? ({ "--lp-btn-hover-bg": style.hoverBackground } as CSSProperties)
      : {}),
    ...(style.hoverTextColor
      ? ({ "--lp-btn-hover-color": style.hoverTextColor } as CSSProperties)
      : {}),
    ...(style.hoverScale !== undefined
      ? ({ "--lp-btn-hover-scale": String(style.hoverScale) } as CSSProperties)
      : {}),
  };
}

export function buttonHoverClass(style?: BlockButtonStyle): string {
  return [
    style?.hoverBackground ? "lp-button-hover-bg" : "",
    style?.hoverTextColor ? "lp-button-hover-color" : "",
    style?.hoverScale !== undefined ? "lp-button-hover-scale" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function actionsAlignStyle(
  style?: BlockButtonStyle,
): CSSProperties | undefined {
  if (!style?.align) return undefined;
  return {
    justifyContent:
      style.align === "left"
        ? "flex-start"
        : style.align === "right"
          ? "flex-end"
          : "center",
  };
}

export function formStyleToInline(form?: BlockFormStyle): {
  className: string;
  style: CSSProperties;
} {
  if (!form) return { className: "", style: {} };
  const vars: Record<string, string> = {};
  if (form.inputBackground) vars["--lp-form-input-bg"] = form.inputBackground;
  if (form.inputBorderColor)
    vars["--lp-form-input-border"] = form.inputBorderColor;
  if (form.inputBorderRadius !== undefined)
    vars["--lp-form-input-radius"] = `${form.inputBorderRadius}px`;
  if (form.inputTextColor)
    vars["--lp-form-input-color"] = form.inputTextColor;
  if (form.inputPlaceholderColor)
    vars["--lp-form-placeholder"] = form.inputPlaceholderColor;
  if (form.inputHeight !== undefined)
    vars["--lp-form-input-height"] = `${form.inputHeight}px`;
  if (form.labelColor) vars["--lp-form-label"] = form.labelColor;
  if (form.successColor) vars["--lp-form-success"] = form.successColor;
  if (form.errorColor) vars["--lp-form-error"] = form.errorColor;

  return {
    className: Object.keys(vars).length > 0 ? "lp-form-styled" : "",
    style: vars as CSSProperties,
  };
}

export function formLayoutClass(form?: BlockFormStyle): string {
  return form?.layout === "inline" ? "lp-form-inline" : "";
}

function responsiveVars(
  prefix: "lp-rt" | "lp-rm",
  deviceStyle: BlockResponsiveStyle,
): { className: string; style: CSSProperties } {
  const classes: string[] = [];
  const vars: Record<string, string> = {};

  if (deviceStyle.background) {
    const bg = backgroundToStyle(deviceStyle.background);
    classes.push(`${prefix}-bg`);
    if (bg.backgroundColor)
      vars[`--${prefix}-bg-color`] = String(bg.backgroundColor);
    if (bg.backgroundImage)
      vars[`--${prefix}-bg-image`] = String(bg.backgroundImage);
  }

  if (deviceStyle.border) {
    if (deviceStyle.border.radius !== undefined) {
      classes.push(`${prefix}-radius`);
      vars[`--${prefix}-radius`] = `${deviceStyle.border.radius}px`;
    }
    if (
      deviceStyle.border.width !== undefined ||
      deviceStyle.border.style !== undefined ||
      deviceStyle.border.color !== undefined
    ) {
      classes.push(`${prefix}-border`);
      if (deviceStyle.border.width !== undefined)
        vars[`--${prefix}-border-width`] =
          `${deviceStyle.border.width}px`;
      if (deviceStyle.border.style)
        vars[`--${prefix}-border-style`] = deviceStyle.border.style;
      if (deviceStyle.border.color)
        vars[`--${prefix}-border-color`] = deviceStyle.border.color;
    }
  }

  if (deviceStyle.effects) {
    if (deviceStyle.effects.shadow) {
      classes.push(`${prefix}-shadow`);
      vars[`--${prefix}-shadow`] =
        SHADOW_VALUES[deviceStyle.effects.shadow];
    }
    if (deviceStyle.effects.opacity !== undefined) {
      classes.push(`${prefix}-opacity`);
      vars[`--${prefix}-opacity`] = String(deviceStyle.effects.opacity);
    }
  }

  if (deviceStyle.padding) {
    classes.push(`${prefix}-padding`);
    vars[`--${prefix}-pt`] = `${deviceStyle.padding.top}px`;
    vars[`--${prefix}-pr`] = `${deviceStyle.padding.right}px`;
    vars[`--${prefix}-pb`] = `${deviceStyle.padding.bottom}px`;
    vars[`--${prefix}-pl`] = `${deviceStyle.padding.left}px`;
  }

  if (deviceStyle.layout?.gap !== undefined) {
    classes.push(`${prefix}-gap`);
    vars[`--${prefix}-gap`] = `${deviceStyle.layout.gap}px`;
  }
  if (deviceStyle.layout?.columns !== undefined) {
    classes.push(`${prefix}-cols`);
    vars[`--${prefix}-cols`] = String(deviceStyle.layout.columns);
  }
  if (deviceStyle.layout?.direction) {
    classes.push(`${prefix}-dir-${deviceStyle.layout.direction}`);
  }

  if (deviceStyle.media) {
    if (
      deviceStyle.media.aspectRatio ||
      deviceStyle.media.radius !== undefined ||
      deviceStyle.media.fit ||
      deviceStyle.media.objectPosition ||
      deviceStyle.media.overlay
    ) {
      classes.push(`${prefix}-media`);
    }
    if (deviceStyle.media.aspectRatio)
      vars[`--${prefix}-media-aspect`] = deviceStyle.media.aspectRatio;
    if (deviceStyle.media.radius !== undefined)
      vars[`--${prefix}-media-radius`] = `${deviceStyle.media.radius}px`;
    if (deviceStyle.media.fit)
      vars[`--${prefix}-media-fit`] = deviceStyle.media.fit;
    if (deviceStyle.media.objectPosition)
      vars[`--${prefix}-media-pos`] = deviceStyle.media.objectPosition;
    if (deviceStyle.media.overlay)
      vars[`--${prefix}-media-overlay`] = deviceStyle.media.overlay;
  }

  if (deviceStyle.button) {
    if (deviceStyle.button.fullWidth) classes.push(`${prefix}-btn-full`);
    if (deviceStyle.button.size)
      classes.push(`${prefix}-btn-${deviceStyle.button.size}`);
    if (deviceStyle.button.background) {
      classes.push(`${prefix}-btn-bg`);
      vars[`--${prefix}-btn-bg`] = deviceStyle.button.background;
    }
    if (deviceStyle.button.textColor) {
      classes.push(`${prefix}-btn-color`);
      vars[`--${prefix}-btn-color`] = deviceStyle.button.textColor;
    }
    if (deviceStyle.button.radius !== undefined) {
      classes.push(`${prefix}-btn-radius`);
      vars[`--${prefix}-btn-radius`] = `${deviceStyle.button.radius}px`;
    }
  }

  if (deviceStyle.hidden) classes.push(`lp-hide-${prefix === "lp-rt" ? "tablet" : "mobile"}`);

  return { className: classes.join(" "), style: vars as CSSProperties };
}

export function responsiveBlockStyle(block: Block): {
  className: string;
  style: CSSProperties;
} {
  const classes: string[] = [];
  const styles: Record<string, string> = {};

  const tablet = block.style?.responsive?.tablet;
  if (tablet) {
    const result = responsiveVars("lp-rt", tablet);
    classes.push(result.className);
    Object.assign(styles, result.style);
  }

  const mobile = block.style?.responsive?.mobile;
  if (mobile) {
    const result = responsiveVars("lp-rm", mobile);
    classes.push(result.className);
    Object.assign(styles, result.style);
  }

  return {
    className: classes.filter(Boolean).join(" "),
    style: styles as CSSProperties,
  };
}

export function mergeBlockStyle(
  current: BlockStyle | undefined,
  patch: Partial<BlockStyle>,
): BlockStyle {
  const base = current ?? {};
  return {
    ...base,
    ...patch,
    background:
      patch.background !== undefined
        ? { ...base.background, ...patch.background }
        : base.background,
    border:
      patch.border !== undefined
        ? { ...base.border, ...patch.border }
        : base.border,
    effects:
      patch.effects !== undefined
        ? { ...base.effects, ...patch.effects }
        : base.effects,
    layout:
      patch.layout !== undefined
        ? { ...base.layout, ...patch.layout }
        : base.layout,
    typography:
      patch.typography !== undefined
        ? { ...base.typography, ...patch.typography }
        : base.typography,
    media:
      patch.media !== undefined
        ? { ...base.media, ...patch.media }
        : base.media,
    button:
      patch.button !== undefined
        ? { ...base.button, ...patch.button }
        : base.button,
    advanced:
      patch.advanced !== undefined
        ? { ...base.advanced, ...patch.advanced }
        : base.advanced,
    responsive:
      patch.responsive !== undefined
        ? { ...base.responsive, ...patch.responsive }
        : base.responsive,
  };
}

export function emptyBackground(): BlockBackgroundStyle {
  return {
    type: "none",
    color: "#101421",
    gradientFrom: "#22d3ee",
    gradientTo: "#a78bfa",
    gradientAngle: 135,
    image: "",
  };
}
