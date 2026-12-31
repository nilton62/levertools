import { LANGS, useI18n } from "../i18n";
import { LANG_LABELS, type Lang } from "../i18n/types";

interface LanguageSwitcherProps {
  className?: string;
  size?: "sm" | "md";
}

export function LanguageSwitcher({ className = "", size = "sm" }: LanguageSwitcherProps) {
  const { lang, setLang, t } = useI18n();
  const height = size === "sm" ? "h-8" : "h-10";

  return (
    <div
      role="group"
      aria-label={t.nav.languageLabel}
      className={`inline-flex items-center rounded-control border border-border bg-elevated p-0.5 ${className}`}
    >
      {LANGS.map((code: Lang) => {
        const active = code === lang;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            aria-label={code === "es" ? "Español" : code === "en" ? "English" : "Português"}
            className={`${height} min-w-8 cursor-pointer rounded-[6px] px-2 font-mono text-[11px] font-medium leading-none tracking-[0.06em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
              active
                ? "bg-primary text-on-primary"
                : "text-subtle hover:text-text"
            }`}
          >
            {LANG_LABELS[code]}
          </button>
        );
      })}
    </div>
  );
}
