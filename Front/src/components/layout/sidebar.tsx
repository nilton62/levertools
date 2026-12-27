import {
  Globe,
  LayoutDashboard,
  LogOut,
  Plug,
  Settings,
  Workflow,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { useAuth } from "@/features/auth/auth-context";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/funnels", label: "Funnels", icon: Workflow },
  { to: "/domains", label: "Domains", icon: Globe },
  { to: "/integrations", label: "Integrations", icon: Plug },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate("/login", { replace: true });
  };

  return (
    <aside className="flex h-dvh w-[248px] shrink-0 flex-col border-r border-border bg-bg px-4 pb-4 pt-6">
      <Link
        to="/dashboard"
        onClick={onNavigate}
        className="flex items-center gap-3 rounded-control px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-primary font-display text-[24px] leading-none text-on-primary">
          L
        </span>
        <span className="min-w-0">
          <span className="block font-display text-[28px] leading-none text-text">
            Levertools
          </span>
          <span className="mt-1 block font-mono text-[11px] leading-none text-subtle">
            Consola de funnels
          </span>
        </span>
      </Link>

      <nav className="mt-10 flex-1 space-y-1" aria-label="Navegación principal">
        {items.map((item) => {
          const isActive =
            pathname === item.to || pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                isActive
                  ? "bg-primary text-on-primary"
                  : "text-muted hover:bg-text/[0.06] hover:text-text",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border pt-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-border bg-surface font-mono text-xs font-medium text-text">
            {initials(user?.name ?? "LT")}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-text">
              {user?.name ?? "Invitado"}
            </p>
            <p className="truncate text-xs text-subtle">{user?.email ?? ""}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-sm font-medium text-muted transition-colors duration-150 hover:bg-text/[0.06] hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Salir
        </button>
      </div>
    </aside>
  );
}
