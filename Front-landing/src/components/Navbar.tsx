import { ArrowRight, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LINKS } from "../content/links";
import { useI18n } from "../i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export function Navbar() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "#problema", label: t.nav.problem },
    { href: "#como-funciona", label: t.nav.how },
    { href: "#funciones", label: t.nav.features },
    { href: "#casos-de-uso", label: t.nav.useCases },
    { href: "#precio", label: t.nav.pricing },
    { href: "#faq", label: t.nav.faq },
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg">
      <div className="lt-container flex h-[68px] items-center justify-between gap-4">
        <Logo label={t.nav.homeLabel} />

        <nav aria-label="Principal" className="hidden items-center gap-1 xl:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-control px-3 py-2 text-[13px] font-medium text-muted no-underline transition-colors duration-150 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <LanguageSwitcher />
          <a href={LINKS.login} className="btn btn-ghost btn-sm no-underline">
            {t.nav.login}
          </a>
          <a href={LINKS.register} className="btn btn-primary btn-sm no-underline">
            {t.nav.cta}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          </a>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSwitcher />
          <button
            type="button"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-text transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="border-t border-border bg-bg lg:hidden">
          <nav aria-label="Principal móvil" className="lt-container flex flex-col py-4">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-border/70 py-3 font-display text-xl font-bold tracking-[-0.02em] text-text no-underline last:border-b-0"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-4 flex flex-col gap-2">
              <a href={LINKS.register} className="btn btn-primary no-underline" onClick={() => setOpen(false)}>
                {t.nav.cta}
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </a>
              <a href={LINKS.login} className="btn btn-secondary no-underline" onClick={() => setOpen(false)}>
                {t.nav.login}
              </a>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
