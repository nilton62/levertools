import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "@/lib/cn";

const fieldBase =
  "w-full rounded-control border border-border bg-elevated text-sm text-text placeholder:text-subtle transition-[border-color,box-shadow,background-color] duration-150 hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50";

export function Input({
  className,
  ...props
}: ComponentPropsWithRef<"input">) {
  return (
    <input className={cn(fieldBase, "h-10 px-3", className)} {...props} />
  );
}

export function Textarea({
  className,
  ...props
}: ComponentPropsWithRef<"textarea">) {
  return (
    <textarea
      className={cn(fieldBase, "min-h-24 px-3 py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  ...props
}: ComponentPropsWithRef<"select">) {
  return (
    <select
      className={cn(fieldBase, "h-10 appearance-none px-3 pr-8", className)}
      {...props}
    />
  );
}

export function Field({
  label,
  htmlFor,
  error,
  help,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  help?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-[13px] font-medium leading-5 text-text"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs leading-5 text-danger">
          {error}
        </p>
      ) : help ? (
        <p id={`${htmlFor}-help`} className="text-xs leading-5 text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}
