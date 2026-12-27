import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Layers, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api/client";
import type {
  AiLandingRequest,
  AiLandingResponse,
  AiSkillBundle,
  ThemeId,
} from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { themeList, themes } from "@/render/themes";
import { blockLabels } from "./block-meta";

const goals: Array<[AiLandingRequest["goal"], string]> = [
  ["leads", "Captar leads"],
  ["ventas", "Vender"],
  ["registro", "Registros"],
];

const tones: Array<[AiLandingRequest["tone"], string]> = [
  ["profesional", "Profesional"],
  ["cercano", "Cercano"],
  ["directo", "Directo"],
];

type SkillMode = "auto" | "bundle" | "custom";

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

export function AiPanel({
  onClose,
  onApply,
}: {
  onClose: () => void;
  onApply: (landing: AiLandingResponse) => void;
}) {
  const [prompt, setPrompt] = useState(
    "Quiero captar leads para mi curso de matcha y vender el pack inicial.",
  );
  const [goal, setGoal] = useState<AiLandingRequest["goal"]>("leads");
  const [tone, setTone] = useState<AiLandingRequest["tone"]>("cercano");
  const [themeId, setThemeId] = useState<ThemeId | "auto">("auto");
  const [error, setError] = useState<string | null>(null);
  const [skillMode, setSkillMode] = useState<SkillMode>("auto");
  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(null);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);

  const catalogQuery = useQuery({
    queryKey: ["ai-skills"],
    queryFn: api.ai.skills,
    staleTime: 5 * 60_000,
  });
  const skills = catalogQuery.data?.skills ?? [];
  const bundles = catalogQuery.data?.bundles ?? [];
  const selectableSkills = skills.filter((skill) => skill.selectable);
  const requiredSkills = skills.filter((skill) =>
    ["freeform-landing-contract", "landing-conversion-audit"].includes(skill.slug),
  );

  const selectedBundle = selectedBundleId
    ? bundles.find((bundle) => bundle.slug === selectedBundleId)
    : undefined;
  const activeSkillIds =
    skillMode === "bundle" && selectedBundle ? selectedBundle.skillIds : selectedSkillIds;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: api.ai.landingFreeform,
    onError: (cause) =>
      setError(
        cause instanceof ApiError
          ? cause.message
          : "No pudimos generar la landing. Intenta de nuevo.",
      ),
    onMutate: () => setError(null),
  });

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

  const generate = () => {
    if (prompt.trim().length < 20) {
      setError("Describe tu idea con al menos 20 caracteres.");
      return;
    }
    const payload: AiLandingRequest = {
      prompt: prompt.trim(),
      goal,
      tone,
      ...(themeId === "auto" ? {} : { themeId }),
      ...(skillMode === "bundle" && selectedBundleId ? { bundleId: selectedBundleId } : {}),
      ...(skillMode === "custom" && selectedSkillIds.length
        ? { skillIds: selectedSkillIds }
        : {}),
    };
    mutation.mutate(payload);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Asistente IA"
      className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-card border border-border bg-surface-solid"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2.5 font-display text-2xl leading-none text-text">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            Asistente IA
          </h2>
          <p className="mt-2 max-w-[60ch] text-xs leading-relaxed text-muted">
            La landing se genera completa con IA. Elige un preset como Craft premium o combina skills y revisa la propuesta antes de aplicarla.
          </p>
        </div>
        <Button variant="ghost" size="sm" aria-label="Cerrar asistente" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <Field label="Tu idea" htmlFor="ai-prompt">
          <Textarea
            id="ai-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Ej. Quiero captar leads para mi curso de matcha..."
            className="min-h-28"
            autoFocus
          />
        </Field>


        <div className="grid grid-cols-2 gap-3">
          <Field label="Objetivo" htmlFor="ai-goal">
            <Select
              id="ai-goal"
              value={goal}
              onChange={(event) => setGoal(event.target.value as AiLandingRequest["goal"])}
            >
              {goals.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tono" htmlFor="ai-tone">
            <Select
              id="ai-tone"
              value={tone}
              onChange={(event) => setTone(event.target.value as AiLandingRequest["tone"])}
            >
              {tones.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Tema visual" htmlFor="ai-theme">
          <Select
            id="ai-theme"
            value={themeId}
            onChange={(event) => setThemeId(event.target.value as ThemeId | "auto")}
          >
            <option value="auto">Automático (lo elige la IA)</option>
            {themeList.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="space-y-4 rounded-card border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold leading-5 text-text">
                <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                Skills de diseño y conversión
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Combina hasta 4 skills. Taste + Impeccable + Emil + Iconografía propia están juntas en el preset Craft premium para landings de alto impacto.
              </p>
            </div>
            <span className="shrink-0 rounded-[4px] border border-border bg-elevated px-2 py-0.5 font-mono text-[11px] leading-4 text-subtle">
              {skillMode === "auto"
                ? "Automático"
                : skillMode === "bundle"
                  ? "Preset"
                  : `${selectedSkillIds.length}/4`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={chooseAuto}
              aria-pressed={skillMode === "auto"}
              className={cn(
                "rounded-control border px-3 py-1.5 text-xs font-medium transition-colors duration-150",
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
                aria-pressed={skillMode === "bundle" && selectedBundleId === bundle.slug}
                className={cn(
                  "rounded-control border px-3 py-1.5 text-xs font-medium transition-colors duration-150",
                  skillMode === "bundle" && selectedBundleId === bundle.slug
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface-solid text-muted hover:border-primary/40 hover:text-text",
                )}
              >
                {bundle.name}
                {bundle.badge ? (
                  <span className="ml-1.5 font-mono text-[11px] opacity-70">{bundle.badge}</span>
                ) : null}
              </button>
            ))}
          </div>

          {skillMode === "bundle" && selectedBundle ? (
            <p className="rounded-control border border-border bg-elevated px-3 py-2 text-xs leading-relaxed text-muted">
              <span className="font-medium text-text">{selectedBundle.name}:</span>{" "}
              {selectedBundle.description}
            </p>
          ) : null}

          {catalogQuery.isLoading ? (
            <p className="text-xs text-muted">Cargando skills...</p>
          ) : selectableSkills.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {selectableSkills.map((skill) => {
                const active = activeSkillIds.includes(skill.slug);
                return (
                  <button
                    key={skill.slug}
                    type="button"
                    onClick={() => toggleSkill(skill.slug)}
                    aria-pressed={active}
                    className={cn(
                      "relative rounded-control border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      active
                        ? "border-primary/70 bg-primary/10"
                        : "border-border bg-surface-solid hover:border-primary/40",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-text">
                      {skill.name}
                      {active ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted">
                      {skill.description}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-mono text-[11px] leading-none text-subtle">
                        {skillCategoryLabels[skill.category] ?? skill.category}
                      </span>
                      {skill.tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="font-mono text-[11px] leading-none text-subtle">
                          #{tag}
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : catalogQuery.isError ? (
            <p className="text-xs text-muted">
              No pudimos cargar las skills. Se usará la selección automática.
            </p>
          ) : null}

          {requiredSkills.length ? (
            <p className="text-xs leading-relaxed text-subtle">
              Siempre activas: {requiredSkills.map((skill) => skill.name).join(" · ")}
            </p>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <Button
          className="w-full"
          onClick={generate}
          isLoading={mutation.isPending}
          leftIcon={<Sparkles className="h-4 w-4" />}
        >
          Generar landing
        </Button>

        {mutation.data ? (
          <div className="space-y-3 rounded-card border border-primary/20 bg-primary/5 p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-primary">
                Propuesta
              </p>
              <p className="mt-1 text-sm font-semibold text-text">
                {mutation.data.name}
              </p>
              <p className="text-xs text-muted">
                Tema: {themes[mutation.data.themeId]?.label ?? mutation.data.themeId}
              </p>
              {mutation.data.provider ? (
                <p className="text-xs text-subtle">
                  Motor: {mutation.data.provider}
                  {mutation.data.model ? ` · ${mutation.data.model}` : ""}
                </p>
              ) : null}
              {mutation.data.skillsUsed?.length ? (
                <p className="mt-1 text-xs text-subtle">
                  Skills: {mutation.data.skillsUsed.map((skill) => skill.name).join(" · ")}
                </p>
              ) : null}
              {typeof mutation.data.plan?.direction === "string" ? (
                <p className="mt-1 text-xs text-muted">
                  Dirección: {mutation.data.plan.direction}
                </p>
              ) : null}
            </div>

            {mutation.data.artifact ? (
              <div className="space-y-1.5">
                <p className="text-xs text-muted">
                  Se detectaron {mutation.data.artifact.manifest.blocks.length} bloques editables en el HTML generado.
                </p>
                {mutation.data.artifact.manifest.blocks.map((block) => (
                  <div
                    key={block.id}
                    className="flex items-center justify-between rounded-control border border-border/60 bg-surface-solid/60 px-3 py-2"
                  >
                    <span className="text-xs font-semibold text-text">{block.label}</span>
                    <span className="text-[11px] uppercase tracking-[0.06em] text-subtle">
                      {block.type}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                {mutation.data.blocks.map((block, index) => (
                  <div
                    key={`${block.type}-${index}`}
                    className="flex items-center justify-between rounded-control border border-border/60 bg-surface-solid/60 px-3 py-2"
                  >
                    <span className="text-xs font-semibold text-text">
                      {index + 1}. {blockLabels[block.type] ?? block.type}
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.06em] text-subtle">
                      {block.variant ?? "default"}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onApply(mutation.data)}>
                Aplicar landing
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={generate}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Regenerar
              </Button>
            </div>
            <p className="text-xs text-muted">
              Se reemplazarán los bloques del paso actual. Podrás deshacer el cambio.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
