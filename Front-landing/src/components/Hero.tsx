import { ArrowRight, ArrowUpRight, Check, Eye, Sparkles } from "lucide-react";
import { LINKS, SCREENSHOTS } from "../content/links";
import { useI18n } from "../i18n";
import { ConsoleFrame } from "./ConsoleFrame";

export function Hero() {
  const { t } = useI18n();
  const heroImg = SCREENSHOTS.builder;

  return (
    <section id="top" className="relative overflow-hidden pb-16 pt-12 md:pb-24 md:pt-20">
      <div className="lt-container">
        <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
          <div className="animate-rise">
            <h1 className="lt-heading-xl max-w-[13ch]">
              {t.hero.titleBefore}
              <span className="text-primary">{t.hero.titleAccent}</span>
              {t.hero.titleAfter}
            </h1>
            <p className="mt-6 max-w-[54ch] text-base leading-relaxed text-muted md:text-lg">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href={LINKS.register} className="btn btn-primary no-underline">
                {t.hero.primaryCta}
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </a>
              <a href={LINKS.login} className="btn btn-secondary no-underline">
                {t.hero.secondaryCta}
                <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </a>
            </div>

            <ul className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
              {t.hero.proof.map((item) => (
                <li key={item} className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
                  <Check className="h-3.5 w-3.5 text-primary" strokeWidth={2.6} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="animate-console relative lg:pl-2">
            <ConsoleFrame
              corners
              url={t.hero.frame.url}
              badge={t.hero.frame.badge}
              className="relative z-10"
            >
              <img
                src={heroImg.src}
                width={heroImg.width}
                height={heroImg.height}
                alt={t.hero.frame.alt}
                fetchPriority="high"
                decoding="async"
              />
            </ConsoleFrame>

            <div className="absolute -left-2 top-14 z-20 hidden items-center gap-2 rounded-control border border-border bg-surface-solid px-3 py-2 font-mono text-[11px] leading-none text-text xl:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t.hero.chips[0]}
            </div>
            <div className="absolute -bottom-4 left-4 z-20 hidden items-center gap-2 rounded-control border border-border bg-surface-solid px-3 py-2 font-mono text-[11px] leading-none text-muted md:inline-flex">
              <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t.hero.chips[1]}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
