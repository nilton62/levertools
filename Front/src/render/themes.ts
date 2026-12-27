import type { CSSProperties } from "react";

import type { ThemeId } from "@/lib/api/types";

export interface ThemePreset {
  id: ThemeId;
  label: string;
  description: string;
  variables: Record<string, string>;
}

export const themes: Record<ThemeId, ThemePreset> = {
  aurora: {
    id: "aurora",
    label: "Aurora",
    description: "Dark futurista con cyan y violeta.",
    variables: {
      "--lp-bg": "#05070d",
      "--lp-bg-image":
        "radial-gradient(circle at 15% 0%, rgba(34,211,238,0.22), transparent 35%), radial-gradient(circle at 85% 10%, rgba(167,139,250,0.20), transparent 40%)",
      "--lp-surface": "rgba(16,20,33,0.78)",
      "--lp-surface-2": "rgba(255,255,255,0.04)",
      "--lp-border": "rgba(255,255,255,0.12)",
      "--lp-text": "#f0f4ff",
      "--lp-muted": "#a5b0c8",
      "--lp-primary": "#22d3ee",
      "--lp-primary-contrast": "#05070d",
      "--lp-accent": "#a78bfa",
      "--lp-hero-image":
        "linear-gradient(135deg, rgba(34,211,238,0.16), rgba(167,139,250,0.16))",
      "--lp-radius": "18px",
      "--lp-font": "Inter, Geist, system-ui, sans-serif",
      "--lp-heading-font": "Inter, Geist, system-ui, sans-serif",
    },
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    description: "Claro, limpio y con mucho aire.",
    variables: {
      "--lp-bg": "#f8fafc",
      "--lp-bg-image": "none",
      "--lp-surface": "#ffffff",
      "--lp-surface-2": "#f1f5f9",
      "--lp-border": "#e2e8f0",
      "--lp-text": "#0f172a",
      "--lp-muted": "#475569",
      "--lp-primary": "#2563eb",
      "--lp-primary-contrast": "#ffffff",
      "--lp-accent": "#7c3aed",
      "--lp-hero-image":
        "linear-gradient(135deg, rgba(37,99,235,0.08), rgba(124,58,237,0.06))",
      "--lp-radius": "14px",
      "--lp-font": "Inter, system-ui, sans-serif",
      "--lp-heading-font": "Inter, system-ui, sans-serif",
    },
  },
  neon: {
    id: "neon",
    label: "Neon",
    description: "Oscuro, fucsia y cyan para lanzamientos.",
    variables: {
      "--lp-bg": "#05030a",
      "--lp-bg-image":
        "radial-gradient(circle at 20% 0%, rgba(240,171,252,0.18), transparent 35%), radial-gradient(circle at 90% 20%, rgba(34,211,238,0.14), transparent 40%)",
      "--lp-surface": "rgba(255,255,255,0.05)",
      "--lp-surface-2": "rgba(240,171,252,0.08)",
      "--lp-border": "rgba(240,171,252,0.22)",
      "--lp-text": "#fdf4ff",
      "--lp-muted": "#d8b4fe",
      "--lp-primary": "#f0abfc",
      "--lp-primary-contrast": "#1a001f",
      "--lp-accent": "#22d3ee",
      "--lp-hero-image":
        "linear-gradient(135deg, rgba(240,171,252,0.18), rgba(34,211,238,0.12))",
      "--lp-radius": "10px",
      "--lp-font": "Space Grotesk, Inter, system-ui, sans-serif",
      "--lp-heading-font": "Space Grotesk, Inter, system-ui, sans-serif",
    },
  },
  editorial: {
    id: "editorial",
    label: "Editorial",
    description: "Cálido, serif y composición de revista.",
    variables: {
      "--lp-bg": "#f5f1e8",
      "--lp-bg-image": "none",
      "--lp-surface": "#fffaf0",
      "--lp-surface-2": "#efe7d8",
      "--lp-border": "#d6cec0",
      "--lp-text": "#1c1917",
      "--lp-muted": "#57534e",
      "--lp-primary": "#9a3412",
      "--lp-primary-contrast": "#ffffff",
      "--lp-accent": "#0f766e",
      "--lp-hero-image":
        "linear-gradient(135deg, rgba(154,52,18,0.08), rgba(15,118,110,0.06))",
      "--lp-radius": "4px",
      "--lp-font": "Georgia, 'Times New Roman', serif",
      "--lp-heading-font": "Georgia, 'Times New Roman', serif",
    },
  },
  product: {
    id: "product",
    label: "Product",
    description: "Limpio y directo para SaaS o ecommerce.",
    variables: {
      "--lp-bg": "#f7f7f8",
      "--lp-bg-image": "none",
      "--lp-surface": "#ffffff",
      "--lp-surface-2": "#f1f1f4",
      "--lp-border": "#e4e4e7",
      "--lp-text": "#111827",
      "--lp-muted": "#52525b",
      "--lp-primary": "#4f46e5",
      "--lp-primary-contrast": "#ffffff",
      "--lp-accent": "#06b6d4",
      "--lp-hero-image":
        "linear-gradient(135deg, rgba(79,70,229,0.08), rgba(6,182,212,0.08))",
      "--lp-radius": "12px",
      "--lp-font": "Inter, system-ui, sans-serif",
      "--lp-heading-font": "Inter, system-ui, sans-serif",
    },
  },
};

export function themeStyle(themeId: ThemeId): CSSProperties {
  return (themes[themeId] ?? themes.aurora).variables as CSSProperties;
}

export const themeList = Object.values(themes);
