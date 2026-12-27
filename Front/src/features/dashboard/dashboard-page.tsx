import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  MousePointerClick,
  Plus,
  Users,
  Wallet,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { formatCurrency, formatNumber, formatRelative } from "@/lib/format";

function KpiCell({
  label,
  value,
  icon,
  hint,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  hint: string;
}) {
  return (
    <div className="bg-surface p-5 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium leading-5 text-muted">{label}</p>
        <span className="text-primary" aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className="tabular mt-5 font-display text-[3rem] leading-none text-text">
        {value}
      </p>
      <p className="mt-3 text-xs leading-5 text-subtle">{hint}</p>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.dashboard.get,
  });

  if (isLoading) return <PageSkeleton />;

  if (isError || !data) {
    return (
      <div className="space-y-8">
        <PageHeader title="Dashboard" />
        <EmptyState
          title="No pudimos cargar el dashboard"
          description="Revisa tu conexión e intenta de nuevo."
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Tu workspace de un vistazo: tráfico, conversiones y funnels activos."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate("/funnels?create=1")}
          >
            Crear funnel
          </Button>
        }
      />

      <section
        aria-label="Métricas de los últimos 30 días"
        className="grid gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCell
          label="Visitors"
          value={formatNumber(data.kpis.visitors)}
          icon={<Users className="h-4 w-4" />}
          hint="Últimos 30 días"
        />
        <KpiCell
          label="Conversions"
          value={formatNumber(data.kpis.conversions)}
          icon={<MousePointerClick className="h-4 w-4" />}
          hint="Leads y compras"
        />
        <KpiCell
          label="Funnels"
          value={formatNumber(data.kpis.funnels)}
          icon={<Workflow className="h-4 w-4" />}
          hint="Activos y borradores"
        />
        <KpiCell
          label="Revenue"
          value={formatCurrency(data.kpis.revenueCents)}
          icon={<Wallet className="h-4 w-4" />}
          hint="Ingresos atribuidos"
        />
      </section>

      <div className="grid gap-8 xl:grid-cols-[1.5fr_1fr] xl:items-start">
        <section className="rounded-card border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="font-display text-2xl leading-none text-text">Top Funnels</h2>
            <Link
              to="/funnels"
              className="rounded-control text-[13px] font-semibold text-primary underline-offset-4 transition-colors hover:text-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Ver todos
            </Link>
          </div>

          {data.topFunnels.length > 0 ? (
            <ol className="divide-y divide-border">
              {data.topFunnels.map((funnel, index) => (
                <li key={funnel.id}>
                  <Link
                    to={`/funnels/${funnel.id}/builder`}
                    className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-text/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50"
                  >
                    <span className="flex min-w-0 items-center gap-4">
                      <span className="tabular w-8 shrink-0 font-display text-2xl leading-none text-subtle">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-text transition-colors group-hover:text-primary">
                          {funnel.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-subtle">
                          {formatNumber(funnel.conversions)} conversiones
                        </span>
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-subtle transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-text"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-5 py-8 text-sm leading-relaxed text-muted">
              Aún no hay funnels. Crea el primero para ver métricas.
            </p>
          )}
        </section>

        <section className="flex flex-col rounded-card border border-border bg-surface">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-2xl leading-none text-text">Actividad reciente</h2>
          </div>
          <div className="max-h-[488px] flex-1 divide-y divide-border overflow-y-auto">
            {data.activity.map((item) => (
              <div key={item.id} className="flex gap-3 px-5 py-3.5">
                <span
                  className={
                    item.type === "publish"
                      ? "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-success"
                      : item.type === "lead"
                        ? "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                        : "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                  }
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm leading-snug text-text">{item.message}</p>
                  <p className="mt-1 font-mono text-xs leading-none text-subtle">
                    {formatRelative(item.at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="border-t border-border px-5 py-3.5 font-mono text-[11px] leading-none text-subtle">
            Workspace Levertools
          </p>
        </section>
      </div>
    </div>
  );
}
