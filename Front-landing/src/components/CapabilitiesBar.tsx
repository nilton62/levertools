import { useI18n } from "../i18n";

export function CapabilitiesBar() {
  const { t } = useI18n();
  return (
    <section aria-label="Capacidades" className="border-y border-border bg-elevated">
      <div className="lt-container py-4">
        <ul className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5 md:justify-between">
          {t.capabilities.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.1em] text-muted"
            >
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-primary" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
