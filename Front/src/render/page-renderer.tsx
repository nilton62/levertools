import { Fragment, type CSSProperties, type ReactNode } from "react";

import type { Block, FunnelStep } from "@/lib/api/types";
import { BlockRenderer, type RenderMode } from "./block-renderer";
import { fontStack } from "./fonts";
import { themeStyle } from "./themes";

type RenderBlockWrapper = (
  block: Block,
  content: ReactNode,
  parentId: string | null,
) => ReactNode;

type RenderChildrenWrapper = (
  block: Block,
  children: ReactNode,
  containerClassName: string,
) => ReactNode;

type UpdateBlockProp = (blockId: string, key: string, value: string) => void;

function contrastColor(value: string): string | undefined {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return undefined;
  const raw = match[1];
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((character) => character + character)
          .join("")
      : raw;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 150 ? "#05070d" : "#ffffff";
}

function BlockList({
  blocks,
  mode,
  parentId,
  renderBlockWrapper,
  renderChildrenWrapper,
  onUpdateBlockProp,
}: {
  blocks: Block[];
  mode: RenderMode;
  parentId: string | null;
  renderBlockWrapper?: RenderBlockWrapper;
  renderChildrenWrapper?: RenderChildrenWrapper;
  onUpdateBlockProp?: UpdateBlockProp;
}) {
  return (
    <>
      {blocks.map((block) => {
        const content = (
          <BlockRenderer
            block={block}
            mode={mode}
            onUpdateProp={
              onUpdateBlockProp
                ? (key, value) => onUpdateBlockProp(block.id, key, value)
                : undefined
            }
            renderChildren={(children, containerClassName) => {
              const rendered = (
                <BlockList
                  blocks={children}
                  mode={mode}
                  parentId={block.id}
                  renderBlockWrapper={renderBlockWrapper}
                  renderChildrenWrapper={renderChildrenWrapper}
                  onUpdateBlockProp={onUpdateBlockProp}
                />
              );
              return renderChildrenWrapper
                ? renderChildrenWrapper(block, rendered, containerClassName)
                : (
                    <div className={containerClassName}>{rendered}</div>
                  );
            }}
          />
        );

        return (
          <Fragment key={block.id}>
            {renderBlockWrapper
              ? renderBlockWrapper(block, content, parentId)
              : content}
          </Fragment>
        );
      })}
    </>
  );
}

export function PageRenderer({
  step,
  mode = "preview",
  maxWidth,
  renderBlockWrapper,
  renderChildrenWrapper,
  onUpdateBlockProp,
}: {
  step: FunnelStep;
  mode?: RenderMode;
  maxWidth?: number;
  renderBlockWrapper?: RenderBlockWrapper;
  renderChildrenWrapper?: RenderChildrenWrapper;
  onUpdateBlockProp?: UpdateBlockProp;
}) {
  const width = step.maxWidth ?? maxWidth ?? 1120;
  const stepFont = fontStack(step.fontFamily);
  const contrast =
    step.tokens?.primary ? contrastColor(step.tokens.primary) : undefined;
  const tokenStyle: CSSProperties = {
    ...(step.tokens?.bg
      ? {
          "--lp-bg": step.tokens.bg,
          "--lp-bg-image": "none",
          "--lp-hero-image": "none",
        }
      : {}),
    ...(step.tokens?.text ? { "--lp-text": step.tokens.text } : {}),
    ...(step.tokens?.primary ? { "--lp-primary": step.tokens.primary } : {}),
    ...(contrast ? { "--lp-primary-contrast": contrast } : {}),
    ...(step.tokens?.accent ? { "--lp-accent": step.tokens.accent } : {}),
    ...(step.tokens?.surface
      ? {
          "--lp-surface": step.tokens.surface,
          "--lp-surface-2": step.tokens.surface,
        }
      : {}),
    ...(step.tokens?.radius ? { "--lp-radius": step.tokens.radius } : {}),
  } as CSSProperties;

  return (
    <div
      className="lp-page"
      data-theme={step.themeId}
      style={
        {
          ...themeStyle(step.themeId),
          ...tokenStyle,
          "--lp-content-max": `${width}px`,
          ...(stepFont
            ? { fontFamily: stepFont, "--lp-heading-font": stepFont }
            : {}),
        } as CSSProperties
      }
    >
      <BlockList
        blocks={step.blocks}
        mode={mode}
        parentId={null}
        renderBlockWrapper={renderBlockWrapper}
        renderChildrenWrapper={renderChildrenWrapper}
        onUpdateBlockProp={onUpdateBlockProp}
      />
    </div>
  );
}
