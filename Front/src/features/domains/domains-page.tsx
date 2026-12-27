import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  Globe,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api/client";
import type { Domain, DomainStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const statusMeta: Record<DomainStatus, { label: string; tone: "success" | "warning" | "danger" | "info" }> = {
  active: { label: "Activo", tone: "success" },
  pending: { label: "Pendiente", tone: "warning" },
  verifying: { label: "Verificando", tone: "info" },
  error: { label: "Error", tone: "danger" },
};

const errorMessages: Record<string, string> = {
  dns_not_found: "No encontramos los registros DNS esperados.",
  domain_provisioning_failed:
    "CloudFront rechazó la configuración del dominio. Revisa los registros DNS e intenta de nuevo.",
  certificate_pending:
    "CloudFront está emitiendo el certificado y activando el dominio.",
  domain_control_pending:
    "CloudFront aún no puede verificar el control del dominio.",
  publishing_failed: "No pudimos aprovisionar el dominio en AWS. Intenta de nuevo.",
};

function statusMessage(domain: Domain) {
  if (domain.verificationMessage) return domain.verificationMessage;
  if (domain.verificationError) {
    return errorMessages[domain.verificationError] ?? domain.verificationError;
  }
  if (domain.status === "pending") {
    return "Agrega los registros DNS en tu proveedor y pulsa Verificar.";
  }
  if (domain.status === "verifying") {
    return "Estamos validando el dominio en CloudFront. Suele tardar unos minutos; actualizamos el estado automáticamente.";
  }
  return null;
}

export function DomainsPage() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [hostname, setHostname] = useState("");
  const [redirectApex, setRedirectApex] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [subdomainOpen, setSubdomainOpen] = useState(false);
  const [subdomainLabel, setSubdomainLabel] = useState("");
  const [subdomainError, setSubdomainError] = useState<string | null>(null);
  const [dnsDomain, setDnsDomain] = useState<Domain | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Domain | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["domains"],
    queryFn: api.domains.list,
  });

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["domains"] });

  const add = useMutation({
    mutationFn: (input: { hostname: string; redirectApex: boolean }) =>
      api.domains.create(input.hostname, input.redirectApex),
    onSuccess: (domain) => {
      invalidate();
      setAddOpen(false);
      setHostname("");
      setRedirectApex(true);
      setFormError(null);
      setDnsDomain(domain);
    },
    onError: (cause) =>
      setFormError(
        cause instanceof ApiError ? cause.message : "No pudimos agregar el dominio.",
      ),
  });

  const addSubdomain = useMutation({
    mutationFn: (label: string) => api.domains.createPlatformSubdomain(label),
    onSuccess: (domain) => {
      invalidate();
      setSubdomainOpen(false);
      setSubdomainLabel("");
      setSubdomainError(null);
      setDnsDomain(domain);
    },
    onError: (cause) =>
      setSubdomainError(
        cause instanceof ApiError
          ? cause.message
          : "No pudimos crear el subdominio.",
      ),
  });

  const verify = useMutation({
    mutationFn: api.domains.verify,
    onSuccess: (domain) => {
      invalidate();
      queryClient.setQueryData<Domain[]>(["domains"], (current) =>
        current?.map((item) => (item.id === domain.id ? domain : item)),
      );
      if (dnsDomain?.id === domain.id) setDnsDomain(domain);
    },
  });

  const setPrimary = useMutation({
    mutationFn: api.domains.setPrimary,
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: api.domains.remove,
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (cause) =>
      setDeleteError(
        cause instanceof ApiError ? cause.message : "No pudimos eliminar el dominio.",
      ),
  });

  const verifyingIds = (data ?? [])
    .filter((domain) => domain.status === "verifying")
    .map((domain) => domain.id)
    .join(",");

  useEffect(() => {
    if (!verifyingIds) return;
    const ids = verifyingIds.split(",");
    const poll = async () => {
      const results = (await Promise.all(
        ids.map((id) => api.domains.verify(id).catch(() => null)),
      )).filter((domain): domain is Domain => Boolean(domain));
      if (!results.length) return;
      queryClient.setQueryData<Domain[]>(["domains"], (current) =>
        current?.map((item) => results.find((domain) => domain.id === item.id) ?? item),
      );
      setDnsDomain((current) =>
        current ? results.find((domain) => domain.id === current.id) ?? current : current,
      );
    };
    const timeout = window.setTimeout(() => void poll(), 1500);
    const interval = window.setInterval(() => void poll(), 15000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [verifyingIds, queryClient]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1500);
    } catch {
      setCopiedKey(null);
    }
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Domains"
        description="Crea subdominios de Levertools o conecta tu dominio propio. Cada funnel publicado en un dominio se sirve en /{slug}/, así puedes alojar varios funnels en el mismo dominio."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setSubdomainError(null);
                setSubdomainOpen(true);
              }}
            >
              Crear subdominio
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
              Conectar dominio
            </Button>
          </div>
        }
      />

      {isError ? (
        <EmptyState
          title="No pudimos cargar los dominios"
          description="Revisa tu conexión e intenta de nuevo."
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        />
      ) : data && data.length === 0 ? (
        <EmptyState
          icon={<Globe className="h-5 w-5" />}
          title="Aún no tienes dominios"
          description="Crea un subdominio de levertools-sand.website o conecta un dominio propio."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setSubdomainError(null);
                  setSubdomainOpen(true);
                }}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Crear subdominio
              </Button>
              <Button onClick={() => setAddOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Conectar dominio
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-card border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-elevated/60">
                <tr className="font-mono text-[11px] uppercase tracking-[0.06em] text-subtle">
                  <th className="px-5 py-3 font-medium">Dominio</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 font-medium">Principal</th>
                  <th className="px-5 py-3 font-medium">Verificado</th>
                  <th className="px-5 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {data?.map((domain) => {
                  const meta = statusMeta[domain.status];
                  const redirectsApex =
                    domain.redirectApex &&
                    domain.redirectHostname &&
                    domain.redirectHostname !== domain.hostname;
                  return (
                    <tr
                      key={domain.id}
                      className="border-t border-border/70 transition-colors duration-150 hover:bg-text/[0.03]"
                    >
                      <td className="px-5 py-4">
                        <p className="font-display text-xl leading-tight text-text">
                          {domain.hostname}
                        </p>
                        {domain.domainType === "platform" ? (
                          <p className="mt-1 text-xs text-muted">
                            Subdominio Levertools · incluido en el certificado compartido
                          </p>
                        ) : redirectsApex ? (
                          <p className="mt-1 text-xs text-muted">
                            {domain.redirectHostname} → 301 a www
                          </p>
                        ) : null}
                        <p className="mt-1 font-mono text-xs leading-none text-subtle">
                          {formatDate(domain.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-5 py-4">
                        {domain.isPrimary ? (
                          <Badge tone="info">Principal</Badge>
                        ) : (
                          <span className="text-xs text-subtle">—</span>
                        )}
                      </td>
                      <td className="tabular px-5 py-4 text-muted">
                        {domain.verifiedAt ? formatDate(domain.verifiedAt) : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Ver registros DNS de ${domain.hostname}`}
                            onClick={() => setDnsDomain(domain)}
                          >
                            <Globe className="h-4 w-4" />
                          </Button>
                          {domain.status !== "active" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Verificar ${domain.hostname}`}
                              onClick={() => verify.mutate(domain.id)}
                              isLoading={verify.isPending && verify.variables === domain.id}
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {domain.status === "active" && !domain.isPrimary ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Marcar ${domain.hostname} como principal`}
                              onClick={() => setPrimary.mutate(domain.id)}
                              isLoading={setPrimary.isPending && setPrimary.variables === domain.id}
                            >
                              <ShieldCheck className="h-4 w-4" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Eliminar ${domain.hostname}`}
                            className="hover:bg-danger/10 hover:text-danger"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(domain);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {data?.map((domain) => {
              const meta = statusMeta[domain.status];
              return (
                <Card key={domain.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-display text-xl leading-tight text-text">
                        {domain.hostname}
                      </p>
                      {domain.domainType === "platform" ? (
                        <p className="mt-1 text-xs text-muted">Subdominio Levertools</p>
                      ) : domain.redirectApex &&
                        domain.redirectHostname &&
                        domain.redirectHostname !== domain.hostname ? (
                        <p className="mt-1 text-xs text-muted">
                          {domain.redirectHostname} → 301 a www
                        </p>
                      ) : null}
                      <p className="mt-1.5 font-mono text-xs text-subtle">
                        {domain.verifiedAt ? formatDate(domain.verifiedAt) : "Sin verificar"}
                      </p>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => setDnsDomain(domain)}
                    >
                      DNS
                    </Button>
                    {domain.status !== "active" ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => verify.mutate(domain.id)}
                        isLoading={verify.isPending && verify.variables === domain.id}
                      >
                        Verificar
                      </Button>
                    ) : null}
                    {domain.status === "active" && !domain.isPrimary ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => setPrimary.mutate(domain.id)}
                      >
                        Principal
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Eliminar ${domain.hostname}`}
                      className="hover:bg-danger/10 hover:text-danger"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(domain);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Modal
        open={subdomainOpen}
        onClose={() => {
          setSubdomainOpen(false);
          setSubdomainError(null);
        }}
        title="Crear subdominio"
        description="Publica un funnel en un subdominio de Levertools sin configurar DNS."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setSubdomainOpen(false)}
              disabled={addSubdomain.isPending}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                const label = subdomainLabel.trim().toLowerCase();
                if (!label) {
                  setSubdomainError("Escribe un subdominio.");
                  return;
                }
                addSubdomain.mutate(label);
              }}
              isLoading={addSubdomain.isPending}
            >
              Crear subdominio
            </Button>
          </>
        }
      >
        <Field
          label="Subdominio"
          htmlFor="subdomain-label"
          error={subdomainError ?? undefined}
        >
          <div className="flex items-center gap-2">
            <Input
              id="subdomain-label"
              value={subdomainLabel}
              onChange={(event) => setSubdomainLabel(event.target.value)}
              placeholder="promo"
              autoFocus
            />
            <span className="shrink-0 font-mono text-xs text-muted">
              .levertools-sand.website
            </span>
          </div>
        </Field>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Usa minúsculas, números y guiones internos. El subdominio queda activo con el
          certificado wildcard de Levertools y podrás seleccionarlo al publicar cualquier funnel.
        </p>
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setFormError(null);
        }}
        title="Conectar dominio"
        description="Agrega el dominio raíz o www de tu marca."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)} disabled={add.isPending}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (!hostname.trim()) {
                  setFormError("Escribe un dominio.");
                  return;
                }
                add.mutate({ hostname: hostname.trim(), redirectApex });
              }}
              isLoading={add.isPending}
            >
              Continuar
            </Button>
          </>
        }
      >
        <Field label="Dominio" htmlFor="domain-hostname" error={formError ?? undefined}>
          <Input
            id="domain-hostname"
            value={hostname}
            onChange={(event) => setHostname(event.target.value)}
            placeholder="midominio.com o www.midominio.com"
            autoFocus
          />
        </Field>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Usaremos <span className="text-text">www.{hostname.trim().replace(/^www\./i, "") || "midominio.com"}</span>{" "}
          como URL canónica del contenido.
        </p>
        <label className="mt-4 flex items-start gap-2 rounded-control border border-border bg-elevated/40 p-3 text-xs leading-relaxed text-muted">
          <input
            type="checkbox"
            checked={redirectApex}
            onChange={(event) => setRedirectApex(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#f6d662]"
          />
          <span>
            Redirigir el apex ({hostname.trim().replace(/^www\./i, "") || "midominio.com"} →{" "}
            <span className="text-text">www</span>) con un 301.
            <br />
            Requiere ALIAS/ANAME o CNAME flattening en tu proveedor DNS. Si no lo soporta,
            desactívalo y configura forwarding en tu registrador.
          </span>
        </label>
      </Modal>

      <Modal
        open={Boolean(dnsDomain)}
        onClose={() => setDnsDomain(null)}
        title={
          dnsDomain?.domainType === "platform"
            ? "Subdominio de Levertools"
            : "Configura tu DNS"
        }
        description={
          dnsDomain
            ? dnsDomain.domainType === "platform"
              ? `https://${dnsDomain.hostname}`
              : `Agrega estos registros para ${dnsDomain.hostname}.`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDnsDomain(null)}>
              Cerrar
            </Button>
            {dnsDomain && dnsDomain.status !== "active" ? (
              <Button
                onClick={() => verify.mutate(dnsDomain.id)}
                isLoading={verify.isPending}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                {dnsDomain.status === "verifying" ||
                dnsDomain.domainType === "platform"
                  ? "Actualizar estado"
                  : "Verificar"}
              </Button>
            ) : null}
          </>
        }
      >
        {dnsDomain ? (
          <div className="space-y-4">
            {dnsDomain.status === "active" ? (
              <div className="flex items-center gap-2 rounded-control border border-success/35 bg-success/10 px-3 py-2.5 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {dnsDomain.domainType === "platform"
                  ? "Subdominio listo para recibir funnels publicados."
                  : "Dominio verificado y activo en CloudFront."}
              </div>
            ) : null}
            {dnsDomain.status === "active" &&
            dnsDomain.domainType !== "platform" &&
            dnsDomain.redirectApex === false ? (
              <p className="rounded-control border border-warning/35 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed text-warning">
                El dominio quedó activo solo en{" "}
                <strong>{dnsDomain.hostname}</strong>. El apex no usa un tenant de CloudFront;
                si quieres que <code className="font-mono">{dnsDomain.redirectHostname}</code>{" "}
                redirija a www, configura un forwarding/URL redirect en tu registrador o DNS.
              </p>
            ) : null}
            {dnsDomain.status === "error" ? (
              <p className="rounded-control border border-danger/35 bg-danger/10 px-3 py-2.5 text-sm leading-relaxed text-danger">
                {statusMessage(dnsDomain) ??
                  "No pudimos verificar el dominio. Revisa los registros DNS e intenta de nuevo."}
              </p>
            ) : (
              <p className="rounded-control border border-info/35 bg-info/10 px-3 py-2.5 text-sm leading-relaxed text-info">
                {statusMessage(dnsDomain)}
              </p>
            )}
            {dnsDomain.domainType === "platform" ? (
              <div className="space-y-2 rounded-control border border-border bg-elevated/40 p-3 text-xs leading-relaxed text-muted">
                <p>
                  URL pública:{" "}
                  <code className="break-all font-mono text-primary">
                    https://{dnsDomain.hostname}
                  </code>
                </p>
                <p>
                  Se sirve con el wildcard DNS y el certificado compartido de{" "}
                  <code className="font-mono">*.levertools-sand.website</code>; no necesitas
                  configurar registros DNS.
                </p>
                <p>
                  En el builder del funnel, selecciona este subdominio en el selector de dominio
                  y pulsa Publicar. El funnel se servirá en{" "}
                  <code className="break-all font-mono text-primary">
                    https://{dnsDomain.hostname}/&#123;slug&#125;/
                  </code>
                  , y puedes publicar varios funnels en el mismo subdominio.
                </p>
              </div>
            ) : null}
            {dnsDomain.domainType !== "platform" ? (
              <>
                <p className="rounded-control border border-border bg-elevated/40 px-3 py-2.5 text-xs leading-relaxed text-muted">
                  En el campo <strong>Host/Nombre</strong> escribe el nombre relativo tal cual
                  aparece en la tabla (por ejemplo <code className="font-mono">_levertools</code>).
                  Tu proveedor DNS añade el dominio automáticamente; no vuelvas a escribir el
                  dominio completo o quedará duplicado. Si tu panel pide el nombre absoluto, usa
                  el FQDN indicado en cada fila.
                </p>
                <div className="overflow-hidden rounded-control border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-elevated/60">
                      <tr className="font-mono text-[11px] uppercase tracking-[0.06em] text-subtle">
                        <th className="px-3 py-2.5 font-medium">Tipo</th>
                        <th className="px-3 py-2.5 font-medium">Nombre (host)</th>
                        <th className="px-3 py-2.5 font-medium">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dnsDomain.dnsRecords ?? []).map((record, index) => {
                        const key = `${record.type}-${record.name}-${index}`;
                        const nameKey = `${key}-name`;
                        return (
                          <tr key={key} className="border-t border-border/70">
                            <td className="px-3 py-2.5 align-top font-mono text-xs text-muted">
                              {record.type}
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <div className="flex items-start gap-1.5">
                                <span className="font-mono text-xs text-text">{record.name}</span>
                                <button
                                  type="button"
                                  aria-label={`Copiar host de ${record.name}`}
                                  title="Copiar host"
                                  onClick={() => void copyValue(nameKey, record.name)}
                                  className="shrink-0 rounded p-0.5 text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                                >
                                  {copiedKey === nameKey ? (
                                    <CheckCircle2 className="h-3 w-3 text-success" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                              {record.fqdn ? (
                                <p className="mt-1 font-mono text-[10px] leading-relaxed text-subtle">
                                  FQDN: {record.fqdn}
                                </p>
                              ) : null}
                            </td>
                            <td className="break-all px-3 py-2.5 align-top">
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-mono text-xs text-primary">
                                  {record.value}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Copiar valor de ${record.name}`}
                                  title="Copiar valor"
                                  onClick={() => void copyValue(key, record.value)}
                                  className="shrink-0 rounded p-1 text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                                >
                                  {copiedKey === key ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                              {record.note ? (
                                <p className="mt-1 text-[11px] leading-relaxed text-subtle">
                                  {record.note}
                                </p>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
            {dnsDomain.domainType !== "platform" && !dnsDomain.dnsRecords?.length ? (
              <p className="text-xs leading-relaxed text-muted">
                No hay registros DNS disponibles. Vuelve a agregar el dominio o contacta soporte.
              </p>
            ) : null}
            {dnsDomain.domainType !== "platform" ? (
              <div className="space-y-1 text-xs leading-relaxed text-muted">
                <p>
                  Si usas Cloudflare, los registros CNAME deben quedar <strong>DNS-only</strong>{" "}
                  (sin proxy naranja) para que CloudFront pueda enrutar por tenant.
                </p>
                <p>
                  El primer paso crea el tenant en CloudFront con un certificado gestionado. La
                  verificación puede tardar unos minutos mientras se emite el certificado y se
                  propaga el DNS.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar dominio"
        description={
          deleteTarget
            ? `Se eliminará «${deleteTarget.hostname}». Si algún funnel lo usaba, volverá a su subdominio automático de Levertools y seguirá publicado allí.`
            : ""
        }
        error={deleteError}
        confirmLabel="Eliminar"
        isLoading={remove.isPending}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deleteTarget) remove.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
