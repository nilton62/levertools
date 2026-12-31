import type { GalleryId } from "../i18n/types";

export const LINKS = {
  register: "https://app.levertools.com/register",
  login: "https://app.levertools.com/login",
  app: "https://app.levertools.com",
  site: "https://www.levertools.com",
} as const;

export const SCREENSHOTS: Record<
  GalleryId,
  { src: string; width: number; height: number }
> = {
  builder: { src: "/screenshots/builder.webp", width: 2160, height: 1350 },
  dashboard: { src: "/screenshots/dashboard.webp", width: 2160, height: 1350 },
  domains: { src: "/screenshots/domains.webp", width: 2160, height: 1350 },
  integrations: { src: "/screenshots/integrations.webp", width: 2160, height: 1350 },
  funnels: { src: "/screenshots/funnels.webp", width: 2160, height: 1350 },
};

export const SCREENSHOT_ORDER: GalleryId[] = [
  "builder",
  "dashboard",
  "domains",
  "integrations",
  "funnels",
];
