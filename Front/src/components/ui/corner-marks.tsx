import { cn } from "@/lib/cn";

/**
 * Marcas de corte editoriales en las cuatro esquinas.
 * El contenedor padre debe ser `relative`.
 */
export function CornerMarks({
  className,
  tone = "default",
}: {
  className?: string;
  tone?: "default" | "strong";
}) {
  const color = tone === "strong" ? "border-text" : "border-text/45";
  const base = cn("pointer-events-none absolute h-2.5 w-2.5", color);
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0", className)}
    >
      <span className={cn(base, "-left-px -top-px border-l border-t")} />
      <span className={cn(base, "-right-px -top-px border-r border-t")} />
      <span className={cn(base, "-bottom-px -left-px border-b border-l")} />
      <span className={cn(base, "-bottom-px -right-px border-b border-r")} />
    </div>
  );
}
