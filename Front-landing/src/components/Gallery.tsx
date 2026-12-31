import { Globe } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { SCREENSHOTS } from "../content/links";
import { useI18n } from "../i18n";
import { ConsoleFrame } from "./ConsoleFrame";
import { Reveal } from "./Reveal";

export function Gallery() {
  const { t } = useI18n();
  const { gallery } = t;
  const [activeIndex, setActiveIndex] = useState(0);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const active = gallery.items[activeIndex];
  const shot = SCREENSHOTS[active.id];

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const count = gallery.items.length;
    const next = event.key === "ArrowRight" ? (index + 1) % count : (index - 1 + count) % count;
    setActiveIndex(next);
    tabsRef.current[next]?.focus();
  };

  return (
    <section id="galeria" className="lt-section border-y border-border bg-elevated">
      <div className="lt-container">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="lt-heading-lg max-w-[14ch]">{gallery.title}</h2>
            <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted md:text-lg">
              {gallery.subtitle}
            </p>
          </div>
          <p className="lt-mono hidden text-subtle md:block">{gallery.hint}</p>
        </Reveal>

        <Reveal className="mt-10">
          <div
            role="tablist"
            aria-label={gallery.hint}
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2"
          >
            {gallery.items.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabsRef.current[index] = node;
                  }}
                  id={`gallery-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`gallery-panel-${item.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={`h-10 shrink-0 cursor-pointer rounded-control border px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                    selected
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-muted hover:border-primary/40 hover:text-text"
                  }`}
                >
                  {item.tab}
                </button>
              );
            })}
          </div>

          <div
            key={active.id}
            id={`gallery-panel-${active.id}`}
            role="tabpanel"
            aria-labelledby={`gallery-tab-${active.id}`}
            className="animate-rise mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]"
          >
            <ConsoleFrame url={active.url} corners>
              <img
                src={shot.src}
                width={shot.width}
                height={shot.height}
                alt={active.alt}
                loading="lazy"
                decoding="async"
                className="w-full"
              />
            </ConsoleFrame>

            <div className="lg:pt-2">
              <p className="lt-mono text-primary">
                {String(activeIndex + 1).padStart(2, "0")} / {String(gallery.items.length).padStart(2, "0")}
              </p>
              <h3 className="lt-heading-md mt-4">{active.title}</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted md:text-[15px]">{active.text}</p>
              <p className="mt-6 flex items-center gap-2 border-t border-border pt-4 font-mono text-xs leading-none text-subtle">
                <Globe className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.8} aria-hidden="true" />
                <span className="truncate">{active.url}</span>
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
