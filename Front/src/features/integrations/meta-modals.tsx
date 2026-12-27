import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api/client";
import type { Integration, MetaPixel, MetaPixelRequest } from "@/lib/api/types";

type PixelFormState = { label: string; pixelId: string };

const emptyForm: PixelFormState = { label: "", pixelId: "" };

export function MetaPixelsModal({
  open,
  integration,
  onClose,
  onNotice,
}: {
  open: boolean;
  integration: Integration | null;
  onClose: () => void;
  onNotice: (notice: { tone: "success" | "error"; message: string }) => void;
}) {
  const queryClient = useQueryClient();
  const integrationsQuery = useQuery({
    queryKey: ["integrations"],
    queryFn: api.integrations.list,
    enabled: open,
  });
  const current =
    integrationsQuery.data?.find((item) => item.id === integration?.id) ?? integration;
  const pixels = current?.pixels ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PixelFormState>(emptyForm);
  const [localError, setLocalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MetaPixel | null>(null);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["integrations"] });

  const createPixel = useMutation({
    mutationFn: (input: MetaPixelRequest) =>
      api.integrations.createMetaPixel(integration?.id ?? "", input),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setEditingId(null);
      setLocalError(null);
      onNotice({ tone: "success", message: "Píxel de Meta añadido." });
    },
    onError: (cause) =>
      setLocalError(cause instanceof Error ? cause.message : "No pudimos crear el píxel."),
  });

  const updatePixel = useMutation({
    mutationFn: (vars: { id: string; input: MetaPixelRequest }) =>
      api.integrations.updateMetaPixel(integration?.id ?? "", vars.id, vars.input),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setEditingId(null);
      setLocalError(null);
      onNotice({ tone: "success", message: "Píxel de Meta actualizado." });
    },
    onError: (cause) =>
      setLocalError(cause instanceof Error ? cause.message : "No pudimos actualizar el píxel."),
  });

  const deletePixel = useMutation({
    mutationFn: (pixelRecordId: string) =>
      api.integrations.deleteMetaPixel(integration?.id ?? "", pixelRecordId),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      onNotice({ tone: "success", message: "Píxel de Meta eliminado." });
    },
    onError: (cause) => {
      setDeleteTarget(null);
      onNotice({
        tone: "error",
        message: cause instanceof Error ? cause.message : "No pudimos eliminar el píxel.",
      });
    },
  });

  useEffect(() => {
    if (!open) {
      setFormOpen(false);
      setEditingId(null);
      setLocalError(null);
      setDeleteTarget(null);
    }
  }, [open]);

  const openCreate = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setLocalError(null);
    setFormOpen(true);
  };

  const openEdit = (pixel: MetaPixel) => {
    setForm({ label: pixel.label ?? "", pixelId: pixel.pixelId });
    setEditingId(pixel.id);
    setLocalError(null);
    setFormOpen(true);
  };

  const submit = () => {
    const label = form.label.trim();
    const pixelId = form.pixelId.trim();
    if (!/^[0-9]{5,30}$/.test(pixelId)) {
      setLocalError("El ID del píxel debe contener solo números (5-30 dígitos).");
      return;
    }
    const payload: MetaPixelRequest = {
      ...(label ? { label } : {}),
      pixelId,
    };
    setLocalError(null);
    if (editingId) updatePixel.mutate({ id: editingId, input: payload });
    else createPixel.mutate(payload);
  };

  const saving = createPixel.isPending || updatePixel.isPending;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Píxeles de Facebook Meta"
        description="Puedes registrar varios IDs de píxel para este workspace."
        size="lg"
        footer={
          <>
            {!formOpen ? (
              <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Añadir píxel
              </Button>
            ) : null}
            <Button onClick={onClose}>Cerrar</Button>
          </>
        }
      >
        <div className="space-y-4">
          {formOpen ? (
            <section className="space-y-4 border-y border-border py-4">
              <div>
                <h3 className="font-display text-xl leading-none text-text">
                  {editingId ? "Editar píxel" : "Nuevo píxel"}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Introduce el ID numérico del píxel de Meta y un nombre para identificarlo.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre interno" htmlFor="meta-pixel-label">
                  <Input
                    id="meta-pixel-label"
                    value={form.label}
                    onChange={(event) => setForm((prev) => ({ ...prev, label: event.target.value }))}
                    placeholder="Ej. Píxel principal web"
                  />
                </Field>
                <Field label="ID del píxel" htmlFor="meta-pixel-id">
                  <Input
                    id="meta-pixel-id"
                    inputMode="numeric"
                    value={form.pixelId}
                    onChange={(event) => setForm((prev) => ({ ...prev, pixelId: event.target.value }))}
                    placeholder="123456789012345"
                    maxLength={30}
                  />
                </Field>
              </div>
              {localError ? (
                <p role="alert" className="rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger">
                  {localError}
                </p>
              ) : null}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                    setLocalError(null);
                  }}
                  disabled={saving}
                >
                  Cancelar
                </Button>
                <Button onClick={submit} isLoading={saving}>
                  {editingId ? "Guardar cambios" : "Crear píxel"}
                </Button>
              </div>
            </section>
          ) : null}

          {pixels.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border py-8 text-center">
              <p className="text-sm font-medium text-text">Todavía no hay píxeles</p>
              <p className="text-xs text-subtle">
                Añade uno o varios IDs de píxel de Facebook Meta.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pixels.map((pixel) => (
                <div
                  key={pixel.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border bg-surface px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">{pixel.label}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{pixel.pixelId}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => openEdit(pixel)}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
                      onClick={() => setDeleteTarget(pixel)}
                    >
                      Eliminar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar píxel de Meta"
        description={
          deleteTarget
            ? `Se eliminará el píxel «${deleteTarget.label}» (${deleteTarget.pixelId}).`
            : ""
        }
        confirmLabel="Eliminar"
        isLoading={deletePixel.isPending}
        onClose={() => {
          if (!deletePixel.isPending) setDeleteTarget(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deletePixel.mutate(deleteTarget.id);
        }}
      />
    </>
  );
}
