import { LINKS } from "../content/links";
import { useI18n } from "../i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export function Footer() {
  const { t } = useI18n();
  const { footer } = t;

  return (
    <footer className="border-t border-border bg-bg">
      <div className="lt-container py-14">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo label={t.nav.homeLabel} />
            <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-muted">{footer.tagline}</p>
          </div>

          <nav aria-label={footer.productTitle}>
            <h3 className="lt-mono text-subtle">{footer.productTitle}</h3>
            <ul className="mt-4 space-y-2.5">
              {footer.product.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-muted no-underline transition-colors hover:text-text"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={footer.accountTitle}>
            <h3 className="lt-mono text-subtle">{footer.accountTitle}</h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={LINKS.register}
                  className="text-sm font-semibold text-primary no-underline transition-colors hover:text-text"
                >
                  {footer.register}
                </a>
              </li>
              <li>
                <a
                  href={LINKS.login}
                  className="text-sm text-muted no-underline transition-colors hover:text-text"
                >
                  {footer.login}
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-5 border-t border-border pt-6 md:flex-row md:items-center">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-5">
            <p className="text-xs text-subtle">{footer.rights}</p>
            <p className="text-xs text-subtle">{footer.note}</p>
          </div>
          <LanguageSwitcher />
        </div>
      </div>
    </footer>
  );
}
