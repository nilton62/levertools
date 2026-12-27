import DOMPurify from "dompurify";
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { cn } from "@/lib/cn";

export type RichTextTag =
  | "span"
  | "p"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "div"
  | "strong"
  | "em";

const ALLOWED_TAGS = [
  "b",
  "strong",
  "i",
  "em",
  "s",
  "del",
  "u",
  "span",
  "font",
  "br",
  "a",
];
const ALLOWED_ATTR = [
  "style",
  "color",
  "href",
  "target",
  "rel",
  "title",
];

export function sanitizeRichText(value: string) {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  });
}

export type TextAlign = "left" | "center" | "right";

export type HeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5";

export interface RichTextResponsiveStyle {
  fontSize?: number;
  align?: TextAlign;
}

export interface RichTextResponsive {
  tablet?: RichTextResponsiveStyle;
  mobile?: RichTextResponsiveStyle;
}

export function normalizeTextAlign(value: unknown): TextAlign | undefined {
  if (value === "left" || value === "start") return "left";
  if (value === "center") return "center";
  if (value === "right" || value === "end") return "right";
  return undefined;
}

export function normalizeHeadingLevel(value: unknown): HeadingLevel | undefined {
  return value === "h1" ||
    value === "h2" ||
    value === "h3" ||
    value === "h4" ||
    value === "h5"
    ? value
    : undefined;
}

export type RichTextTransform =
  | "none"
  | "uppercase"
  | "lowercase"
  | "capitalize";

function buildTextStyle({
  align,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  textTransform,
  color,
  responsive,
}: {
  align?: TextAlign;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: RichTextTransform;
  color?: string;
  responsive?: RichTextResponsive;
}): { style?: CSSProperties; className?: string } {
  const style: CSSProperties = {};
  if (align) style.textAlign = align;
  if (fontSize) style.fontSize = `${fontSize}px`;
  if (fontWeight) style.fontWeight = fontWeight;
  if (lineHeight) style.lineHeight = lineHeight;
  if (letterSpacing) style.letterSpacing = `${letterSpacing}px`;
  if (textTransform) style.textTransform = textTransform;
  if (color) style.color = color;

  const classes: string[] = [];
  const vars: Record<string, string> = {};
  if (responsive?.tablet?.fontSize) {
    classes.push("lp-fs-tablet");
    vars["--lp-fs-tablet"] = `${responsive.tablet.fontSize}px`;
  }
  if (responsive?.mobile?.fontSize) {
    classes.push("lp-fs-mobile");
    vars["--lp-fs-mobile"] = `${responsive.mobile.fontSize}px`;
  }
  if (responsive?.tablet?.align) {
    classes.push("lp-align-tablet");
    vars["--lp-align-tablet"] = responsive.tablet.align;
  }
  if (responsive?.mobile?.align) {
    classes.push("lp-align-mobile");
    vars["--lp-align-mobile"] = responsive.mobile.align;
  }

  const hasStyle = Object.keys(style).length > 0 || Object.keys(vars).length > 0;
  return {
    style: hasStyle ? ({ ...style, ...vars } as CSSProperties) : undefined,
    className: classes.join(" "),
  };
}

export interface TextSelectionState {
  element: HTMLElement;
  range: Range;
  commit: () => void;
  align: TextAlign;
  setAlign: (align: TextAlign) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  headingLevel?: HeadingLevel;
  setHeadingLevel?: (level: HeadingLevel) => void;
}

export function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((character) => character + character)
          .join("")
      : normalized;
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) return "rgb(255 255 255)";
  return `rgb(${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255})`;
}

export function applyStyleToSelection(
  selection: TextSelectionState,
  style: string,
): Range | null {
  const { element, range, commit } = selection;
  element.focus();

  const browserSelection = window.getSelection();
  if (!browserSelection) return null;

  browserSelection.removeAllRanges();
  browserSelection.addRange(range);

  try {
    const span = document.createElement("span");
    span.setAttribute("style", style);
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);

    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    browserSelection.removeAllRanges();
    browserSelection.addRange(nextRange);
    commit();
    return nextRange;
  } catch {
    return null;
  }
}

export function normalizeLinkUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(value)) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  return `https://${value}`;
}

export function findAnchorInSelection(range: Range): HTMLAnchorElement | null {
  const read = (node: Node) =>
    node.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : node.parentElement;

  const anchor =
    read(range.startContainer)?.closest("a") ??
    read(range.endContainer)?.closest("a") ??
    null;
  return anchor instanceof HTMLAnchorElement ? anchor : null;
}

export function applyLinkToSelection(
  selection: TextSelectionState,
  url: string,
  newTab: boolean,
): Range | null {
  const { element, range, commit } = selection;
  element.focus();

  const browserSelection = window.getSelection();
  if (!browserSelection) return null;

  browserSelection.removeAllRanges();
  browserSelection.addRange(range);

  try {
    const fragment = range.extractContents();
    fragment.querySelectorAll("a").forEach((anchor) => {
      const parent = anchor.parentNode;
      if (!parent) return;
      while (anchor.firstChild) parent.insertBefore(anchor.firstChild, anchor);
      parent.removeChild(anchor);
    });

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "style",
      "color: var(--lp-primary); text-decoration: underline; text-underline-offset: 2px;",
    );
    if (newTab) {
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    }
    link.appendChild(fragment);
    range.insertNode(link);

    const nextRange = document.createRange();
    nextRange.selectNodeContents(link);
    browserSelection.removeAllRanges();
    browserSelection.addRange(nextRange);
    commit();
    return nextRange;
  } catch {
    return null;
  }
}

export function removeLinkFromSelection(
  selection: TextSelectionState,
): boolean {
  const anchor = findAnchorInSelection(selection.range);
  if (!anchor) return false;
  const parent = anchor.parentNode;
  if (!parent) return false;
  while (anchor.firstChild) parent.insertBefore(anchor.firstChild, anchor);
  parent.removeChild(anchor);
  selection.commit();
  return true;
}

export interface BlockTextEditingValue {
  selection: TextSelectionState | null;
  setSelection: (selection: TextSelectionState | null) => void;
}

export const BlockTextEditingContext =
  createContext<BlockTextEditingValue | null>(null);

export function useBlockTextEditing() {
  return useContext(BlockTextEditingContext);
}

function StaticRichText({
  as,
  value,
  className,
  align,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  textTransform,
  color,
  responsive,
}: {
  as: RichTextTag;
  value: string;
  className?: string;
  align?: TextAlign;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: RichTextTransform;
  color?: string;
  responsive?: RichTextResponsive;
}) {
  const text = buildTextStyle({
    align,
    fontSize,
    fontWeight,
    lineHeight,
    letterSpacing,
    textTransform,
    color,
    responsive,
  });
  return createElement(as, {
    className: cn(className, text.className),
    style: text.style,
    dangerouslySetInnerHTML: { __html: sanitizeRichText(value) },
  });
}

function EditableRichText({
  as,
  value,
  className,
  align,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  textTransform,
  color,
  responsive,
  headingLevel,
  onChange,
  onAlignChange,
  onFontSizeChange,
  onHeadingLevelChange,
}: {
  as: RichTextTag;
  value: string;
  className?: string;
  align?: TextAlign;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: RichTextTransform;
  color?: string;
  responsive?: RichTextResponsive;
  headingLevel?: HeadingLevel;
  onChange?: (html: string) => void;
  onAlignChange?: (align: TextAlign) => void;
  onFontSizeChange?: (size: number) => void;
  onHeadingLevelChange?: (level: HeadingLevel) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const context = useBlockTextEditing();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Si cambia la etiqueta (h1–h5) el nodo se remonta vacío; hay que
    // repoblarlo aunque estemos en edición.
    if (!editing || element.innerHTML === "") {
      const safe = sanitizeRichText(value);
      if (element.innerHTML !== safe) element.innerHTML = safe;
    }
  }, [value, editing, as]);

  const commit = () => {
    const element = ref.current;
    if (!element || !onChange) return;
    onChange(sanitizeRichText(element.innerHTML));
  };

  const startEditing = () => {
    setEditing(true);
    requestAnimationFrame(() => ref.current?.focus());
  };

  const stopEditing = () => {
    setEditing(false);
    commit();
  };

  const applyAlign = (nextAlign: TextAlign) => {
    const element = ref.current;
    if (!element) return;
    element.style.textAlign = nextAlign;
    onAlignChange?.(nextAlign);
  };

  const applyFontSize = (size: number) => {
    const element = ref.current;
    if (!element) return;
    element.style.fontSize = `${size}px`;
    onFontSizeChange?.(size);
  };

  const updateSelection = () => {
    const element = ref.current;
    if (!context || !element) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!element.contains(range.commonAncestorContainer)) return;
    const computedSize = Number.parseFloat(
      window.getComputedStyle(element).fontSize,
    );
    context.setSelection({
      element,
      range: range.cloneRange(),
      commit,
      align:
        normalizeTextAlign(window.getComputedStyle(element).textAlign) ?? "left",
      setAlign: applyAlign,
      fontSize: Number.isFinite(computedSize) ? Math.round(computedSize) : 16,
      setFontSize: applyFontSize,
      ...(headingLevel
        ? {
            headingLevel,
            setHeadingLevel: (level: HeadingLevel) =>
              onHeadingLevelChange?.(level),
          }
        : {}),
    });
  };

  const text = buildTextStyle({
    align,
    fontSize,
    fontWeight,
    lineHeight,
    letterSpacing,
    textTransform,
    color,
    responsive,
  });

  const element = createElement(as, {
    ref,
    className: cn(
      "pointer-events-auto rounded-sm outline-none transition focus-visible:ring-2 focus-visible:ring-primary/40",
      editing && "ring-2 ring-primary/30",
      className,
      text.className,
    ),
    style: text.style,
    contentEditable: true,
    suppressContentEditableWarning: true,
    onDoubleClick: (event: React.MouseEvent) => {
      event.stopPropagation();
      startEditing();
    },
    onBlur: stopEditing,
    onClick: (event: React.MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("a")) event.preventDefault();
    },
    onMouseUp: updateSelection,
    onKeyUp: (event: React.KeyboardEvent) => {
      if (event.key === "Escape") {
        stopEditing();
        ref.current?.blur();
      } else {
        updateSelection();
      }
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (editing) return;
      const isTyping =
        event.key.length === 1 ||
        event.key === "Backspace" ||
        event.key === "Delete" ||
        event.key === "Enter";
      if (isTyping && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
      }
    },
    onBeforeInput: (event: React.FormEvent<HTMLElement>) => {
      if (!editing) event.preventDefault();
    },
    onPaste: (event: React.ClipboardEvent) => {
      if (!editing) event.preventDefault();
    },
    onDrop: (event: React.DragEvent) => {
      if (!editing) event.preventDefault();
    },
  });

  return element;
}

export function RichText({
  as = "span",
  value,
  editable = false,
  align,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  textTransform,
  color,
  responsive,
  headingLevel,
  onChange,
  onAlignChange,
  onFontSizeChange,
  onHeadingLevelChange,
  className,
}: {
  as?: RichTextTag;
  value: string;
  editable?: boolean;
  align?: TextAlign;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: RichTextTransform;
  color?: string;
  responsive?: RichTextResponsive;
  headingLevel?: HeadingLevel;
  onChange?: (html: string) => void;
  onAlignChange?: (align: TextAlign) => void;
  onFontSizeChange?: (size: number) => void;
  onHeadingLevelChange?: (level: HeadingLevel) => void;
  className?: string;
}) {
  if (!editable) {
    return (
      <StaticRichText
        as={as}
        value={value}
        className={className}
        align={align}
        fontSize={fontSize}
        fontWeight={fontWeight}
        lineHeight={lineHeight}
        letterSpacing={letterSpacing}
        textTransform={textTransform}
        color={color}
        responsive={responsive}
      />
    );
  }

  return (
    <EditableRichText
      as={as}
      value={value}
      className={className}
      align={align}
      fontSize={fontSize}
      fontWeight={fontWeight}
      lineHeight={lineHeight}
      letterSpacing={letterSpacing}
      textTransform={textTransform}
      color={color}
      responsive={responsive}
      headingLevel={headingLevel}
      onChange={onChange}
      onAlignChange={onAlignChange}
      onFontSizeChange={onFontSizeChange}
      onHeadingLevelChange={onHeadingLevelChange}
    />
  );
}
