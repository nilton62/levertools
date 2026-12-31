export type Lang = "es" | "en" | "pt";

export const LANGS: Lang[] = ["es", "en", "pt"];
export const LANG_LABELS: Record<Lang, string> = {
  es: "ES",
  en: "EN",
  pt: "PT",
};

export type IconKey =
  | "users"
  | "layers"
  | "clock"
  | "sparkles"
  | "builder"
  | "globe"
  | "bag"
  | "activity"
  | "chart"
  | "download";

export type GalleryId = "dashboard" | "builder" | "domains" | "integrations" | "funnels";

export interface LinkItem {
  label: string;
  href: string;
}

export interface Dictionary {
  meta: {
    title: string;
    description: string;
    ogLocale: string;
  };
  nav: {
    problem: string;
    how: string;
    features: string;
    useCases: string;
    pricing: string;
    faq: string;
    login: string;
    cta: string;
    openMenu: string;
    closeMenu: string;
    languageLabel: string;
    homeLabel: string;
  };
  hero: {
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    proof: string[];
    frame: {
      url: string;
      badge: string;
      alt: string;
    };
    chips: string[];
  };
  capabilities: string[];
  problem: {
    title: string;
    lead: string;
    items: { icon: IconKey; title: string; text: string }[];
    compare: {
      beforeLabel: string;
      afterLabel: string;
      before: string[];
      after: string[];
    };
  };
  how: {
    title: string;
    subtitle: string;
    steps: { title: string; text: string }[];
    footnote: string;
  };
  features: {
    title: string;
    subtitle: string;
    items: {
      id: string;
      icon: IconKey;
      size: "large" | "medium" | "wide";
      title: string;
      text: string;
      points?: string[];
      image?: "builder" | "dashboard";
      imageAlt?: string;
    }[];
  };
  gallery: {
    title: string;
    subtitle: string;
    hint: string;
    items: {
      id: GalleryId;
      tab: string;
      url: string;
      title: string;
      text: string;
      alt: string;
    }[];
  };
  useCases: {
    title: string;
    subtitle: string;
    items: { audience: string; title: string; text: string; points: string[] }[];
  };
  pricing: {
    badge: string;
    title: string;
    price: string;
    priceNote: string;
    text: string;
    includesTitle: string;
    includes: string[];
    cta: string;
    secondary: string;
  };
  faq: {
    title: string;
    subtitle: string;
    items: { q: string; a: string }[];
  };
  finalCta: {
    title: string;
    text: string;
    cta: string;
    secondary: string;
  };
  footer: {
    tagline: string;
    productTitle: string;
    accountTitle: string;
    product: LinkItem[];
    register: string;
    login: string;
    languageLabel: string;
    rights: string;
    note: string;
  };
}
