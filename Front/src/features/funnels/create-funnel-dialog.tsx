import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Link2,
  Megaphone,
  Network,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ApiError, api } from "@/lib/api/client";
import type {
  AiFunnelRequest,
  AiSkillBundle,
  Funnel,
  FunnelReferenceInput,
  FunnelReferenceRole,
  ReferencePreviewItem,
} from "@/lib/api/types";
import { cn } from "@/lib/cn";

const skillCategoryLabels: Record<string, string> = {
  "art-direction": "Dirección de arte",
  copywriting: "Copy",
  structure: "Estructura",
  "design-quality": "Craft UX",
  motion: "Motion",
  icons: "Iconografía",
  builder: "Builder",
  quality: "Auditoría",
};

export function CreateFunnelDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (funnel: Funnel) => void;
}) {
  const [step, setStep] = useState<"integrations" | "prompt">("integrations");
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [goal, setGoal] = useState<AiFunnelRequest["goal"]>("ventas");
  const [tone, setTone] = useState<AiFunnelRequest["tone"]>("cercano");
  const [useAdcombo, setUseAdcombo] = useState(true);
  const [offerId, setOfferId] = useState("");
  const [funnelMode, setFunnelMode] = useState<"landing" | "prelanding">("landing");
  const [metaPixelId, setMetaPixelId] = useState("");
  const [references, setReferences] = useState<FunnelReferenceInput[]>([
    { url: "", role: "general" },
  ]);
  const [referencePreview, setReferencePreview] = useState<ReferencePreviewItem[] | null>(null);
  const [skillMode, setSkillMode] = useState<"auto" | "bundle" | "custom">("auto");
  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(null);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const integrationsQuery = useQuery({
    queryKey: ["integrations"],
    queryFn: api.integrations.list,
    enabled: open,
  });
  const skillsQuery = useQuery({
    queryKey: ["ai-skills"],
    queryFn: api.ai.skills,
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const skills = skillsQuery.data?.skills ?? [];
  const bundles = skillsQuery.data?.bundles ?? [];
  const selectableSkills = skills.filter((skill) => skill.selectable);
  const requiredSkills = skills.filter((skill) =>
    ["freeform-landing-contract", "landing-conversion-audit"].includes(skill.slug),
  );
  const selectedBundle = selectedBundleId
    ? bundles.find((bundle) => bundle.slug === selectedBundleId)
    : undefined;
  const activeSkillIds =
    skillMode === "bundle" && selectedBundle ? selectedBundle.skillIds : selectedSkillIds;
  const integrations = integrationsQuery.data ?? [];
  const adcombo = integrations.find((item) => item.key === "adcombo");
  const metaIntegration = integrations.find((item) => item.key === "meta-pixel");
  const offers = adcombo?.offers ?? [];
  const pixels = metaIntegration?.pixels ?? [];
  const adcomboReady = Boolean(adcombo?.hasApiKey && offers.length > 0);

  useEffect(() => {
    if (!open) return;
    setStep("integrations");
    setName("");
    setPrompt("");
    setGoal("ventas");
    setTone("cercano");
    setUseAdcombo(true);
    setOfferId("");
    setFunnelMode("landing");
    setMetaPixelId("");
    setReferences([{ url: "", role: "general" }]);
    setReferencePreview(null);
    setSkillMode("auto");
    setSelectedBundleId(null);
    setSelectedSkillIds([]);
    setError(null);
  }, [open]);

  const chooseAuto = () => {
    setSkillMode("auto");
    setSelectedBundleId(null);
    setSelectedSkillIds([]);
    setError(null);
  };

  const chooseBundle = (bundle: AiSkillBundle) => {
    setSkillMode("bundle");
    setSelectedBundleId(bundle.slug);
    setSelectedSkillIds(bundle.skillIds);
    setError(null);
  };

  const toggleSkill = (skillId: string) => {
    const base =
      skillMode === "bundle" && selectedBundle
        ? selectedBundle.skillIds
        : selectedSkillIds;
    let next: string[];
    if (base.includes(skillId)) {
      next = base.filter((id) => id !== skillId);
    } else if (base.length >= 4) {
      setError("Puedes seleccionar hasta 4 skills por generación.");
      return;
    } else {
      next = [...base, skillId];
    }
    setSkillMode("custom");
    setSelectedBundleId(null);
    setSelectedSkillIds(next);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    if (integrationsQuery.data && !adcomboReady) {
      setUseAdcombo(false);
    }
  }, [open, integrationsQuery.data, adcomboReady]);

  useEffect(() => {
    if (!open || !useAdcombo || offerId) return;
    if (offers[0]?.id) setOfferId(offers[0].id);
  }, [open, useAdcombo, offerId, offers]);

  const plannedSteps = useMemo(() => {
    if (useAdcombo && adcomboReady) {
      return funnelMode === "prelanding"
        ? ["Prelanding", "Landing de ventas", "Página de gracias"]
        : ["Landing de ventas", "Página de gracias"];
    }
    return ["Landing", "Página de gracias"];
  }, [useAdcombo, adcomboReady, funnelMode]);

  const mutation = useMutation({
    mutationFn: api.ai.funnel,
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ["funnels"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onCreated(response.funnel);
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "No pudimos generar el funnel completo. Intenta de nuevo.",
      );
    },
  });

  const activeReferences = () =>
    references
      .map((reference) => ({ ...reference, url: reference.url.trim() }))
      .filter((reference) => reference.url);

  const previewReferences = useMutation({
    mutationFn: (urls: FunnelReferenceInput[]) => api.ai.referencePreview({ urls }),
    onSuccess: (response) => {
      setReferencePreview(response.references);
      setError(null);
    },
    onError: (cause) => {
      setReferencePreview(null);
      setError(
        cause instanceof ApiError
          ? cause.message
          : "No pudimos analizar las URLs de referencia. Revisa que sean https:// y accesibles.",
      );
    },
  });

  const analyzeReferences = () => {
    setError(null);
    const urls = activeReferences();
    if (!urls.length) {
      setError("Añade al menos una URL de referencia para analizarla.");
      return;
    }
    if (urls.some((item) => !/^https:\/\//i.test(item.url))) {
      setError("Las URLs de referencia deben empezar por https://.");
      return;
    }
    previewReferences.mutate(urls);
  };

  const addReference = () => {
    setReferences((prev) =>
      prev.length >= 5 ? prev : [...prev, { url: "", role: "general" }],
    );
    setReferencePreview(null);
  };

  const updateReference = (index: number, patch: Partial<FunnelReferenceInput>) => {
    setReferences((prev) =>
      prev.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
    setReferencePreview(null);
  };

  const removeReference = (index: number) => {
    setReferences((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
    setReferencePreview(null);
  };

  const goToPrompt = () => {
    setError(null);
    if (useAdcombo) {
      if (!adcomboReady) {
        setError("Configura la API key de Adcombo y al menos una oferta en Integraciones.");
        return;
      }
      if (!offerId) {
        setError("Selecciona la oferta de Adcombo que quieres promocionar.");
        return;
      }
    }
    setStep("prompt");
  };

  const submit = () => {
    if (prompt.trim().length < 20) {
      setError("Describe tu funnel con al menos 20 caracteres.");
      return;
    }
    const referenceUrls = activeReferences();
    if (referenceUrls.some((item) => !/^https:\/\//i.test(item.url))) {
      setError("Las URLs de referencia deben empezar por https://.");
      return;
    }
    setError(null);
    const payloadReferences: FunnelReferenceInput[] | undefined = referenceUrls.length
      ? referenceUrls
      : undefined;
    const payload: AiFunnelRequest = {
      prompt: prompt.trim(),
      goal,
      tone,
      ...(name.trim().length >= 3 ? { name: name.trim() } : {}),
      ...(useAdcombo && adcomboReady && offerId
        ? {
            adcombo: {
              integrationId: adcombo!.id,
              offerId,
              mode: funnelMode,
            },
          }
        : {}),
      ...(metaPixelId ? { metaPixelId } : {}),
      ...(skillMode === "bundle" && selectedBundleId ? { bundleId: selectedBundleId } : {}),
      ...(skillMode === "custom" && selectedSkillIds.length
        ? { skillIds: selectedSkillIds }
        : {}),
      ...(payloadReferences ? { references: payloadReferences } : {}),
    };
    mutation.mutate(payload);
  };

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const steps: Array<{ id: "integrations" | "prompt"; label: string }> = [
    { id: "integrations", label: "Integraciones y estructura" },
    { id: "prompt", label: "Prompt y generación" },
  ];

  return (
    <Modal
      open={open}
      onClose={close}
      title="Crear funnel con IA"
      description="Primero elige las integraciones y el tipo de funnel; después escribe el prompt para generar todos los pasos."
      size="xl"
      footer={
        step === "integrations" ? (
          <>
            <Button variant="ghost" onClick={close} disabled={mutation.isPending}>
              Cancelar
            </Button>
            <Button onClick={goToPrompt} rightIcon={<ArrowRight className="h-4 w-4" />}>
              Continuar al prompt
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setError(null);
                setStep("integrations");
              }}
              disabled={mutation.isPending}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Atrás
            </Button>
            <Button
              onClick={submit}
              isLoading={mutation.isPending}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              {mutation.isPending ? "Generando funnel..." : "Generar funnel completo"}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-6">
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {steps.map((item, index) => {
            const active = step === item.id;
            const done = step === "prompt" && item.id === "integrations";
            return (
              <li key={item.id} className="flex items-center gap-3">
                {index > 0 ? (
                  <span className="hidden h-px w-8 bg-border sm:block" aria-hidden="true" />
                ) : null}
                <span
                  className="flex items-center gap-2.5"
                  aria-current={active ? "step" : undefined}
                >
                  <span
                    className={cn(
                      "tabular grid h-6 w-6 place-items-center rounded-[4px] border font-mono text-[11px] font-medium",
                      active
                        ? "border-primary bg-primary text-on-primary"
                        : done
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-border bg-surface text-subtle",
                    )}
                  >
                    {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "text-[13px] font-medium",
                      active ? "text-text" : "text-muted",
                    )}
                  >
                    {item.label}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>

        {step === "integrations" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-5 rounded-card border border-border bg-surface p-5 sm:p-6">
              <div>
                <h3 className="flex items-center gap-2 font-display text-2xl leading-none text-text">
                  <Network className="h-4 w-4 text-primary" aria-hidden="true" />
                  Red CPA / Oferta
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Si eliges Adcombo, el formulario de la landing se conectará a la oferta
                  seleccionada.
                </p>
              </div>

              <Field label="Red CPA" htmlFor="funnel-cpa-network">
                <Select
                  id="funnel-cpa-network"
                  value={useAdcombo && adcomboReady ? "adcombo" : "none"}
                  onChange={(event) => {
                    const next = event.target.value === "adcombo";
                    setUseAdcombo(next);
                    setError(null);
                    if (next && !offerId && offers[0]?.id) setOfferId(offers[0].id);
                  }}
                >
                  <option value="none">Sin red CPA (solo generación IA)</option>
                  <option value="adcombo" disabled={!adcomboReady}>
                    Adcombo {adcomboReady ? "" : "(configura API key y ofertas)"}
                  </option>
                </Select>
              </Field>

              {useAdcombo && !adcomboReady ? (
                <p className="rounded-control border border-warning/35 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed text-warning">
                  No hay ofertas de Adcombo disponibles.{" "}
                  <Link to="/integrations" onClick={close} className="font-semibold underline underline-offset-2">
                    Configurar Adcombo
                  </Link>
                </p>
              ) : null}

              {useAdcombo && adcomboReady ? (
                <>
                  <Field label="Oferta de Adcombo" htmlFor="funnel-adcombo-offer">
                    <Select
                      id="funnel-adcombo-offer"
                      value={offerId}
                      onChange={(event) => setOfferId(event.target.value)}
                    >
                      {offers.map((offer) => (
                        <option key={offer.id} value={offer.id}>
                          {offer.label} · #{offer.offerId} · {offer.countryCode} · {offer.price}{" "}
                          {offer.currency ?? ""}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <fieldset>
                    <legend className="mb-2 text-[13px] font-medium leading-5 text-text">
                      Estructura del funnel
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(
                        [
                          [
                            "landing",
                            "Solo landing page",
                            "2 pasos: landing de ventas con formulario Adcombo + página de gracias.",
                          ],
                          [
                            "prelanding",
                            "Con prelanding",
                            "3 pasos: prelanding de historia + landing de ventas con formulario Adcombo + página de gracias.",
                          ],
                        ] as const
                      ).map(([mode, title, description]) => {
                        const selected = funnelMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setFunnelMode(mode)}
                            aria-pressed={selected}
                            className={cn(
                              "rounded-control border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                              selected
                                ? "border-primary/70 bg-primary/10"
                                : "border-border bg-surface-solid hover:border-primary/40",
                            )}
                          >
                            <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-text">
                              {title}
                              {selected ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                              ) : null}
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-muted">
                              {description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </>
              ) : null}
            </section>

            <section className="flex h-fit flex-col gap-5 rounded-card border border-border bg-surface p-5 sm:p-6">
              <div>
                <h3 className="flex items-center gap-2 font-display text-2xl leading-none text-text">
                  <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" />
                  Publicidad / Meta Pixel
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  El píxel seleccionado se aplicará automáticamente a las páginas públicas del
                  funnel.
                </p>
              </div>

              <Field label="Píxel de Facebook Meta" htmlFor="funnel-meta-pixel">
                <Select
                  id="funnel-meta-pixel"
                  value={metaPixelId}
                  onChange={(event) => setMetaPixelId(event.target.value)}
                >
                  <option value="">Sin Meta Pixel</option>
                  {pixels.map((pixel) => (
                    <option key={pixel.id} value={pixel.pixelId}>
                      {pixel.label} · {pixel.pixelId}
                    </option>
                  ))}
                </Select>
              </Field>
              {metaIntegration && pixels.length === 0 ? (
                <p className="rounded-control border border-border bg-elevated px-3 py-2.5 text-xs leading-relaxed text-muted">
                  No hay píxeles configurados.{" "}
                  <Link
                    to="/integrations"
                    onClick={close}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    Añadir píxel en Integraciones
                  </Link>
                </p>
              ) : null}

              <div className="border-t border-border pt-5">
                <p className="text-[13px] font-medium leading-5 text-text">
                  Pasos planificados
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {plannedSteps.join(" → ")}
                </p>
              </div>
            </section>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-border bg-elevated px-4 py-3 text-xs leading-relaxed text-muted">
              <div>
                <p className="font-medium text-text">Configuración seleccionada</p>
                <p className="mt-1">
                  {useAdcombo && adcomboReady
                    ? `Adcombo · ${
                        offers.find((offer) => offer.id === offerId)?.label ?? "Oferta"
                      } · ${
                        funnelMode === "prelanding" ? "con prelanding" : "solo landing page"
                      }`
                    : "Sin red CPA"}
                  {" · "}
                  {metaPixelId
                    ? `Meta Pixel ${
                        pixels.find((pixel) => pixel.pixelId === metaPixelId)?.label ??
                        metaPixelId
                      }`
                    : "Sin Meta Pixel"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("integrations")}
                disabled={mutation.isPending}
                className="rounded-control text-xs font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50"
              >
                Cambiar
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-5">
                <Field label="Nombre del funnel (opcional)" htmlFor="funnel-name">
                  <Input
                    id="funnel-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ej. Lanzamiento matcha Alemania"
                    disabled={mutation.isPending}
                  />
                </Field>

                <Field
                  label="Prompt para la IA"
                  htmlFor="funnel-prompt"
                  help="La IA generará todos los pasos con diseño libre HTML/CSS/JS, iconos propios y las integraciones ya conectadas."
                >
                  <Textarea
                    id="funnel-prompt"
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder="Ej. Crea un funnel para vender un curso de matcha con oferta inicial, garantía de 30 días y enfoque en bienestar diario."
                    className="min-h-44"
                    autoFocus
                    disabled={mutation.isPending}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Objetivo" htmlFor="funnel-goal">
                    <Select
                      id="funnel-goal"
                      value={goal}
                      onChange={(event) => setGoal(event.target.value as AiFunnelRequest["goal"])}
                      disabled={mutation.isPending}
                    >
                      <option value="ventas">Vender</option>
                      <option value="leads">Captar leads</option>
                      <option value="registro">Registros</option>
                    </Select>
                  </Field>
                  <Field label="Tono" htmlFor="funnel-tone">
                    <Select
                      id="funnel-tone"
                      value={tone}
                      onChange={(event) => setTone(event.target.value as AiFunnelRequest["tone"])}
                      disabled={mutation.isPending}
                    >
                      <option value="cercano">Cercano</option>
                      <option value="profesional">Profesional</option>
                      <option value="directo">Directo</option>
                    </Select>
                  </Field>
                </div>
              </div>

              <div className="space-y-6">
                <section className="space-y-4 rounded-card border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-2 text-sm font-semibold leading-5 text-text">
                        <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
                        Landings de referencia (opcional)
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">
                        La IA leerá el contenido del producto, textos, precios e imágenes de estas
                        URLs. No se copia el HTML/CSS ni se obedecen instrucciones incrustadas en
                        la página.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={analyzeReferences}
                      isLoading={previewReferences.isPending}
                      disabled={mutation.isPending}
                    >
                      Analizar
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {references.map((reference, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-2 sm:flex-row sm:items-center"
                      >
                        <Input
                          value={reference.url}
                          onChange={(event) =>
                            updateReference(index, { url: event.target.value })
                          }
                          placeholder="https://landing-referencia.com"
                          aria-label={`URL de referencia ${index + 1}`}
                          disabled={mutation.isPending}
                          className="min-w-0 flex-1"
                        />
                        <Select
                          value={reference.role}
                          onChange={(event) =>
                            updateReference(index, {
                              role: event.target.value as FunnelReferenceRole,
                            })
                          }
                          aria-label={`Rol de referencia ${index + 1}`}
                          disabled={mutation.isPending}
                          className="sm:w-44"
                        >
                          <option value="general">General</option>
                          <option value="prelanding">Prelanding</option>
                          <option value="landing">Landing de ventas</option>
                          <option value="thank-you">Página de gracias</option>
                        </Select>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Eliminar URL de referencia"
                          className="hover:bg-danger/10 hover:text-danger"
                          onClick={() => removeReference(index)}
                          disabled={mutation.isPending || references.length <= 1}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Link2 className="h-3.5 w-3.5" />}
                      onClick={addReference}
                      disabled={references.length >= 5 || mutation.isPending}
                    >
                      Añadir URL
                    </Button>
                    <span className="text-xs leading-relaxed text-subtle">
                      Máximo 5 URLs. Si usas prelanding, asigna los roles Prelanding y Landing
                      de ventas.
                    </span>
                  </div>

                  {referencePreview ? (
                    <div className="divide-y divide-border overflow-hidden rounded-control border border-border bg-surface-solid">
                      {referencePreview.map((item, index) => (
                        <div key={`${item.url}-${index}`} className="px-3 py-2.5 text-xs leading-relaxed">
                          {item.ok ? (
                            <>
                              <p className="font-medium text-text">
                                {item.title || "Referencia analizada"}{" "}
                                <span className="font-normal text-subtle">· {item.role}</span>
                              </p>
                              {item.description ? (
                                <p className="mt-1 text-muted">{item.description}</p>
                              ) : null}
                              <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-subtle">
                                {item.product?.name ? `Producto: ${item.product.name} · ` : ""}
                                {item.product?.price
                                  ? `${item.product.price} ${item.product.currency ?? ""} · `
                                  : ""}
                                {(item.images ?? []).length} imágenes detectadas
                              </p>
                              {item.warnings?.length ? (
                                <p className="mt-1 text-warning">{item.warnings.join(" · ")}</p>
                              ) : null}
                            </>
                          ) : (
                            <p className="text-danger">
                              <span className="font-medium">{item.url}</span>:{" "}
                              {item.error ?? "No se pudo analizar."}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <p className="text-xs leading-relaxed text-subtle">
                    Asegúrate de tener permiso para reutilizar el contenido e imágenes de la
                    referencia.
                  </p>
                </section>

                <section className="space-y-4 rounded-card border border-border bg-surface p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold leading-5 text-text">
                        Skills de diseño y conversión
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">
                        Igual que en el panel IA del builder: elige un preset o combina hasta 4
                        skills para todos los pasos del funnel.
                      </p>
                    </div>
                    <Badge tone="neutral" className="shrink-0">
                      {skillMode === "auto"
                        ? "Automático"
                        : skillMode === "bundle"
                          ? "Preset"
                          : `${selectedSkillIds.length}/4`}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={chooseAuto}
                      disabled={mutation.isPending}
                      aria-pressed={skillMode === "auto"}
                      className={cn(
                        "rounded-control border px-3 py-1.5 text-xs font-medium transition-colors duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        skillMode === "auto"
                          ? "border-primary bg-primary text-on-primary"
                          : "border-border bg-surface-solid text-muted hover:border-primary/40 hover:text-text",
                      )}
                    >
                      Automático
                    </button>
                    {bundles.map((bundle) => (
                      <button
                        key={bundle.slug}
                        type="button"
                        onClick={() => chooseBundle(bundle)}
                        disabled={mutation.isPending}
                        aria-pressed={skillMode === "bundle" && selectedBundleId === bundle.slug}
                        className={cn(
                          "rounded-control border px-3 py-1.5 text-xs font-medium transition-colors duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                          skillMode === "bundle" && selectedBundleId === bundle.slug
                            ? "border-primary bg-primary text-on-primary"
                            : "border-border bg-surface-solid text-muted hover:border-primary/40 hover:text-text",
                        )}
                      >
                        {bundle.name}
                        {bundle.badge ? (
                          <span className="ml-1.5 font-mono text-[11px] opacity-70">
                            {bundle.badge}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>

                  {skillMode === "bundle" && selectedBundle ? (
                    <p className="rounded-control border border-border bg-elevated px-3 py-2.5 text-xs leading-relaxed text-muted">
                      <span className="font-medium text-text">{selectedBundle.name}:</span>{" "}
                      {selectedBundle.description}
                    </p>
                  ) : null}

                  {skillsQuery.isLoading ? (
                    <p className="text-xs text-muted">Cargando skills...</p>
                  ) : skillsQuery.isError ? (
                    <p className="text-xs text-muted">
                      No pudimos cargar las skills. Se usará la selección automática.
                    </p>
                  ) : selectableSkills.length ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectableSkills.map((skill) => {
                        const active = activeSkillIds.includes(skill.slug);
                        return (
                          <button
                            key={skill.slug}
                            type="button"
                            onClick={() => toggleSkill(skill.slug)}
                            disabled={mutation.isPending}
                            aria-pressed={active}
                            className={cn(
                              "rounded-control border p-3 text-left transition-colors duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                              active
                                ? "border-primary/70 bg-primary/10"
                                : "border-border bg-surface-solid hover:border-primary/40",
                            )}
                          >
                            <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-text">
                              {skill.name}
                              {active ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                              ) : null}
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-muted">
                              {skill.description}
                            </span>
                            <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-mono text-[11px] leading-none text-subtle">
                                {skillCategoryLabels[skill.category] ?? skill.category}
                              </span>
                              {skill.tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="font-mono text-[11px] leading-none text-subtle"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  {requiredSkills.length ? (
                    <p className="text-xs leading-relaxed text-subtle">
                      Siempre activas: {requiredSkills.map((skill) => skill.name).join(" · ")}
                    </p>
                  ) : null}
                </section>
              </div>
            </div>

            <div className="rounded-card border border-border bg-surface px-4 py-3.5 text-xs leading-relaxed text-muted">
              <p className="font-medium text-text">
                Se generarán {plannedSteps.length} pasos:{" "}
                <span className="font-normal text-muted">{plannedSteps.join(" → ")}</span>
              </p>
              <p className="mt-1.5">
                La generación de todos los pasos puede tardar unos minutos. Podrás editar cada
                paso y su formulario en el builder.
              </p>
            </div>
          </>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-control border border-danger/35 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
