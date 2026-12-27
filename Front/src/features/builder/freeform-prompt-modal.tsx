import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function FreeformPromptModal({
  open,
  mode,
  targetLabel,
  position,
  isLoading,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: "insert" | "improve";
  targetLabel: string;
  position?: "before" | "after";
  isLoading: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (prompt: string) => void;
}) {
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    if (open) setPrompt("");
  }, [open, mode, targetLabel, position]);

  const trimmed = prompt.trim();
  const canSubmit = trimmed.length >= 5 && !isLoading;
  const title = mode === "insert" ? "Agregar sección con IA" : "Mejorar sección con IA";
  const description =
    mode === "insert"
      ? `La IA generará una nueva sección y la insertará ${position === "before" ? "antes" : "después"} de «${targetLabel}».`
      : `La IA reescribirá o corregirá la sección «${targetLabel}» manteniendo su posición y su ancla.`;
  const placeholder =
    mode === "insert"
      ? "Ej. Agrega una sección de beneficios con 3 tarjetas y un CTA que lleve al formulario."
      : "Ej. Hazla más directa, mejora el titular y añade un CTA que lleve a la oferta.";
  const submitLabel = mode === "insert" ? "Generar sección" : "Mejorar sección";

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isLoading) onClose();
      }}
      title={title}
      description={description}
      size="md"
      theme="darkroom"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              if (canSubmit) onSubmit(trimmed);
            }}
            isLoading={isLoading}
            disabled={!canSubmit}
            leftIcon={!isLoading ? <Sparkles className="h-4 w-4" /> : undefined}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Prompt para la IA"
          htmlFor="freeform-block-prompt"
          help="La IA mantendrá el lenguaje visual, la paleta y la estructura editable de la landing."
        >
          <Textarea
            id="freeform-block-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={placeholder}
            className="min-h-32"
            autoFocus
            disabled={isLoading}
          />
        </Field>
        {error ? (
          <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
