import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  Play,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import {
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";

import type {
  Block,
  BlockButtonStyle,
  BlockPropItem,
  BlockProps,
} from "@/lib/api/types";
import { cn } from "@/lib/cn";
import {
  actionsAlignStyle,
  blockAnchor,
  blockStyleClasses,
  blockStyleToInline,
  buttonHoverClass,
  buttonStyleToCss,
  buttonVariantClass,
  formLayoutClass,
  formStyleToInline,
  mediaOverlay,
  mediaStyleToCss,
  resolveResponsiveTextStyle,
  resolveTextStyle,
  responsiveBlockStyle,
} from "./block-style";
import {
  hasCustomSpacing,
  resolveSpacing,
  type BlockSpacing,
} from "./block-spacing";
import {
  defaultContainerDirection,
  isContainerBlockType,
} from "./container-defaults";
import { fontStack } from "./fonts";
import {
  RichText,
  normalizeHeadingLevel,
  type HeadingLevel,
  type RichTextTag,
} from "./rich-text";

export type RenderMode = "edit" | "preview" | "static";

function str(props: BlockProps, key: string, fallback = "") {
  const value = props[key];
  if (typeof value === "string" || typeof value === "number") return String(value);
  return fallback;
}

function items(props: BlockProps, key: string): BlockPropItem[] {
  const value = props[key];
  return Array.isArray(value) ? value : [];
}

function safeUrl(value: string) {
  if (value.startsWith("/") || value.startsWith("#")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (
    /^data:(image\/(png|jpe?g|gif|webp|avif)|video\/(mp4|webm|ogg));/i.test(
      value,
    )
  ) {
    return value;
  }
  return "#";
}

function videoEmbedUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const youtube = value.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i,
  );
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}`;
  const vimeo = value.match(/vimeo\.com\/(\d+)/i);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return /^https?:\/\//i.test(value) ? value : null;
}

function isVideoFile(value: string) {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(value.trim());
}

const BUTTON_ICONS = {
  arrow: ArrowRight,
  check: Check,
  download: Download,
  external: ExternalLink,
  play: Play,
  cart: ShoppingCart,
  sparkles: Sparkles,
};

function ButtonIcon({ name }: { name?: string }) {
  const Icon = name ? BUTTON_ICONS[name as keyof typeof BUTTON_ICONS] : null;
  return Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null;
}

function toSpacingStyle(spacing: BlockSpacing): CSSProperties {
  return {
    marginTop: spacing.marginTop,
    marginRight: spacing.marginRight,
    marginBottom: spacing.marginBottom,
    marginLeft: spacing.marginLeft,
    paddingTop: spacing.paddingTop,
    paddingRight: spacing.paddingRight,
    paddingBottom: spacing.paddingBottom,
    paddingLeft: spacing.paddingLeft,
  };
}

function headingTag(value: unknown): HeadingLevel {
  return normalizeHeadingLevel(value) ?? "h2";
}

function withBlockStyle(
  content: ReactNode,
  style: CSSProperties | null,
  options: { spaced?: boolean; className?: string; id?: string } = {},
): ReactNode {
  if (!isValidElement(content)) return content;
  const element = content as ReactElement<{
    className?: string;
    style?: CSSProperties;
  }>;
  const className = cn(
    element.props.className,
    options.className,
    options.spaced ? "lp-spaced" : undefined,
  );
  const nextStyle = style ? { ...element.props.style, ...style } : element.props.style;
  return cloneElement(element, {
    className: className || undefined,
    style: nextStyle,
    ...(options.id ? { id: options.id } : {}),
  });
}

function ButtonLink({
  label,
  url,
  target,
  secondary = false,
  editable = false,
  buttonStyle,
}: {
  label: ReactNode;
  url?: string;
  target?: string;
  secondary?: boolean;
  editable?: boolean;
  buttonStyle?: BlockButtonStyle;
}) {
  return (
    <a
      className={cn(
        "lp-button",
        secondary && "lp-button--secondary",
        buttonVariantClass(buttonStyle),
        buttonHoverClass(buttonStyle),
      )}
      style={buttonStyleToCss(buttonStyle)}
      href={safeUrl(url ?? "#")}
      target={target || undefined}
      rel={target === "_blank" ? "noopener noreferrer" : undefined}
      onClick={editable ? (event) => event.preventDefault() : undefined}
    >
      <ButtonIcon name={buttonStyle?.icon} />
      {label}
    </a>
  );
}

export function BlockRenderer({
  block,
  mode = "preview",
  renderChildren,
  onUpdateProp,
}: {
  block: Block;
  mode?: RenderMode;
  renderChildren?: (children: Block[], containerClassName: string) => ReactNode;
  onUpdateProp?: (key: string, value: string) => void;
}) {
  const props = block.props;
  const children = block.children ?? [];
  const editable = mode === "edit";
  const direction =
    (block.style?.layout?.direction ??
      str(props, "direction", defaultContainerDirection(block.type))) ===
    "vertical"
      ? "vertical"
      : "horizontal";
  const columns =
    block.style?.layout?.columns ?? (block.variant === "3" ? 3 : 2);
  const spacing =
    isContainerBlockType(block.type) || hasCustomSpacing(props)
      ? resolveSpacing(props, block.type)
      : null;
  const stack = fontStack(props.fontFamily);
  const blockInline = blockStyleToInline(block.style);
  const responsive = responsiveBlockStyle(block);
  const combinedStyle: CSSProperties = {
    ...(spacing ? toSpacingStyle(spacing) : {}),
    ...(stack
      ? ({ fontFamily: stack, "--lp-heading-font": stack } as CSSProperties)
      : {}),
    ...blockInline,
    ...responsive.style,
    ...(isContainerBlockType(block.type)
      ? ({ "--lp-cols": String(columns) } as CSSProperties)
      : {}),
  };
  const hasCombinedStyle = Object.keys(combinedStyle).length > 0;
  const blockClassName = cn(blockStyleClasses(block), responsive.className);
  const actionsStyle = actionsAlignStyle(block.style?.button);

  const rich = (
    key: string,
    fallback: string,
    as: RichTextTag = "span",
    className?: string,
  ) => {
    const textStyle = resolveTextStyle(block, key);
    return (
      <RichText
        as={as}
        value={str(props, key, fallback)}
        editable={editable}
        onChange={(html) => onUpdateProp?.(key, html)}
        align={textStyle.align}
        onAlignChange={(align) => onUpdateProp?.(`${key}Align`, align)}
        fontSize={textStyle.fontSize}
        onFontSizeChange={(size) => onUpdateProp?.(`${key}Size`, String(size))}
        fontWeight={textStyle.fontWeight}
        lineHeight={textStyle.lineHeight}
        letterSpacing={textStyle.letterSpacing}
        textTransform={textStyle.textTransform}
        color={textStyle.color}
        responsive={resolveResponsiveTextStyle(block, key)}
        className={className}
      />
    );
  };

  const content = (() => {
    switch (block.type) {
    case "hero": {
      const split = block.variant === "split";
      return (
        <section className={split ? "lp-hero lp-hero--split" : "lp-hero"}>
          <div className="lp-container">
            <span className="lp-badge">
              {rich("kicker", "Nuevo lanzamiento")}
            </span>
            {rich("title", "Tu headline principal", "h1", "lp-title")}
            {rich(
              "subtitle",
              "Explica el beneficio en una frase.",
              "p",
              "lp-subtitle",
            )}
            <div className="lp-actions" style={actionsStyle}>
              <ButtonLink
                label={rich("cta", "Empezar")}
                url={str(props, "url", "#")}
                editable={editable}
                buttonStyle={block.style?.button}
              />
              {str(props, "secondaryCta") ? (
                <ButtonLink
                  label={rich("secondaryCta", "")}
                  url={str(props, "secondaryUrl", "#")}
                  secondary
                  editable={editable}
                  buttonStyle={block.style?.button}
                />
              ) : null}
            </div>
          </div>
        </section>
      );
    }

    case "section":
      return (
        <section className="lp-section">
          <div className="lp-container lp-container--flush">
            {renderChildren
              ? renderChildren(
                  children,
                  direction === "horizontal"
                    ? "lp-block-slot lp-block-slot--horizontal"
                    : "lp-block-slot",
                )
              : null}
          </div>
        </section>
      );

    case "columns": {
      const className =
        direction === "vertical"
          ? "lp-block-slot"
          : columns === 3
            ? "lp-grid lp-grid--3"
            : "lp-grid lp-grid--2";
      return (
        <section className="lp-section">
          <div className="lp-container lp-container--flush">
            {renderChildren ? renderChildren(children, className) : null}
          </div>
        </section>
      );
    }

    case "headline": {
      const titleStyle = resolveTextStyle(block, "title");
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <RichText
              as={headingTag(props.level)}
              value={str(props, "title", "Título de sección")}
              editable={editable}
              onChange={(html) => onUpdateProp?.("title", html)}
              align={titleStyle.align}
              onAlignChange={(align) => onUpdateProp?.("titleAlign", align)}
              fontSize={titleStyle.fontSize}
              onFontSizeChange={(size) =>
                onUpdateProp?.("titleSize", String(size))
              }
              fontWeight={titleStyle.fontWeight}
              lineHeight={titleStyle.lineHeight}
              letterSpacing={titleStyle.letterSpacing}
              textTransform={titleStyle.textTransform}
              color={titleStyle.color}
              responsive={resolveResponsiveTextStyle(block, "title")}
              headingLevel={headingTag(props.level)}
              onHeadingLevelChange={(level) => onUpdateProp?.("level", level)}
              className="lp-heading lp-heading--center"
            />
          </div>
        </section>
      );
    }

    case "text":
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            {rich(
              "text",
              "Escribe el contenido del bloque.",
              "p",
              "lp-text lp-text--center",
            )}
          </div>
        </section>
      );

    case "link":
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-actions" style={actionsStyle}>
              <a
                className="lp-link"
                href={safeUrl(str(props, "url", "#"))}
                target={str(props, "target") || undefined}
                rel={
                  str(props, "target") === "_blank"
                    ? "noopener noreferrer"
                    : undefined
                }
                onClick={editable ? (event) => event.preventDefault() : undefined}
              >
                {rich("label", "Saber más")}
              </a>
            </div>
          </div>
        </section>
      );

    case "image": {
      const src = str(props, "src");
      const link = str(props, "url");
      const caption = str(props, "caption");
      const media = block.style?.media;
      const mediaCss = mediaStyleToCss(media);
      const overlay = mediaOverlay(media);
      const mediaContent = (
        <div className="lp-media-shell">
          {src ? (
            <img
              className="lp-media lp-media__hero"
              style={mediaCss}
              src={safeUrl(src)}
              alt={str(props, "alt", "Imagen de la landing")}
              loading="lazy"
            />
          ) : (
            <div className="lp-media lp-media__hero" style={mediaCss}>
              <span className="lp-media__label">
                {rich("label", "Imagen", "span")}
              </span>
            </div>
          )}
          {overlay ? (
            <span
              className="lp-media-overlay"
              style={{
                background: overlay,
                borderRadius:
                  media?.radius !== undefined
                    ? `${media.radius}px`
                    : undefined,
              }}
              aria-hidden="true"
            />
          ) : null}
        </div>
      );
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            {link ? (
              <a
                className="lp-media-link"
                href={safeUrl(link)}
                target={str(props, "target") || undefined}
                rel={
                  str(props, "target") === "_blank"
                    ? "noopener noreferrer"
                    : undefined
                }
                onClick={editable ? (event) => event.preventDefault() : undefined}
              >
                {mediaContent}
              </a>
            ) : (
              mediaContent
            )}
            {caption
              ? rich("caption", "", "p", "lp-media-caption")
              : null}
          </div>
        </section>
      );
    }

    case "video": {
      const media = block.style?.media;
      const mediaCss = mediaStyleToCss(media);
      const overlay = mediaOverlay(media);
      const rawUrl = str(props, "url");
      const embed =
        rawUrl && !isVideoFile(rawUrl) ? videoEmbedUrl(rawUrl) : null;
      const file = rawUrl && isVideoFile(rawUrl) ? rawUrl : null;
      const poster = str(props, "poster");
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-media-shell">
              {embed ? (
                <iframe
                  className="lp-video-embed"
                  style={mediaCss}
                  src={embed}
                  title={str(props, "title", "Video")}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : file ? (
                <video
                  className="lp-video"
                  style={mediaCss}
                  src={safeUrl(file)}
                  controls
                  poster={poster ? safeUrl(poster) : undefined}
                />
              ) : (
                <div className="lp-media" style={mediaCss}>
                  <span className="lp-media__label">
                    {rich("title", "Video")} · placeholder
                  </span>
                </div>
              )}
              {overlay ? (
                <span
                  className="lp-media-overlay"
                  style={{
                    background: overlay,
                    borderRadius:
                      media?.radius !== undefined
                        ? `${media.radius}px`
                        : undefined,
                  }}
                  aria-hidden="true"
                />
              ) : null}
            </div>
          </div>
        </section>
      );
    }

    case "feature-grid": {
      const className =
        direction === "vertical"
          ? "lp-block-slot"
          : columns === 3
            ? "lp-grid lp-grid--3 lp-grid--fixed"
            : "lp-grid lp-grid--2 lp-grid--fixed";
      return (
        <section className="lp-section">
          <div className="lp-container lp-container--flush">
            {renderChildren ? renderChildren(children, className) : null}
          </div>
        </section>
      );
    }

    case "testimonial":
      return (
        <section className="lp-section">
          <div className="lp-container">
            <div className="lp-testimonial">
              <p className="lp-quote">
                “{rich("quote", "Un testimonio de cliente")}”
              </p>
              {rich("author", "Cliente", "p", "lp-author")}
            </div>
          </div>
        </section>
      );

    case "logo-cloud": {
      const logos = items(props, "items");
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-logo-cloud">
              {(logos.length ? logos : [{ name: "ACME" }, { name: "North" }, { name: "Matcha" }]).map(
                (item, index) => (
                  <span className="lp-logo" key={`${item.name}-${index}`}>
                    {item.name}
                  </span>
                ),
              )}
            </div>
          </div>
        </section>
      );
    }

    case "form": {
      const inputId = `lp-email-${block.id}`;
      const formStyle = formStyleToInline(block.style?.form);
      const consentLabel = str(props, "consentLabel", "");
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <form
              className={cn(
                "lp-form",
                formStyle.className,
                formLayoutClass(block.style?.form),
              )}
              style={formStyle.style}
              data-lp-form={mode === "static" ? "true" : "false"}
              data-lp-webhook={str(props, "webhookUrl", "")}
              data-success-message={str(props, "successMessage", "¡Listo! Revisa tu correo.")}
              onSubmit={(event) => event.preventDefault()}
            >
              {rich("title", "Recibe la guía", "h2", "lp-heading")}
              {rich(
                "text",
                "Déjanos tu email y te escribimos.",
                "p",
                "lp-text",
              )}
              <div className="lp-form-row">
                <div className="lp-form-field">
                  <label className="lp-label" htmlFor={inputId}>
                    Email
                  </label>
                  <input
                    className="lp-input"
                    id={inputId}
                    name="email"
                    type="email"
                    required
                    placeholder={str(props, "placeholder", "tu@email.com")}
                  />
                </div>
                <button
                  className={cn(
                    "lp-button",
                    buttonVariantClass(block.style?.button),
                    buttonHoverClass(block.style?.button),
                  )}
                  style={buttonStyleToCss(block.style?.button)}
                  type="submit"
                >
                  <ButtonIcon name={block.style?.button?.icon} />
                  {rich("buttonLabel", "Enviar")}
                </button>
              </div>
              {consentLabel ? (
                <label className="lp-form-consent">
                  <input type="checkbox" name="consent" required />
                  <span>{consentLabel}</span>
                </label>
              ) : null}
              <p className="lp-form-status" data-lp-status aria-live="polite" />
            </form>
          </div>
        </section>
      );
    }

    case "button":
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-actions" style={actionsStyle}>
              <ButtonLink
                label={rich("label", "Empezar")}
                url={str(props, "url", "#")}
                target={str(props, "target")}
                editable={editable}
                buttonStyle={block.style?.button}
              />
            </div>
          </div>
        </section>
      );

    case "modal": {
      const modalId = `lp-modal-${block.id}`;
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-actions" style={actionsStyle}>
              <button
                type="button"
                className="lp-button"
                data-lp-modal={modalId}
              >
                {rich("label", "Abrir modal")}
              </button>
            </div>
            <dialog id={modalId} className="lp-modal">
              <div className="lp-modal__panel">
                <button
                  type="button"
                  className="lp-modal__close"
                  data-lp-modal-close
                  aria-label="Cerrar"
                >
                  ×
                </button>
                {rich("title", "Más información", "h3", "lp-heading")}
                <p className="lp-text" style={{ marginTop: 10 }}>
                  {rich("text", "Contenido del modal.")}
                </p>
                {str(props, "cta") ? (
                  <div className="lp-actions" style={actionsStyle}>
                    <ButtonLink
                      label={rich("cta", "")}
                      url={str(props, "url", "#")}
                      editable={editable}
                      buttonStyle={block.style?.button}
                    />
                  </div>
                ) : null}
              </div>
            </dialog>
          </div>
        </section>
      );
    }

    case "card":
      return (
        <article className="lp-card">
          {rich("title", "Card de contenido", "h3", "lp-feature-title")}
          {rich(
            "text",
            "Añade el contenido de la card.",
            "p",
            "lp-feature-text",
          )}
          {str(props, "cta") ? (
            <div className="lp-actions" style={actionsStyle}>
              <ButtonLink
                label={rich("cta", "")}
                url={str(props, "url", "#")}
                editable={editable}
                buttonStyle={block.style?.button}
              />
            </div>
          ) : null}
        </article>
      );

    case "pricing":
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            <div className="lp-pricing">
              <span className="lp-badge">
                {rich("eyebrow", "Plan")}
              </span>
              <h3 className="lp-heading" style={{ marginTop: 12 }}>
                {rich("title", "Plan Pro")}
              </h3>
              {rich("price", "29 €/mes", "p", "lp-price")}
              {rich(
                "note",
                "Cancela cuando quieras.",
                "p",
                "lp-price-note",
              )}
              <div className="lp-actions" style={actionsStyle}>
                <ButtonLink
                  label={rich("cta", "Elegir plan")}
                  url={str(props, "url", "#")}
                  editable={editable}
                  buttonStyle={block.style?.button}
                />
              </div>
            </div>
          </div>
        </section>
      );

    case "faq": {
      const faqs = items(props, "items");
      const list = faqs.length
        ? faqs
        : [
            { title: "¿Cómo funciona?", text: "Elige una plantilla o describe tu idea a la IA." },
            { title: "¿Puedo editar después?", text: "Sí, todo es editable en el builder." },
          ];
      return (
        <section className="lp-section">
          <div className="lp-container">
            {rich(
              "title",
              "Preguntas frecuentes",
              "h2",
              "lp-heading lp-heading--center",
            )}
            <div className="lp-faq" style={{ marginTop: 24 }}>
              {list.map((item, index) => (
                <details className="lp-faq-item" key={`${item.title}-${index}`}>
                  <summary>{item.title}</summary>
                  <p className="lp-faq-answer">{item.text}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "countdown":
      return (
        <section className="lp-section lp-section--tight">
          <div className="lp-container">
            {rich(
              "title",
              "La oferta termina en",
              "h2",
              "lp-heading lp-heading--center",
            )}
            <div
              className="lp-countdown"
              style={{ marginTop: 18 }}
              data-countdown
              data-target={str(props, "target", "2027-01-01T00:00:00.000Z")}
            >
              {[
                ["days", "días"],
                ["hours", "horas"],
                ["minutes", "min"],
                ["seconds", "seg"],
              ].map(([unit, label]) => (
                <div className="lp-countdown-box" key={unit}>
                  <p className="lp-countdown-value" data-countdown-unit={unit}>
                    00
                  </p>
                  <p className="lp-countdown-label">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      );

    case "cta":
      return (
        <section className="lp-section">
          <div className="lp-container">
            <div className="lp-cta">
              {rich("title", "¿Listo para empezar?", "h2", "lp-heading")}
              <p className="lp-text" style={{ marginTop: 10 }}>
                {rich("text", "Crea tu landing hoy mismo.")}
              </p>
              <div className="lp-actions" style={actionsStyle}>
                <ButtonLink
                  label={rich("cta", "Empezar")}
                  url={str(props, "url", "#")}
                  editable={editable}
                  buttonStyle={block.style?.button}
                />
              </div>
            </div>
          </div>
        </section>
      );

    case "footer": {
      const links = items(props, "links");
      return (
        <footer className="lp-footer">
          <div className="lp-container">
            <div className="lp-footer__inner">
              {rich("text", "© 2026 Levertools", "p")}
              <div className="lp-footer__links">
                {(links.length
                  ? links
                  : [
                      { label: "Privacidad", url: "#" },
                      { label: "Términos", url: "#" },
                    ]
                ).map((link, index) => (
                  <a href={safeUrl(link.url ?? "#")} key={`${link.label}-${index}`}>
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </footer>
      );
    }

    default:
      return null;
    }
  })();

  return withBlockStyle(content, hasCombinedStyle ? combinedStyle : null, {
    spaced: Boolean(spacing),
    className: blockClassName,
    id: blockAnchor(block),
  });
}
