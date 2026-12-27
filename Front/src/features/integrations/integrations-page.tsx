import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Megaphone,
  Network,
  Plug,
  Settings2,
  ShoppingBag,
  Unplug,
} from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import type {
  AdcomboConfigureRequest,
  Integration,
  IntegrationCategory,
} from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import {
  AdcomboConfigModal,
  AdcomboOffersModal,
  AdcomboOrdersModal,
} from "./adcombo-modals";
import { MetaPixelsModal } from "./meta-modals";

const categories: Array<{ id: "all" | IntegrationCategory; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "publicidad", label: "Publicidad" },
  { id: "cpa", label: "Redes CPA" },
];

const categoryLabels: Record<IntegrationCategory, string> = {
  publicidad: "Publicidad",
  cpa: "Redes CPA",
};

const icons: Record<string, typeof Plug> = {
  "meta-pixel": Megaphone,
  adcombo: Network,
};

const statusMeta = {
  connected: { label: "Conectado", tone: "success" as const },
  available: { label: "Disponible", tone: "neutral" as const },
  error: { label: "Error", tone: "danger" as const },
  connecting: { label: "Conectando", tone: "info" as const },
};

export function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | IntegrationCategory>("all");
  const [disconnectTarget, setDisconnectTarget] = useState<Integration | null>(null);
  const [adcomboTarget, setAdcomboTarget] = useState<Integration | null>(null);
  const [offersTarget, setOffersTarget] = useState<Integration | null>(null);
  const [metaPixelsTarget, setMetaPixelsTarget] = useState<Integration | null>(null);
  const [ordersTarget, setOrdersTarget] = useState<Integration | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(
    null,
  );
  const [configError, setConfigError] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["integrations"],
    queryFn: api.integrations.list,
  });

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["integrations"] });

  const disconnect = useMutation({
    mutationFn: api.integrations.disconnect,
    onSuccess: () => {
      invalidate();
      setDisconnectTarget(null);
      setNotice({ tone: "success", message: "Integración desconectada." });
    },
  });

  const configureAdcombo = useMutation({
    mutationFn: (vars: { id: string; input: AdcomboConfigureRequest }) =>
      api.integrations.configureAdcombo(vars.id, vars.input),
    onSuccess: () => {
      invalidate();
      setAdcomboTarget(null);
      setConfigError(null);
      setNotice({ tone: "success", message: "Adcombo conectado correctamente." });
    },
    onError: (cause) => {
      setConfigError(
        cause instanceof Error
          ? cause.message
          : "No pudimos guardar la configuración de Adcombo.",
      );
    },
  });

  const testAdcombo = useMutation({
    mutationFn: (id: string) => api.integrations.testAdcombo(id),
    onSuccess: () => {
      setTestError(null);
      setTestMessage("Conexión con Adcombo correcta.");
      setNotice({ tone: "success", message: "Conexión con Adcombo correcta." });
      invalidate();
    },
    onError: (cause) => {
      const message =
        cause instanceof Error ? cause.message : "No pudimos conectar con Adcombo.";
      setTestMessage(null);
      setTestError(message);
      setNotice({ tone: "error", message });
    },
  });

  const filtered = (data ?? []).filter(
    (integration) => filter === "all" || integration.category === filter,
  );

  const openAdcomboConfig = (integration: Integration) => {
    setConfigError(null);
    setTestMessage(null);
    setTestError(null);
    setNotice(null);
    setAdcomboTarget(integration);
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Integrations"
        description="Conecta Facebook Meta y Adcombo (red CPA) para medir y optimizar tus funnels."
      />

      {notice ? (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-control border px-4 py-3 text-sm leading-relaxed",
            notice.tone === "success"
              ? "border-success/35 bg-success/10 text-success"
              : "border-danger/35 bg-danger/10 text-danger",
          )}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded-control text-xs font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {isError ? (
        <EmptyState
          title="No pudimos cargar las integraciones"
          description="Revisa tu conexión e intenta de nuevo."
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-border">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setFilter(category.id)}
                aria-pressed={filter === category.id}
                className={cn(
                  "-mb-px border-b-2 pb-3 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  filter === category.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted hover:text-text",
                )}
              >
                {category.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No hay integraciones en esta categoría"
              description="Prueba con otra categoría o limpia el filtro."
              action={
                <Button variant="secondary" onClick={() => setFilter("all")}>
                  Ver todas
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {filtered.map((integration) => {
                const Icon = icons[integration.key] ?? Plug;
                const meta = statusMeta[integration.status];
                const isConnected = integration.status === "connected";
                const isAdcombo = integration.key === "adcombo";
                const offers = integration.offers ?? [];
                const pixels = integration.pixels ?? [];
                return (
                  <Card key={integration.id} className="flex flex-col p-6 lg:p-7">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <Icon className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                        <div className="min-w-0">
                          <h2 className="font-display text-[2rem] leading-none text-text">
                            {integration.name}
                          </h2>
                          <p className="mt-2 font-mono text-xs leading-none text-subtle">
                            {categoryLabels[integration.category] ?? integration.category}
                          </p>
                        </div>
                      </div>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>

                    <p className="mt-4 max-w-[58ch] flex-1 text-sm leading-relaxed text-muted">
                      {integration.description}
                    </p>

                    {isAdcombo ? (
                      <div className="mt-5 space-y-1.5 border-t border-border pt-4 text-xs leading-relaxed text-muted">
                        <p>
                          {integration.hasApiKey
                            ? `API key configurada · ${offers.length} ${
                                offers.length === 1 ? "oferta" : "ofertas"
                              }`
                            : "Sin API key configurada"}
                        </p>
                        {integration.hasApiKey && offers.length === 0 ? (
                          <p className="text-warning">
                            Añade al menos una oferta para usar Adcombo en tus landings.
                          </p>
                        ) : null}
                        {offers.length > 0 ? (
                          <p className="truncate font-mono text-xs text-subtle">
                            {offers
                              .slice(0, 3)
                              .map(
                                (offer) =>
                                  `${offer.label} (#${offer.offerId} · ${offer.countryCode})`,
                              )
                              .join(" · ")}
                            {offers.length > 3 ? ` · +${offers.length - 3}` : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {integration.key === "meta-pixel" ? (
                      <div className="mt-5 space-y-1.5 border-t border-border pt-4 text-xs leading-relaxed text-muted">
                        <p>
                          {pixels.length > 0
                            ? `${pixels.length} ${
                                pixels.length === 1 ? "píxel configurado" : "píxeles configurados"
                              }`
                            : "Sin píxeles configurados"}
                        </p>
                        {pixels.length > 0 ? (
                          <p className="truncate font-mono text-xs text-subtle">
                            {pixels
                              .slice(0, 3)
                              .map((pixel) => `${pixel.label}: ${pixel.pixelId}`)
                              .join(" · ")}
                            {pixels.length > 3 ? ` · +${pixels.length - 3}` : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {isConnected && integration.connectedAt ? (
                      <p className="mt-3 font-mono text-xs leading-relaxed text-subtle">
                        Conectado el {formatDate(integration.connectedAt)}
                      </p>
                    ) : null}

                    <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-5">
                      {isAdcombo ? (
                        <>
                          {!integration.hasApiKey ? (
                            <Button
                              size="sm"
                              leftIcon={<Plug className="h-4 w-4" />}
                              onClick={() => openAdcomboConfig(integration)}
                            >
                              Configurar API key
                            </Button>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                leftIcon={<Settings2 className="h-4 w-4" />}
                                onClick={() => setOffersTarget(integration)}
                              >
                                Ofertas ({offers.length})
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Activity className="h-4 w-4" />}
                                isLoading={
                                  testAdcombo.isPending &&
                                  testAdcombo.variables === integration.id
                                }
                                onClick={() => testAdcombo.mutate(integration.id)}
                              >
                                Probar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<ShoppingBag className="h-4 w-4" />}
                                onClick={() => setOrdersTarget(integration)}
                              >
                                Pedidos
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Settings2 className="h-4 w-4" />}
                                onClick={() => openAdcomboConfig(integration)}
                              >
                                Cambiar API key
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<Unplug className="h-4 w-4" />}
                                onClick={() => setDisconnectTarget(integration)}
                              >
                                Desconectar
                              </Button>
                            </>
                          )}
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<Settings2 className="h-4 w-4" />}
                          onClick={() => setMetaPixelsTarget(integration)}
                        >
                          Píxeles ({pixels.length})
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(disconnectTarget)}
        title="Desconectar integración"
        description={
          disconnectTarget
            ? `Se desconectará «${disconnectTarget.name}». No se eliminarán los datos históricos.`
            : ""
        }
        confirmLabel="Desconectar"
        isLoading={disconnect.isPending}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={() => {
          if (disconnectTarget) disconnect.mutate(disconnectTarget.id);
        }}
      />

      <AdcomboConfigModal
        open={Boolean(adcomboTarget)}
        integration={adcomboTarget}
        isLoading={configureAdcombo.isPending}
        isTesting={testAdcombo.isPending}
        error={configError}
        testMessage={testMessage}
        testError={testError}
        onClose={() => {
          if (!configureAdcombo.isPending) {
            setAdcomboTarget(null);
            setConfigError(null);
            setTestMessage(null);
            setTestError(null);
          }
        }}
        onSubmit={(input) => {
          if (!adcomboTarget) return;
          configureAdcombo.mutate({ id: adcomboTarget.id, input });
        }}
        onTest={() => {
          if (adcomboTarget) testAdcombo.mutate(adcomboTarget.id);
        }}
      />

      <AdcomboOffersModal
        open={Boolean(offersTarget)}
        integration={offersTarget}
        onClose={() => setOffersTarget(null)}
        onNotice={setNotice}
      />

      <MetaPixelsModal
        open={Boolean(metaPixelsTarget)}
        integration={metaPixelsTarget}
        onClose={() => setMetaPixelsTarget(null)}
        onNotice={setNotice}
      />

      <AdcomboOrdersModal
        open={Boolean(ordersTarget)}
        integration={ordersTarget}
        onClose={() => setOrdersTarget(null)}
      />
    </div>
  );
}
