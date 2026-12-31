import { ArrowRight, ArrowUpRight } from "lucide-react";
import { LINKS } from "../content/links";
import { useI18n } from "../i18n";
import { Reveal } from "./Reveal";

export function FinalCta() {
  const { t } = useI18n();
  const { finalCta } = t;

  return (
    <section className="pb-20 pt-4 md:pb-28">
      <div className="lt-container">
        <Reveal>
          <div className="relative overflow-hidden rounded-card border border-border border-t-2 border-t-primary bg-surface p-7 md:p-12 lg:p-16">
            <span aria-hidden="true" className="absolute -right-1 -top-1 h-4 w-4 border-r-2 border-t-2 border-primary" />
            <span aria-hidden="true" className="absolute -bottom-1 -left-1 h-4 w-4 border-b-2 border-l-2 border-primary" />
            <div className="grid items-end gap-10 lg:grid-cols-[1.45fr_1fr]">
              <h2 className="lt-heading-xl max-w-[15ch] text-[clamp(2.5rem,5.6vw,4.75rem)]">
                {finalCta.title}
              </h2>
              <div>
                <p className="max-w-[36ch] text-base leading-relaxed text-muted md:text-lg">
                  {finalCta.text}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a href={LINKS.register} className="btn btn-primary no-underline">
                    {finalCta.cta}
                    <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </a>
                  <a href={LINKS.login} className="btn btn-secondary no-underline">
                    {finalCta.secondary}
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
