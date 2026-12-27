import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Monitor, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { api } from "@/lib/api/client";
import type { NotificationSettings } from "@/lib/api/types";
import { cn } from "@/lib/cn";

const tabs = [
  { id: "profile", label: "Perfil" },
  { id: "workspace", label: "Workspace" },
  { id: "notifications", label: "Notificaciones" },
  { id: "billing", label: "Billing" },
  { id: "security", label: "Seguridad" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function SettingsPage() {
  const { tab } = useParams<{ tab: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refresh: refreshAuth } = useAuth();
  const activeTab = (tabs.find((item) => item.id === tab)?.id ?? "profile") as TabId;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["settings"],
    queryFn: api.settings.get,
  });

  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [timezone, setTimezone] = useState("Europe/Madrid");
  const [language, setLanguage] = useState("es");
  const [notifications, setNotifications] = useState<NotificationSettings>({
    publications: true,
    errors: true,
    weeklyDigest: false,
  });
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [sessionsSaving, setSessionsSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setProfileName(data.profile.name);
    setProfileEmail(data.profile.email);
    setWorkspaceName(data.workspace.name);
    setWorkspaceSlug(data.workspace.slug);
    setTimezone(data.workspace.timezone);
    setLanguage(data.workspace.language);
    setNotifications(data.notifications);
  }, [data]);

  const onSaved = (message: string) => {
    setFeedback({ type: "success", message });
    void queryClient.invalidateQueries({ queryKey: ["settings"] });
  };

  const onError = (cause: unknown) => {
    setFeedback({
      type: "error",
      message:
        cause instanceof Error
          ? cause.message
          : "No pudimos guardar los cambios. Intenta de nuevo.",
    });
  };

  const updateProfile = useMutation({
    mutationFn: api.settings.updateProfile,
    onSuccess: () => {
      onSaved("Perfil guardado.");
      void refreshAuth();
    },
    onError,
  });

  const updateWorkspace = useMutation({
    mutationFn: api.settings.updateWorkspace,
    onSuccess: () => onSaved("Workspace guardado."),
    onError,
  });

  const updateNotifications = useMutation({
    mutationFn: api.settings.updateNotifications,
    onSuccess: () => onSaved("Notificaciones guardadas."),
    onError,
  });

  if (isLoading) return <PageSkeleton />;

  if (isError || !data) {
    return (
      <div className="space-y-8">
        <PageHeader title="Settings" />
        <Card className="p-6 sm:p-8">
          <p className="text-sm leading-relaxed text-muted">
            No pudimos cargar la configuración.
          </p>
          <Button className="mt-5" onClick={() => void refetch()}>
            Reintentar
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Administra tu perfil, workspace, notificaciones y seguridad."
      />

      <div className="flex gap-7 overflow-x-auto border-b border-border">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(`/settings/${item.id}`)}
            aria-current={activeTab === item.id ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 pb-3 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              activeTab === item.id
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-text",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback ? (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "rounded-control border px-4 py-3 text-sm leading-relaxed",
            feedback.type === "success"
              ? "border-success/35 bg-success/10 text-success"
              : "border-danger/35 bg-danger/10 text-danger",
          )}
        >
          {feedback.message}
        </p>
      ) : null}

      <div className="max-w-[760px]">
        {activeTab === "profile" ? (
          <Card className="space-y-6 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-2xl leading-none text-text">Perfil</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Cómo apareces en el workspace.
              </p>
            </div>
            <Field label="Nombre" htmlFor="profile-name">
              <Input
                id="profile-name"
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
              />
            </Field>
            <Field label="Email" htmlFor="profile-email">
              <Input
                id="profile-email"
                type="email"
                value={profileEmail}
                onChange={(event) => setProfileEmail(event.target.value)}
              />
            </Field>
            <div className="border-t border-border pt-5">
              <Button
                onClick={() =>
                  updateProfile.mutate({ name: profileName, email: profileEmail })
                }
                isLoading={updateProfile.isPending}
              >
                Guardar cambios
              </Button>
            </div>
          </Card>
        ) : null}

        {activeTab === "workspace" ? (
          <Card className="space-y-6 p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl leading-none text-text">Workspace</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Datos compartidos por el equipo.
                </p>
              </div>
              <Badge tone="info">Plan {data.workspace.plan}</Badge>
            </div>
            <Field label="Nombre" htmlFor="workspace-name">
              <Input
                id="workspace-name"
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
              />
            </Field>
            <Field label="Slug" htmlFor="workspace-slug" help="Se usa en URLs internas.">
              <Input
                id="workspace-slug"
                value={workspaceSlug}
                onChange={(event) => setWorkspaceSlug(event.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Zona horaria" htmlFor="workspace-timezone">
                <Select
                  id="workspace-timezone"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                >
                  <option value="Europe/Madrid">Europe/Madrid</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="America/New_York">America/New_York</option>
                </Select>
              </Field>
              <Field label="Idioma" htmlFor="workspace-language">
                <Select
                  id="workspace-language"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                </Select>
              </Field>
            </div>
            <div className="border-t border-border pt-5">
              <Button
                onClick={() =>
                  updateWorkspace.mutate({
                    name: workspaceName,
                    slug: workspaceSlug,
                    plan: data.workspace.plan,
                    timezone,
                    language,
                  })
                }
                isLoading={updateWorkspace.isPending}
              >
                Guardar cambios
              </Button>
            </div>
          </Card>
        ) : null}

        {activeTab === "notifications" ? (
          <Card className="space-y-6 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-2xl leading-none text-text">Notificaciones</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Elige qué avisos quieres recibir.
              </p>
            </div>
            <div className="divide-y divide-border border-y border-border">
              {(
                [
                  ["publications", "Publicaciones", "Cuando un funnel se publique."],
                  ["errors", "Errores", "Cuando una integración o publicación falle."],
                  ["weeklyDigest", "Resumen semanal", "Métricas y actividad cada lunes."],
                ] as Array<[keyof NotificationSettings, string, string]>
              ).map(([key, label, description]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start justify-between gap-4 py-4"
                >
                  <span>
                    <span className="block text-sm font-medium text-text">{label}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted">
                      {description}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={notifications[key]}
                    onChange={(event) =>
                      setNotifications((prev) => ({
                        ...prev,
                        [key]: event.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                </label>
              ))}
            </div>
            <Button
              onClick={() => updateNotifications.mutate(notifications)}
              isLoading={updateNotifications.isPending}
            >
              Guardar cambios
            </Button>
          </Card>
        ) : null}

        {activeTab === "billing" ? (
          <Card className="space-y-6 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-2xl leading-none text-text">Billing</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Gestión de plan y facturas. Placeholder del MVP.
              </p>
            </div>
            <dl className="border-y border-border py-5">
              <dt className="font-mono text-xs leading-none text-subtle">Plan actual</dt>
              <dd className="mt-2 font-display text-4xl leading-none text-text">Pro</dd>
              <dd className="mt-3 text-sm leading-relaxed text-muted">
                29 €/mes · Próxima factura 01/01/2027
              </dd>
            </dl>
            <Button variant="secondary" disabled>
              Gestionar plan (próximamente)
            </Button>
          </Card>
        ) : null}

        {activeTab === "security" ? (
          <div className="space-y-6">
            <Card className="space-y-6 p-6 sm:p-8">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl leading-none text-text">
                  <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                  Cambiar contraseña
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Usa al menos 12 caracteres que no reutilices en otros sitios.
                </p>
              </div>
              <form
                className="space-y-5"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setPasswordMessage(null);
                  setPasswordError(null);
                  if (newPassword.length < 12) {
                    setPasswordError("La nueva contraseña debe tener al menos 12 caracteres.");
                    return;
                  }
                  setPasswordSaving(true);
                  try {
                    await api.auth.changePassword(currentPassword, newPassword);
                    setCurrentPassword("");
                    setNewPassword("");
                    setPasswordMessage("Contraseña actualizada.");
                    void queryClient.invalidateQueries({ queryKey: ["settings"] });
                  } catch (cause) {
                    setPasswordError(
                      cause instanceof Error
                        ? cause.message
                        : "No pudimos actualizar la contraseña.",
                    );
                  } finally {
                    setPasswordSaving(false);
                  }
                }}
              >
                <Field label="Contraseña actual" htmlFor="current-password">
                  <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                  />
                </Field>
                <Field label="Nueva contraseña" htmlFor="new-password" help="Mínimo 12 caracteres.">
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </Field>
                <Button type="submit" variant="secondary" isLoading={passwordSaving}>
                  Actualizar contraseña
                </Button>
                {passwordMessage ? (
                  <p role="status" className="text-sm text-success">{passwordMessage}</p>
                ) : null}
                {passwordError ? (
                  <p role="alert" className="text-sm text-danger">{passwordError}</p>
                ) : null}
              </form>
            </Card>

            <Card className="space-y-6 p-6 sm:p-8">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl leading-none text-text">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  Sesiones activas
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Dispositivos con acceso a tu cuenta.
                </p>
              </div>
              <div className="divide-y divide-border border-y border-border">
                {data.sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Monitor className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm text-text">{session.device}</p>
                        <p className="mt-0.5 text-xs text-subtle">
                          {session.location} · {session.current ? "Actual" : "Sesión anterior"}
                        </p>
                      </div>
                    </div>
                    {session.current ? (
                      <Badge tone="success">Actual</Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        isLoading={sessionsSaving}
                        onClick={async () => {
                          setPasswordError(null);
                          setSessionsSaving(true);
                          try {
                            await api.auth.revokeSession(session.id);
                            setPasswordMessage("Sesión cerrada.");
                            void queryClient.invalidateQueries({ queryKey: ["settings"] });
                          } catch (cause) {
                            setPasswordError(
                              cause instanceof Error ? cause.message : "No pudimos cerrar la sesión.",
                            );
                          } finally {
                            setSessionsSaving(false);
                          }
                        }}
                      >
                        Cerrar
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                variant="danger"
                isLoading={sessionsSaving}
                onClick={async () => {
                  setPasswordError(null);
                  setSessionsSaving(true);
                  try {
                    await api.auth.revokeOtherSessions();
                    setPasswordMessage("Sesiones cerradas.");
                    void queryClient.invalidateQueries({ queryKey: ["settings"] });
                  } catch (cause) {
                    setPasswordError(
                      cause instanceof Error ? cause.message : "No pudimos cerrar las sesiones.",
                    );
                  } finally {
                    setSessionsSaving(false);
                  }
                }}
              >
                Cerrar otras sesiones
              </Button>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
