import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, RefreshCw, ShoppingBag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api/client";
import type {
  AdcomboConfigureRequest,
  AdcomboOffer,
  AdcomboOfferRequest,
  AdcomboOrderSummary,
  Integration,
} from "@/lib/api/types";

type OfferFormState = {
  label: string;
  offerId: string;
  countryCode: string;
  price: string;
  currency: string;
  variantId: string;
  shipmentPrice: string;
  policyUrl: string;
  subacc: string;
  subacc2: string;
  subacc3: string;
  subacc4: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
};

const emptyOfferForm: OfferFormState = {
  label: "",
  offerId: "",
  countryCode: "",
  price: "",
  currency: "EUR",
  variantId: "",
  shipmentPrice: "",
  policyUrl: "",
  subacc: "",
  subacc2: "",
  subacc3: "",
  subacc4: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  utmTerm: "",
  utmContent: "",
};

function formFromOffer(offer: AdcomboOffer | null): OfferFormState {
  if (!offer) return { ...emptyOfferForm };
  return {
    label: offer.label ?? "",
    offerId: String(offer.offerId ?? ""),
    countryCode: offer.countryCode ?? "",
    price: String(offer.price ?? ""),
    currency: offer.currency ?? "EUR",
    variantId: offer.variantId ?? "",
    shipmentPrice: offer.shipmentPrice !== undefined ? String(offer.shipmentPrice) : "",
    policyUrl: offer.policyUrl ?? "",
    subacc: offer.subacc ?? "",
    subacc2: offer.subacc2 ?? "",
    subacc3: offer.subacc3 ?? "",
    subacc4: offer.subacc4 ?? "",
    utmSource: offer.utmSource ?? "",
    utmMedium: offer.utmMedium ?? "",
    utmCampaign: offer.utmCampaign ?? "",
    utmTerm: offer.utmTerm ?? "",
    utmContent: offer.utmContent ?? "",
  };
}

function offerFields({
  form,
  set,
  idPrefix,
}: {
  form: OfferFormState;
  set: (key: keyof OfferFormState, value: string) => void;
  idPrefix: string;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre interno" htmlFor={`${idPrefix}-label`} help="Para identificarla en el builder.">
          <Input
            id={`${idPrefix}-label`}
            value={form.label}
            onChange={(event) => set("label", event.target.value)}
            placeholder="Ej. Oferta Alemania"
          />
        </Field>
        <Field label="Offer ID" htmlFor={`${idPrefix}-offer-id`}>
          <Input
            id={`${idPrefix}-offer-id`}
            inputMode="numeric"
            value={form.offerId}
            onChange={(event) => set("offerId", event.target.value)}
            placeholder="21777"
          />
        </Field>
        <Field label="Código de país (ISO 2)" htmlFor={`${idPrefix}-country`}>
          <Input
            id={`${idPrefix}-country`}
            value={form.countryCode}
            onChange={(event) => set("countryCode", event.target.value.toUpperCase())}
            placeholder="DE"
            maxLength={2}
          />
        </Field>
        <Field label="Precio" htmlFor={`${idPrefix}-price`}>
          <Input
            id={`${idPrefix}-price`}
            inputMode="decimal"
            value={form.price}
            onChange={(event) => set("price", event.target.value)}
            placeholder="49"
          />
        </Field>
        <Field label="Moneda (ISO 4217)" htmlFor={`${idPrefix}-currency`}>
          <Input
            id={`${idPrefix}-currency`}
            value={form.currency}
            onChange={(event) => set("currency", event.target.value.toUpperCase())}
            placeholder="EUR"
            maxLength={3}
          />
        </Field>
        <Field
          label="Variant ID (e-commerce)"
          htmlFor={`${idPrefix}-variant`}
          help="Obligatorio solo para ofertas de e-commerce."
        >
          <Input
            id={`${idPrefix}-variant`}
            value={form.variantId}
            onChange={(event) => set("variantId", event.target.value)}
            placeholder="Opcional"
          />
        </Field>
        <Field label="Precio de envío" htmlFor={`${idPrefix}-shipment`}>
          <Input
            id={`${idPrefix}-shipment`}
            inputMode="decimal"
            value={form.shipmentPrice}
            onChange={(event) => set("shipmentPrice", event.target.value)}
            placeholder="Opcional"
          />
        </Field>
      </div>
      <Field
        label="URL de términos y condiciones"
        htmlFor={`${idPrefix}-policy`}
        help="Opcional. Si se indica, Adcombo no devuelve el warning de términos."
      >
        <Input
          id={`${idPrefix}-policy`}
          type="url"
          value={form.policyUrl}
          onChange={(event) => set("policyUrl", event.target.value)}
          placeholder="https://tu-landing.com/terminos"
        />
      </Field>
      <details className="rounded-control border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-text">
          Opciones avanzadas: subcuentas y UTMs por defecto
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(
            [
              ["subacc", "Subcuenta 1"],
              ["subacc2", "Subcuenta 2"],
              ["subacc3", "Subcuenta 3"],
              ["subacc4", "Subcuenta 4"],
              ["utmSource", "UTM source"],
              ["utmMedium", "UTM medium"],
              ["utmCampaign", "UTM campaign"],
              ["utmTerm", "UTM term"],
              ["utmContent", "UTM content"],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label} htmlFor={`${idPrefix}-${key}`}>
              <Input
                id={`${idPrefix}-${key}`}
                value={form[key]}
                onChange={(event) => set(key, event.target.value)}
              />
            </Field>
          ))}
        </div>
      </details>
    </>
  );
}

function offerPayloadFromForm(form: OfferFormState): AdcomboOfferRequest | string {
  const offerId = Number(form.offerId);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return "El Offer ID debe ser un entero positivo.";
  }
  const countryCode = form.countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return "El país debe ser un código ISO de 2 letras (ej. DE).";
  }
  const price = Number(form.price);
  if (!Number.isFinite(price) || price < 0) {
    return "El precio debe ser un número válido mayor o igual a 0.";
  }
  const currency = form.currency.trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    return "La moneda debe ser un código ISO de 3 letras (ej. EUR).";
  }
  const shipmentPrice =
    form.shipmentPrice.trim() === "" ? undefined : Number(form.shipmentPrice);
  if (shipmentPrice !== undefined && (!Number.isFinite(shipmentPrice) || shipmentPrice < 0)) {
    return "El precio de envío debe ser un número válido.";
  }
  const policyUrl = form.policyUrl.trim();
  if (policyUrl && !/^https:\/\//i.test(policyUrl)) {
    return "La URL de términos debe empezar por https://.";
  }
  return {
    ...(form.label.trim() ? { label: form.label.trim() } : {}),
    offerId,
    countryCode,
    price,
    ...(currency ? { currency } : {}),
    ...(form.variantId.trim() ? { variantId: form.variantId.trim() } : {}),
    ...(shipmentPrice !== undefined ? { shipmentPrice } : {}),
    ...(policyUrl ? { policyUrl } : {}),
    ...(form.subacc.trim() ? { subacc: form.subacc.trim() } : {}),
    ...(form.subacc2.trim() ? { subacc2: form.subacc2.trim() } : {}),
    ...(form.subacc3.trim() ? { subacc3: form.subacc3.trim() } : {}),
    ...(form.subacc4.trim() ? { subacc4: form.subacc4.trim() } : {}),
    ...(form.utmSource.trim() ? { utmSource: form.utmSource.trim() } : {}),
    ...(form.utmMedium.trim() ? { utmMedium: form.utmMedium.trim() } : {}),
    ...(form.utmCampaign.trim() ? { utmCampaign: form.utmCampaign.trim() } : {}),
    ...(form.utmTerm.trim() ? { utmTerm: form.utmTerm.trim() } : {}),
    ...(form.utmContent.trim() ? { utmContent: form.utmContent.trim() } : {}),
  };
}

export function AdcomboConfigModal({
  open,
  integration,
  isLoading,
  isTesting,
  error,
  testMessage,
  testError,
  onClose,
  onSubmit,
  onTest,
}: {
  open: boolean;
  integration: Integration | null;
  isLoading: boolean;
  isTesting: boolean;
  error?: string | null;
  testMessage?: string | null;
  testError?: string | null;
  onClose: () => void;
  onSubmit: (input: AdcomboConfigureRequest) => void;
  onTest: () => void;
}) {
  const [apiKey, setApiKey] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setApiKey("");
      setLocalError(null);
    }
  }, [open, integration?.id]);

  const submit = () => {
    setLocalError(null);
    if (!integration?.hasApiKey && !apiKey.trim()) {
      setLocalError("La API key de Adcombo es obligatoria.");
      return;
    }
    const payload: AdcomboConfigureRequest = apiKey.trim() ? { apiKey: apiKey.trim() } : {};
    onSubmit(payload);
  };

  const shownError = localError ?? error;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isLoading) onClose();
      }}
      title={integration?.hasApiKey ? "Cambiar API key de Adcombo" : "Conectar Adcombo"}
      description="La API key es única para todo el workspace de Adcombo. Las ofertas se gestionan por separado y pueden ser varias."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isLoading || isTesting}>
            Cancelar
          </Button>
          {integration?.hasApiKey ? (
            <Button
              variant="secondary"
              onClick={onTest}
              isLoading={isTesting}
              disabled={isLoading}
            >
              Probar conexión
            </Button>
          ) : null}
          <Button onClick={submit} isLoading={isLoading} disabled={isTesting}>
            Guardar API key
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="API key de Adcombo"
          htmlFor="adcombo-api-key"
          help={
            integration?.hasApiKey
              ? "Ya hay una API key guardada. Déjala vacía para conservarla o escribe una nueva para reemplazarla."
              : "La encuentras en tu cuenta de Adcombo (Webmasters). Se guarda cifrada en servidor."
          }
        >
          <Input
            id="adcombo-api-key"
            type="password"
            autoComplete="new-password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={integration?.hasApiKey ? "•••••••• (configurada)" : "Tu API key de Adcombo"}
          />
        </Field>
        {testMessage ? (
          <p className="rounded-control border border-success/35 bg-success/10 px-3 py-2 text-xs text-success">
            {testMessage}
          </p>
        ) : null}
        {testError ? (
          <p role="alert" className="rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger">
            {testError}
          </p>
        ) : null}
        {shownError ? (
          <p role="alert" className="rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger">
            {shownError}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function AdcomboOffersModal({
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
  const offers = current?.offers ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<OfferFormState>({ ...emptyOfferForm });
  const [localError, setLocalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdcomboOffer | null>(null);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["integrations"] });

  const createOffer = useMutation({
    mutationFn: (input: AdcomboOfferRequest) =>
      api.integrations.createAdcomboOffer(integration?.id ?? "", input),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setEditingId(null);
      setLocalError(null);
      onNotice({ tone: "success", message: "Oferta Adcombo creada." });
    },
    onError: (cause) =>
      setLocalError(cause instanceof Error ? cause.message : "No pudimos crear la oferta."),
  });

  const updateOffer = useMutation({
    mutationFn: (vars: { id: string; input: AdcomboOfferRequest }) =>
      api.integrations.updateAdcomboOffer(integration?.id ?? "", vars.id, vars.input),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setEditingId(null);
      setLocalError(null);
      onNotice({ tone: "success", message: "Oferta Adcombo actualizada." });
    },
    onError: (cause) =>
      setLocalError(cause instanceof Error ? cause.message : "No pudimos actualizar la oferta."),
  });

  const deleteOffer = useMutation({
    mutationFn: (offerId: string) =>
      api.integrations.deleteAdcomboOffer(integration?.id ?? "", offerId),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      onNotice({ tone: "success", message: "Oferta Adcombo eliminada." });
    },
    onError: (cause) => {
      setDeleteTarget(null);
      onNotice({
        tone: "error",
        message: cause instanceof Error ? cause.message : "No pudimos eliminar la oferta.",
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

  const set = (key: keyof OfferFormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setForm({ ...emptyOfferForm });
    setEditingId(null);
    setLocalError(null);
    setFormOpen(true);
  };

  const openEdit = (offer: AdcomboOffer) => {
    setForm(formFromOffer(offer));
    setEditingId(offer.id);
    setLocalError(null);
    setFormOpen(true);
  };

  const submit = () => {
    const payload = offerPayloadFromForm(form);
    if (typeof payload === "string") {
      setLocalError(payload);
      return;
    }
    setLocalError(null);
    if (editingId) updateOffer.mutate({ id: editingId, input: payload });
    else createOffer.mutate(payload);
  };

  const saving = createOffer.isPending || updateOffer.isPending;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Ofertas de Adcombo"
        description="Puedes configurar varias ofertas con la misma API key. Cada formulario del builder elegirá qué oferta usar."
        size="xl"
        footer={
          <>
            {!formOpen ? (
              <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Añadir oferta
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
                  {editingId ? "Editar oferta" : "Nueva oferta"}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Datos que el backend enviará a Adcombo junto con los campos del cliente.
                </p>
              </div>
              {offerFields({ form, set, idPrefix: "adcombo-offer-form" })}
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
                  {editingId ? "Guardar cambios" : "Crear oferta"}
                </Button>
              </div>
            </section>
          ) : null}

          {offers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border py-10 text-center">
              <p className="text-sm font-medium text-text">Todavía no hay ofertas</p>
              <p className="text-xs text-subtle">
                Añade al menos una oferta para poder usarla en los formularios de tus landings.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border bg-surface px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">
                      {offer.label}
                      <span className="ml-2 text-xs font-normal text-muted">
                        Offer ID #{offer.offerId}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {offer.countryCode} · {offer.price} {offer.currency ?? ""}
                      {offer.variantId ? ` · variante ${offer.variantId}` : ""}
                      {offer.shipmentPrice !== undefined
                        ? ` · envío ${offer.shipmentPrice}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => openEdit(offer)}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
                      onClick={() => setDeleteTarget(offer)}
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
        title="Eliminar oferta Adcombo"
        description={
          deleteTarget
            ? `Se eliminará la oferta «${deleteTarget.label}» (#${deleteTarget.offerId}). Los formularios que la usen dejarán de poder crear pedidos con ella.`
            : ""
        }
        confirmLabel="Eliminar"
        isLoading={deleteOffer.isPending}
        onClose={() => {
          if (!deleteOffer.isPending) setDeleteTarget(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deleteOffer.mutate(deleteTarget.id);
        }}
      />
    </>
  );
}

const orderStatusMeta: Record<
  AdcomboOrderSummary["status"],
  { label: string; tone: "success" | "neutral" | "danger" | "info" }
> = {
  created: { label: "Creado", tone: "success" },
  duplicate: { label: "Duplicado", tone: "info" },
  async_save: { label: "En cola", tone: "info" },
  error: { label: "Error", tone: "danger" },
};

export function AdcomboOrdersModal({
  open,
  integration,
  onClose,
}: {
  open: boolean;
  integration: Integration | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const ordersQuery = useQuery({
    queryKey: ["adcombo-orders", integration?.id],
    queryFn: () => api.integrations.adcomboOrders(integration?.id ?? "", 50),
    enabled: open && Boolean(integration?.id),
  });
  const sync = useMutation({
    mutationFn: () => {
      const now = Math.floor(Date.now() / 1000);
      return api.integrations.syncAdcomboStatus(integration?.id ?? "", {
        ts: now - 7 * 86400,
        te: now,
        extraArgs: ["click_id"],
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["adcombo-orders", integration?.id] });
    },
  });

  const orders = ordersQuery.data ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pedidos Adcombo"
      description="Últimos pedidos enviados desde tus landings. Sincroniza el estado con Adcombo cuando lo necesites."
      size="xl"
      footer={
        <>
          <Button
            variant="secondary"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => sync.mutate()}
            isLoading={sync.isPending}
          >
            Sincronizar últimos 7 días
          </Button>
          <Button onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      {sync.isError ? (
        <p role="alert" className="mb-3 rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger">
          No pudimos sincronizar los estados con Adcombo. Revisa la configuración o inténtalo más tarde.
        </p>
      ) : null}
      {ordersQuery.isLoading ? (
        <p className="text-sm text-muted">Cargando pedidos...</p>
      ) : ordersQuery.isError ? (
        <p role="alert" className="text-sm text-danger">
          No pudimos cargar los pedidos.
        </p>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border py-10 text-center">
          <ShoppingBag className="h-6 w-6 text-subtle" />
          <p className="text-sm font-medium text-text">Todavía no hay pedidos Adcombo</p>
          <p className="text-xs text-subtle">
            Cuando una landing envíe un pedido aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {orders.map((order) => {
            const meta = orderStatusMeta[order.status] ?? {
              label: order.status,
              tone: "neutral" as const,
            };
            return (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border bg-surface px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-text">
                    Pedido {order.adcomboOrderId ?? "—"}
                    {order.offerLabel
                      ? ` · ${order.offerLabel}`
                      : order.adcomboOfferId
                        ? ` · oferta #${order.adcomboOfferId}`
                        : ""}
                    {order.providerStatus ? ` · ${order.providerStatus}` : ""}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {new Date(order.createdAt).toLocaleString("es-ES")}
                    {order.isDouble ? " · duplicado" : ""}
                  </p>
                  {order.errorMessage ? (
                    <p className="mt-1 text-[11px] text-danger">{order.errorMessage}</p>
                  ) : null}
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
