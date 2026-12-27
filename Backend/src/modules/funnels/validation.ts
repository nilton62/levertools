import { randomUUID } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { ValidationError } from "../../errors.js";

export const themeIds = ["aurora", "minimal", "neon", "editorial", "product"] as const;
export const stepTypes = ["landing", "opt-in", "sales", "thank-you", "checkout"] as const;
export const blockTypes = [
  "hero",
  "section",
  "columns",
  "feature-grid",
  "headline",
  "text",
  "link",
  "image",
  "video",
  "button",
  "modal",
  "card",
  "form",
  "testimonial",
  "logo-cloud",
  "pricing",
  "faq",
  "countdown",
  "cta",
  "footer",
] as const;

const containerTypes = new Set(["section", "columns", "feature-grid"]);
const richTextKeys = new Set([
  "title",
  "subtitle",
  "text",
  "quote",
  "content",
  "description",
  "label",
  "kicker",
  "note",
  "eyebrow",
  "author",
  "successMessage",
  "errorMessage",
  "placeholder",
  "buttonLabel",
  "alt",
]);

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: ["b", "strong", "i", "em", "s", "del", "u", "span", "font", "br", "a"],
  allowedAttributes: {
    a: ["href", "target", "rel", "title"],
    span: ["style", "color"],
    font: ["style", "color"],
  },
  allowedSchemes: ["https"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
};

const styleSchema = z.record(z.string(), z.unknown()).optional();

export type BlockInput = {
  id?: string | undefined;
  type: (typeof blockTypes)[number];
  variant?: string | undefined;
  order?: number | undefined;
  props: Record<string, unknown>;
  style?: Record<string, unknown> | undefined;
  children?: BlockInput[] | undefined;
};

export const blockSchema: z.ZodType<BlockInput> = z.lazy(() =>
  z
    .object({
      id: z.string().min(1).max(100).optional(),
      type: z.enum(blockTypes),
      variant: z.string().max(80).optional(),
      order: z.number().int().min(0).optional(),
      props: z.record(z.string(), z.unknown()).default({}),
      style: styleSchema,
      children: z.array(blockSchema).max(50).optional(),
    })
    .strict(),
);

export const freeformPatchSchema = z
  .object({
    nodeId: z.string().min(1).max(200),
    field: z.enum(["text", "image", "link", "video", "form", "style", "palette"]),
    value: z.unknown(),
  })
  .strict();

export const stepSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const stepSchema = z
  .object({
    id: z.string().min(1).max(100).optional(),
    funnelId: z.string().optional(),
    type: z.enum(stepTypes),
    name: z.string().trim().min(1).max(120),
    slug: stepSlugSchema.optional(),
    isRoot: z.boolean().optional(),
    order: z.number().int().min(0).optional(),
    themeId: z.enum(themeIds),
    maxWidth: z.number().int().min(320).max(1920).optional(),
    fontFamily: z.string().max(120).optional(),
    tokens: z.record(z.string(), z.string()).optional(),
    renderMode: z.enum(["blocks", "freeform"]).optional(),
    artifactId: z.string().uuid().nullable().optional(),
    artifactPatches: z.array(freeformPatchSchema).max(500).optional(),
    freeform: z.unknown().optional(),
    blocks: z.array(blockSchema).max(100),
  })
  .strict();

export const funnelPatchSchema = z
  .object({
    name: z.string().trim().min(3).max(80).optional(),
    slug: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    domainId: z.string().uuid().nullable().optional(),
    themeId: z.enum(themeIds).nullable().optional(),
    steps: z.array(stepSchema).max(20).optional(),
  })
  .passthrough();

export const createFunnelSchema = z
  .object({
    name: z.string().trim().min(3).max(80),
    method: z.enum(["blank", "template", "ai"]).default("blank"),
  })
  .strict();

function validateUrl(value: string) {
  if (value.startsWith("#") || value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function walkProps(value: unknown, path: string) {
  if (typeof value === "string") {
    if (value.length > 2000) throw new ValidationError(`El campo ${path} supera 2000 caracteres`);
    return;
  }
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) walkProps(item, `${path}[${index}]`);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new ValidationError("Propiedad no permitida");
      }
      if (typeof child === "string" && /^(url|href|link|src|action)$/i.test(key) && !validateUrl(child)) {
        throw new ValidationError(`URL no permitida en ${path}.${key}`);
      }
      walkProps(child, `${path}.${key}`);
    }
  }
}

function sanitizeValue(value: unknown, key?: string): unknown {
  if (typeof value === "string") {
    if (key && richTextKeys.has(key)) {
      return sanitizeHtml(value, sanitizeOptions);
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, key));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value)) {
      output[childKey] = sanitizeValue(child, childKey);
    }
    return output;
  }
  return value;
}

function validateBlocks(blocks: BlockInput[], depth = 0): BlockInput[] {
  if (depth > 5) throw new ValidationError("Profundidad de bloques excedida");
  return blocks.map((block, index) => {
    if (block.children?.length && !containerTypes.has(block.type)) {
      throw new ValidationError(`El bloque ${block.type} no acepta hijos`);
    }
    walkProps(block.props, `blocks[${index}].props`);
    walkProps(block.style, `blocks[${index}].style`);
    const sanitizedProps = sanitizeValue(block.props) as Record<string, unknown>;
    return {
      ...block,
      id: block.id ?? randomUUID(),
      order: block.order ?? index,
      props: sanitizedProps,
      ...(block.children ? { children: validateBlocks(block.children, depth + 1) } : {}),
    };
  });
}

export function normalizeSteps(steps: z.infer<typeof stepSchema>[], funnelId: string) {
  return steps.map((step, index) => ({
    ...step,
    id: step.id ?? randomUUID(),
    funnelId,
    order: index,
    blocks: validateBlocks(step.blocks as BlockInput[]),
  }));
}

export function normalizeNewSteps(steps: z.infer<typeof stepSchema>[], funnelId: string) {
  return normalizeSteps(steps, funnelId);
}

const reservedStepSlugs = new Set(["assets"]);

export function defaultStepSlug(funnelSlug: string, index: number) {
  if (index === 0) return funnelSlug;
  const suffix = `-paso-${index + 1}`;
  return `${funnelSlug.slice(0, 80 - suffix.length)}${suffix}`;
}

export function normalizeStepSlugs<T extends { slug?: string | undefined; isRoot?: boolean | undefined }>(
  steps: T[],
  funnelSlug: string,
) {
  const seen = new Set<string>();
  let rootCount = 0;
  return steps.map((step, index) => {
    const isRoot = Boolean(step.isRoot);
    if (isRoot) rootCount += 1;
    const slug = (step.slug?.trim().toLowerCase() || defaultStepSlug(funnelSlug, index));
    if (!stepSlugSchema.safeParse(slug).success) {
      throw new ValidationError(
        `El slug del paso "${slug}" no es válido: usa minúsculas, números y guiones (2-80 caracteres).`,
      );
    }
    if (reservedStepSlugs.has(slug)) {
      throw new ValidationError(`El slug de paso "${slug}" está reservado por la plataforma.`);
    }
    if (seen.has(slug)) {
      throw new ValidationError(`El slug de paso "${slug}" está repetido en el funnel.`);
    }
    seen.add(slug);
    return { ...step, slug, isRoot };
  }).map((step) => {
    if (rootCount > 1) {
      throw new ValidationError("Solo un paso puede ser la página principal del dominio.");
    }
    return step;
  });
}
