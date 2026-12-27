import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";

import { initials } from "@/lib/format";
import { useAuth } from "@/features/auth/auth-context";

const titles: Array<[string, string]> = [
  ["/dashboard", "Dashboard"],
  ["/funnels", "Funnels"],
  ["/domains", "Domains"],
  ["/integrations", "Integrations"],
  ["/settings", "Settings"],
];

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const title =
    titles.find(([path]) => pathname === path || pathname.startsWith(`${path}/`))?.[1] ??
    "Levertools";

  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-border bg-bg px-5 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Abrir menú"
          className="-ml-2 grid h-9 w-9 place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-text/[0.06] hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="flex min-w-0 items-center gap-2 font-mono text-xs text-subtle">
          <span className="hidden sm:inline">Workspace</span>
          <span className="hidden text-border sm:inline" aria-hidden="true">
            /
          </span>
          <span className="truncate font-sans text-[13px] font-medium text-text">
            {title}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-[13px] font-medium leading-4 text-text">{user?.name}</p>
          <p className="mt-0.5 text-xs leading-4 text-subtle">{user?.email}</p>
        </div>
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-border bg-surface font-mono text-xs font-medium text-text">
          {initials(user?.name ?? "LT")}
        </div>
      </div>
    </header>
  );
}
