import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CloudOff,
  Eye,
  Loader2,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api/client";
import type { AiLandingResponse, Funnel, FunnelStep, StepType } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { AiPanel } from "./ai-panel";
import { FreeformCanvas } from "./freeform-canvas";
import { FreeformPreviewModal } from "./freeform-preview";

const stepLabels: Record<StepType, string> = {
  landing: "Landing",
  "opt-in": "Opt-in",
  sales: "Sales",
  "thank-you": "Thank you",
  checkout: "Checkout",
};

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

const defaultStepSlug = (funnelSlug: string, index: number) =>
  index === 0 ? funnelSlug : `${funnelSlug.slice(0, 80 - `-paso-${index + 1}`.length)}-paso-${index + 1}`;

export function BuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["funnel", id],
    queryFn: () => api.funnels.get(id ?? ""),
    enabled: Boolean(id),
  });
  const { data: domains = [] } = useQuery({
    queryKey: ["domains"],
    queryFn: api.domains.list,
  });

  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [aiOpen, setAiOpen] = useState(false);
  const [pendingLanding, setPendingLanding] = useState<AiLandingResponse | null>(null);
  const [publishState, setPublishState] = useState<"idle" | "publishing" | "error">("idle");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteStepOpen, setDeleteStepOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const skipSave = useRef(true);

  useEffect(() => {
    if (!data) return;
    setFunnel(data);
    setSelectedStepId((current) =>
      current && data.steps.some((step) => step.id === current)
        ? current
        : data.steps[0]?.id ?? null,
    );
    skipSave.current = true;
  }, [data]);

  const updatePayload = (current: Funnel): Partial<Funnel> => {
    const { status: _status, ...rest } = current;
    void _status;
    return {
      ...rest,
      domainId: current.domainId ?? null,
      steps: current.steps.map((step) => ({
        ...step,
        slug: step.slug?.trim() || undefined,
        freeform: undefined,
      })),
    };
  };

  useEffect(() => {
    if (!funnel) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setSaveState("saving");
    const timeout = setTimeout(async () => {
      try {
        await api.funnels.update(funnel.id, updatePayload(funnel));
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 700);
    return () => clearTimeout(timeout);
  }, [funnel]);

  const activeDomains = useMemo(
    () => domains.filter((domain) => domain.status === "active"),
    [domains],
  );
  const platformDomains = useMemo(
    () => activeDomains.filter((domain) => domain.domainType === "platform"),
    [activeDomains],
  );
  const customDomains = useMemo(
    () => activeDomains.filter((domain) => domain.domainType !== "platform"),
    [activeDomains],
  );

  useEffect(() => {
    if (funnel && selectedStepId && !funnel.steps.some((step) => step.id === selectedStepId)) {
      setSelectedStepId(funnel.steps[0]?.id ?? null);
    }
  }, [funnel, selectedStepId]);

  useEffect(() => {
    setPreviewOpen(false);
  }, [selectedStepId]);

  const selectedStep = useMemo(
    () => funnel?.steps.find((step) => step.id === selectedStepId) ?? null,
    [funnel, selectedStepId],
  );

  const commit = (next: Funnel) => {
    setFunnel(next);
  };

  const applyLanding = () => {
    if (!funnel || !selectedStep || !pendingLanding?.artifact) return;
    const artifact = pendingLanding.artifact;
    const steps = funnel.steps.map((step) =>
      step.id === selectedStep.id
        ? {
            ...step,
            name: pendingLanding.name || step.name,
            themeId: pendingLanding.themeId,
            blocks: [],
            renderMode: "freeform" as const,
            artifactId: artifact.id,
            artifactPatches: [],
            freeform: { ...artifact, patches: [] },
          }
        : step,
    );
    commit({ ...funnel, steps });
    setPendingLanding(null);
    setAiOpen(false);
  };

  const addStep = () => {
    if (!funnel) return;
    const step: FunnelStep = {
      id: newId("s"),
      funnelId: funnel.id,
      type: "landing",
      name: `Paso ${funnel.steps.length + 1}`,
      slug: defaultStepSlug(funnel.slug, funnel.steps.length),
      order: funnel.steps.length,
      themeId: "aurora",
      blocks: [],
      renderMode: "blocks",
      artifactPatches: [],
      isRoot: false,
    };
    const steps = [...funnel.steps, step];
    commit({ ...funnel, steps, stepIds: steps.map((item) => item.id) });
    setSelectedStepId(step.id);
  };

  const setStepRoot = (stepId: string, isRoot: boolean) => {
    if (!funnel) return;
    const targetIndex = funnel.steps.findIndex((step) => step.id === stepId);
    if (targetIndex < 0) return;
    const steps = funnel.steps.map((step, index) => {
      if (step.id === stepId) {
        if (!isRoot) {
          const fallback = defaultStepSlug(funnel.slug, index);
          const used = new Set(
            funnel.steps
              .filter((other) => other.id !== stepId)
              .map((other) => other.slug)
              .filter(Boolean),
          );
          let slug = step.slug?.trim() || fallback;
          let attempt = 2;
          while (used.has(slug)) {
            slug = `${fallback.slice(0, 76)}-${attempt}`;
            attempt += 1;
          }
          return { ...step, isRoot: false, slug };
        }
        return { ...step, isRoot: true };
      }
      if (isRoot && step.isRoot) {
        const fallback = defaultStepSlug(funnel.slug, index);
        const used = new Set(
          funnel.steps
            .filter((other) => other.id !== step.id && other.id !== stepId)
            .map((other) => other.slug)
            .filter(Boolean),
        );
        let slug = fallback;
        let attempt = 2;
        while (used.has(slug)) {
          slug = `${fallback.slice(0, 76)}-${attempt}`;
          attempt += 1;
        }
        return { ...step, isRoot: false, slug };
      }
      return step;
    });
    setFunnel({ ...funnel, steps });
  };

  const deleteSelectedStep = () => {
    if (!funnel || !selectedStep || funnel.steps.length <= 1) return;
    const steps = funnel.steps
      .filter((step) => step.id !== selectedStep.id)
      .map((step, index) => ({ ...step, order: index }));
    commit({ ...funnel, steps, stepIds: steps.map((step) => step.id) });
    setSelectedStepId(steps[0]?.id ?? null);
    setDeleteStepOpen(false);
  };

  const publish = async () => {
    if (!funnel) return;
    setPublishState("publishing");
    setPublishError(null);
    try {
      await api.funnels.update(funnel.id, updatePayload(funnel));
      setSaveState("saved");
      const updated = await api.funnels.publish(funnel.id);
      skipSave.current = true;
      setFunnel(updated);
      setPublishState("idle");
      setPublishedUrl(
        updated.publicUrl ?? `https://${updated.slug}.levertools-sand.website`,
      );
    } catch (cause) {
      setPublishState("error");
      setPublishError(
        cause instanceof ApiError
          ? cause.message
          : "No pudimos publicar el funnel. Revisa que tenga una landing generada y guardada.",
      );
    }
  };

  const copyPublishedUrl = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (isLoading) {
    return (
      <div className="darkroom min-h-dvh bg-bg p-5 lg:p-10">
        <div className="mx-auto max-w-[1320px]">
          <PageSkeleton />
        </div>
      </div>
    );
  }

  if (isError || !funnel) {
    return (
      <div className="darkroom grid min-h-dvh place-items-center bg-bg px-5 py-10">
        <div className="w-full max-w-xl">
          <EmptyState
            title="No pudimos cargar el funnel"
            description="Puede que no exista o que haya un problema de conexión."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => void refetch()}>Reintentar</Button>
                <Button variant="secondary" onClick={() => navigate("/funnels")}>
                  Volver a Funnels
                </Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="darkroom relative flex min-h-dvh flex-col bg-bg text-text lg:h-dvh lg:overflow-hidden">
      <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg px-4 py-2.5 lg:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/funnels"
            aria-label="Volver a Funnels"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-border bg-surface text-muted transition-colors duration-150 hover:border-text hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="hidden h-9 w-9 shrink-0 place-items-center rounded-[4px] bg-primary font-display text-[22px] leading-none text-on-primary sm:grid">
            L
          </div>
          <div className="flex min-w-0 items-center gap-2.5">
            <Input
              value={funnel.name}
              aria-label="Nombre del funnel"
              onChange={(event) =>
                setFunnel((prev) => (prev ? { ...prev, name: event.target.value } : prev))
              }
              className="h-9 w-40 text-sm font-medium sm:w-72"
            />
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-[4px] border px-2 py-1 font-mono text-[11px] leading-none sm:inline-flex",
                saveState === "error"
                  ? "border-danger/40 bg-danger/10 text-danger"
                  : "border-border bg-surface text-muted",
              )}
            >
              {saveState === "saving" ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Guardando
                </>
              ) : saveState === "error" ? (
                <>
                  <CloudOff className="h-3 w-3" aria-hidden="true" /> Error al guardar
                </>
              ) : (
                <>
                  <Check className="h-3 w-3 text-success" aria-hidden="true" /> Guardado
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Select
              aria-label="Dominio de publicación"
              title="El dominio seleccionado se aplica al publicar. En un dominio compartido el funnel se sirve en /{slug}/."
              value={funnel.domainId ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setFunnel((prev) =>
                  prev ? { ...prev, domainId: value || undefined } : prev,
                );
              }}
              className="h-9 w-44 text-xs sm:w-64"
            >
              <option value="">
                Automático ({funnel.slug}.levertools-sand.website)
              </option>
              {platformDomains.length ? (
                <optgroup label="Subdominios Levertools">
                  {platformDomains.map((domain) => (
                    <option key={domain.id} value={domain.id}>
                      {domain.hostname}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {customDomains.length ? (
                <optgroup label="Dominios personalizados">
                  {customDomains.map((domain) => (
                    <option key={domain.id} value={domain.id}>
                      {domain.hostname}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {funnel.domainId &&
              !activeDomains.some((domain) => domain.id === funnel.domainId) ? (
                <option value={funnel.domainId}>Dominio no activo</option>
              ) : null}
            </Select>
            <Link
              to="/domains"
              className="hidden text-[11px] font-medium text-muted transition-colors hover:text-primary sm:inline"
            >
              Dominios
            </Link>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Eye className="h-4 w-4" />}
            onClick={() => setPreviewOpen(true)}
            disabled={
              !selectedStep ||
              selectedStep.renderMode !== "freeform" ||
              !selectedStep.freeform
            }
          >
            Vista previa
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={() => setAiOpen(true)}
            disabled={!selectedStep}
          >
            Generar con IA
          </Button>
          <Button
            size="sm"
            leftIcon={<Rocket className="h-4 w-4" />}
            onClick={() => void publish()}
            isLoading={publishState === "publishing"}
            disabled={!selectedStep}
          >
            Publicar
          </Button>
        </div>
      </header>

      {publishState === "error" ? (
        <p
          role="alert"
          className="relative z-20 border-b border-danger/30 bg-danger/10 px-5 py-2 text-xs leading-relaxed text-danger"
        >
          {publishError ??
            "No pudimos publicar el funnel. Revisa que tenga una landing generada y guardada."}
        </p>
      ) : null}

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <div className="border-b border-border bg-elevated/50 px-4 py-2 lg:px-5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {funnel.steps.map((step, index) => {
              const active = step.id === selectedStepId;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setSelectedStepId(step.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-control border px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    active
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-muted hover:border-primary/40 hover:text-text",
                  )}
                >
                  <span
                    className={cn(
                      "tabular grid h-5 w-5 place-items-center rounded-[4px] font-mono text-[11px] leading-none",
                      active ? "bg-on-primary/10 text-on-primary" : "bg-elevated text-subtle",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span>{step.name}</span>
                  {step.isRoot ? (
                    <span className="rounded-[3px] bg-on-primary/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.05em]">
                      Raíz
                    </span>
                  ) : null}
                  <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
                    {stepLabels[step.type]}
                  </span>
                </button>
              );
            })}
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addStep}
              className="shrink-0 border border-dashed border-border text-muted hover:border-primary/50 hover:text-primary"
            >
              Añadir paso
            </Button>
            {selectedStep && funnel.steps.length > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Eliminar paso"
                title="Eliminar paso"
                onClick={() => setDeleteStepOpen(true)}
                className="shrink-0 hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
        {selectedStep ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface/40 px-4 py-2 lg:px-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-subtle">
              Ruta del paso
            </span>
            {selectedStep.isRoot ? (
              <span className="rounded-control border border-border bg-elevated px-2 py-1 font-mono text-xs text-primary">
                / (raíz del dominio)
              </span>
            ) : (
              <>
                <span className="font-mono text-xs text-muted">/</span>
                <Input
                  value={selectedStep.slug ?? ""}
                  aria-label={`Slug de la ruta del paso ${selectedStep.name}`}
                  placeholder="paso-1"
                  onChange={(event) => {
                    const nextSlug = event.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, "-");
                    setFunnel((prev) =>
                      prev
                        ? {
                            ...prev,
                            steps: prev.steps.map((step) =>
                              step.id === selectedStep.id ? { ...step, slug: nextSlug } : step,
                            ),
                          }
                        : prev,
                    );
                  }}
                  className="h-7 w-48 font-mono text-xs"
                />
                <span className="font-mono text-xs text-muted">/</span>
              </>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted">
              <input
                type="checkbox"
                checked={Boolean(selectedStep.isRoot)}
                onChange={(event) => setStepRoot(selectedStep.id, event.target.checked)}
                className="h-3.5 w-3.5 accent-[#f6d662]"
              />
              Página principal (sin slug)
            </label>
            <span className="hidden text-[11px] text-subtle lg:inline">
              {selectedStep.isRoot
                ? "Se sirve en / del dominio o subdominio. Al marcar otro paso como principal, este recibirá un slug automático."
                : "URL amigable de este paso (ej. /paso1/). Se aplica al publicar."}
            </span>
          </div>
        ) : null}

        <main className="min-h-0 flex-1 overflow-y-auto p-3 lg:p-4 xl:overflow-hidden">
          {selectedStep ? (
            selectedStep.renderMode === "freeform" && selectedStep.freeform ? (
              <FreeformCanvas
                key={selectedStep.id}
                artifact={selectedStep.freeform}
                patches={selectedStep.artifactPatches ?? selectedStep.freeform.patches ?? []}
                onChange={(patches) => {
                  if (!funnel) return;
                  const steps = funnel.steps.map((step) =>
                    step.id === selectedStep.id
                      ? { ...step, artifactPatches: patches }
                      : step,
                  );
                  commit({ ...funnel, steps });
                }}
                onArtifactChange={(nextArtifact) => {
                  if (!funnel) return;
                  const steps = funnel.steps.map((step) =>
                    step.id === selectedStep.id
                      ? {
                          ...step,
                          artifactId: nextArtifact.id,
                          artifactPatches: [],
                          freeform: nextArtifact,
                        }
                      : step,
                  );
                  commit({ ...funnel, steps });
                }}
                onPreview={() => setPreviewOpen(true)}
              />
            ) : (
              <div className="mx-auto max-w-xl py-16">
                <EmptyState
                  title="Sin landing IA en este paso"
                  description={
                    selectedStep.blocks.length > 0
                      ? "Este paso usa el editor antiguo de bloques. Genera una landing completa con IA para reemplazarlo y editarlo visualmente."
                      : "Genera una landing completa con IA. El sistema detectará los bloques y podrás editarlos visualmente."
                  }
                  action={
                    <Button
                      leftIcon={<Sparkles className="h-4 w-4" />}
                      onClick={() => setAiOpen(true)}
                    >
                      Generar con IA
                    </Button>
                  }
                />
              </div>
            )
          ) : (
            <div className="mx-auto max-w-xl py-16">
              <EmptyState
                title="Este funnel aún no tiene pasos"
                description="Agrega un paso y genera su landing con IA."
                action={
                  <Button leftIcon={<Plus className="h-4 w-4" />} onClick={addStep}>
                    Agregar paso
                  </Button>
                }
              />
            </div>
          )}
        </main>
      </div>

      {aiOpen ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Cerrar asistente"
            className="absolute inset-0 bg-overlay"
            onClick={() => setAiOpen(false)}
          />
          <div className="relative w-full max-w-2xl">
            <AiPanel onClose={() => setAiOpen(false)} onApply={setPendingLanding} />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingLanding)}
        title="Aplicar landing IA"
        description="Se reemplazará la landing del paso actual. Podrás regenerarla o editarla visualmente después."
        confirmLabel="Aplicar"
        theme="darkroom"
        onClose={() => setPendingLanding(null)}
        onConfirm={applyLanding}
      />

      <ConfirmDialog
        open={deleteStepOpen}
        title="Eliminar paso"
        description="Se eliminará el paso y su landing. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        theme="darkroom"
        onClose={() => setDeleteStepOpen(false)}
        onConfirm={deleteSelectedStep}
      />

      <FreeformPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        artifact={
          selectedStep?.renderMode === "freeform" ? selectedStep.freeform ?? null : null
        }
        patches={
          selectedStep?.artifactPatches ?? selectedStep?.freeform?.patches ?? []
        }
        title={funnel.name}
      />

      <Modal
        open={Boolean(publishedUrl)}
        onClose={() => {
          setPublishedUrl(null);
          setCopied(false);
        }}
        title="Funnel publicado"
        description="Tu funnel ya está disponible en una URL pública."
        theme="darkroom"
        footer={
          <>
            <Button variant="secondary" onClick={() => void copyPublishedUrl()}>
              {copied ? "Copiado" : "Copiar URL"}
            </Button>
            <Button
              onClick={() => {
                setPublishedUrl(null);
                setCopied(false);
              }}
            >
              Cerrar
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">URL pública:</p>
        <code className="mt-3 block break-all rounded-control border border-border bg-bg px-3 py-2.5 font-mono text-xs leading-relaxed text-primary">
          {publishedUrl}
        </code>
        {publishedUrl ? (
          <a
            href={publishedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex text-xs font-medium text-primary hover:underline"
          >
            Abrir landing
          </a>
        ) : null}
      </Modal>
    </div>
  );
}
