import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  Workflow,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api/client";
import type { Funnel, FunnelStatus } from "@/lib/api/types";
import { formatDate, formatNumber } from "@/lib/format";
import { CreateFunnelDialog } from "./create-funnel-dialog";

const statusLabels: Record<FunnelStatus, string> = {
  draft: "Borrador",
  published: "Publicado",
  archived: "Archivado",
};

function StatusBadge({ status }: { status: FunnelStatus }) {
  const tone =
    status === "published" ? "success" : status === "archived" ? "neutral" : "warning";
  return <Badge tone={tone}>{statusLabels[status]}</Badge>;
}

export function FunnelsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | FunnelStatus>("all");
  const [deleteTarget, setDeleteTarget] = useState<Funnel | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const createOpen = searchParams.get("create") === "1";

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["funnels"],
    queryFn: api.funnels.list,
  });

  const remove = useMutation({
    mutationFn: api.funnels.remove,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["funnels"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setDeleteTarget(null);
    },
    onError: (cause) =>
      setActionError(
        cause instanceof ApiError ? cause.message : "No pudimos eliminar el funnel.",
      ),
  });

  const duplicate = useMutation({
    mutationFn: api.funnels.duplicate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["funnels"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (cause) =>
      setActionError(
        cause instanceof ApiError ? cause.message : "No pudimos duplicar el funnel.",
      ),
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data ?? []).filter((funnel) => {
      const matchesSearch = !term || funnel.name.toLowerCase().includes(term);
      const matchesStatus = status === "all" || funnel.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [data, search, status]);

  const openCreate = (open: boolean) => {
    const next = new URLSearchParams(searchParams);
    if (open) next.set("create", "1");
    else next.delete("create");
    setSearchParams(next, { replace: true });
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Funnels"
        description="Crea, edita y publica los funnels de tu workspace."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => openCreate(true)}
          >
            Crear funnel
          </Button>
        }
      />

      {actionError ? (
        <p
          role="alert"
          className="rounded-control border border-danger/35 bg-danger/10 px-4 py-3 text-sm leading-relaxed text-danger"
        >
          {actionError}
        </p>
      ) : null}

      {isError ? (
        <EmptyState
          title="No pudimos cargar los funnels"
          description="Revisa tu conexión e intenta de nuevo."
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar funnels..."
                className="pl-9"
                aria-label="Buscar funnels"
              />
            </div>
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as "all" | FunnelStatus)}
              aria-label="Filtrar por estado"
              className="sm:w-48"
            >
              <option value="all">Todos los estados</option>
              <option value="draft">Borrador</option>
              <option value="published">Publicado</option>
              <option value="archived">Archivado</option>
            </Select>
            {data && data.length > 0 ? (
              <p className="font-mono text-xs tabular text-subtle sm:ml-2 sm:shrink-0">
                {filtered.length} / {data.length}
              </p>
            ) : null}
          </div>

          {data && data.length === 0 ? (
            <EmptyState
              icon={<Workflow className="h-5 w-5" />}
              title="Aún no tienes funnels"
              description="Crea tu primer funnel para empezar a captar leads."
              action={
                <Button onClick={() => openCreate(true)} leftIcon={<Plus className="h-4 w-4" />}>
                  Crear funnel
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No hay funnels con esos filtros"
              description="Prueba con otro término o limpia los filtros."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setStatus("all");
                  }}
                >
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <>
              <div className="hidden overflow-hidden rounded-card border border-border bg-surface md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-elevated/60">
                    <tr className="font-mono text-[11px] uppercase tracking-[0.06em] text-subtle">
                      <th className="px-5 py-3 font-medium">Nombre</th>
                      <th className="px-5 py-3 font-medium">Estado</th>
                      <th className="px-5 py-3 font-medium">Conversiones</th>
                      <th className="px-5 py-3 font-medium">Actualizado</th>
                      <th className="px-5 py-3 text-right font-medium">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((funnel) => (
                      <tr
                        key={funnel.id}
                        className="border-t border-border/70 transition-colors duration-150 hover:bg-text/[0.03]"
                      >
                        <td className="px-5 py-4">
                          <Link
                            to={`/funnels/${funnel.id}/builder`}
                            className="font-display text-xl leading-tight text-text transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                          >
                            {funnel.name}
                          </Link>
                          <p
                            className="mt-1 max-w-[360px] truncate font-mono text-xs leading-none text-subtle"
                            title={funnel.publicUrl ?? `/${funnel.slug}`}
                          >
                            {funnel.publicUrl ?? `/${funnel.slug}`}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={funnel.status} />
                        </td>
                        <td className="tabular px-5 py-4 text-muted">
                          {formatNumber(funnel.conversions)}
                        </td>
                        <td className="tabular px-5 py-4 text-muted">
                          {formatDate(funnel.updatedAt)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            {funnel.publicUrl ? (
                              <a
                                href={funnel.publicUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Ver ${funnel.name} en su dirección`}
                                title={`Abrir ${funnel.publicUrl}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-transparent bg-transparent text-muted transition-colors duration-150 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                              >
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              </a>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Editar ${funnel.name}`}
                              onClick={() => navigate(`/funnels/${funnel.id}/builder`)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Duplicar ${funnel.name}`}
                              onClick={() => duplicate.mutate(funnel.id)}
                              isLoading={duplicate.isPending && duplicate.variables === funnel.id}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Eliminar ${funnel.name}`}
                              className="hover:bg-danger/10 hover:text-danger"
                              onClick={() => setDeleteTarget(funnel)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 md:hidden">
                {filtered.map((funnel) => (
                  <Card key={funnel.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/funnels/${funnel.id}/builder`}
                          className="block truncate font-display text-xl leading-tight text-text"
                        >
                          {funnel.name}
                        </Link>
                        <p className="mt-1.5 font-mono text-xs text-subtle">
                          {formatNumber(funnel.conversions)} conversiones ·{" "}
                          {formatDate(funnel.updatedAt)}
                        </p>
                        {funnel.publicUrl ? (
                          <p
                            className="mt-1 max-w-full truncate font-mono text-[11px] text-subtle"
                            title={funnel.publicUrl}
                          >
                            {funnel.publicUrl}
                          </p>
                        ) : null}
                      </div>
                      <StatusBadge status={funnel.status} />
                    </div>
                    <div className="mt-4 flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => navigate(`/funnels/${funnel.id}/builder`)}
                      >
                        Editar
                      </Button>
                      {funnel.publicUrl ? (
                        <a
                          href={funnel.publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Ver ${funnel.name} en su dirección`}
                          title={`Abrir ${funnel.publicUrl}`}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-text transition-colors duration-150 hover:border-primary/60 hover:bg-surface-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          Ver
                        </a>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Duplicar ${funnel.name}`}
                        onClick={() => duplicate.mutate(funnel.id)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Eliminar ${funnel.name}`}
                        className="hover:bg-danger/10 hover:text-danger"
                        onClick={() => setDeleteTarget(funnel)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <CreateFunnelDialog
        open={createOpen}
        onClose={() => openCreate(false)}
        onCreated={(funnel) => navigate(`/funnels/${funnel.id}/builder`)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar funnel"
        description={
          deleteTarget
            ? `Se eliminará «${deleteTarget.name}» y no se podrá recuperar.`
            : ""
        }
        confirmLabel="Eliminar"
        isLoading={remove.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
