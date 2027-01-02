import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Mail, Monitor, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { api } from "@/lib/api/client";
import type { NotificationSettings } from "@/lib/api/types";
import { cn } from "@/lib/cn";

const tabs = [
  { id: "profile", label: "Perfil" },
  { id: "notifications", label: "Notificaciones" },
  { id: "billing", label: "Billing" },
  { id: "security", label: "Seguridad" },
] as const;

type TabId = (typeof tabs)[number]["id"];

type EmailFlow = "idle" | "code_sent" | "verified";

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SettingsPage() {
  const { tab } = useParams<{ tab: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refresh: refreshAuth } = useAuth();
  const activeTab = (tabs.find((item) => item.id === tab)?.id ?? "profile") as TabId;

  useEffect(() => {
    if (tab && !tabs.some((item) => item.id === tab)) {
      navigate("/settings/profile", { replace: true });
    }
  }, [tab, navigate]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["settings"],
    queryFn: api.settings.get,
  });

  const [profileName, setProfileName] = useState("");
  const [notifications, setNotifications] = useState<NotificationSettings>({
    publications: true,
    errors: true,
    weeklyDigest: false,
  });
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Cambio de correo: código al correo actual -> verificar -> nuevo correo.
  const [emailFlow, setEmailFlow] = useState<EmailFlow>("idle");
  const [emailCode, setEmailCode] = useState("");
  const [emailChangeToken, setEmailChangeToken] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState<"sending" | "verifying" | "saving" | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string>("");
  const [resendCooldown, setResendCooldown] = useState(0);

  // Cambio de contraseña: actual + nueva + repetición.
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [sessionsSaving, setSessionsSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setProfileName(data.profile.name);
    setNotifications(data.notifications);
  }, [data]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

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

  const updateNotifications = useMutation({
    mutationFn: api.settings.updateNotifications,
    onSuccess: () => onSaved("Notificaciones guardadas."),
    onError,
  });

  const resetEmailFlow = () => {
    setEmailFlow("idle");
    setEmailCode("");
    setEmailChangeToken(null);
    setNewEmail("");
    setEmailError(null);
    setEmailNotice(null);
    setSentTo("");
    setResendCooldown(0);
  };

  const requestEmailCode = async () => {
    setEmailError(null);
    setEmailNotice(null);
    setEmailBusy("sending");
    try {
      const response = await api.settings.requestEmailChangeCode();
      const destination = response.sentTo || data?.profile.email || "";
      setSentTo(destination);
      setEmailCode("");
      setEmailChangeToken(null);
      setEmailFlow("code_sent");
      setResendCooldown(response.resendAfterSeconds ?? 60);
      setEmailNotice(`Enviamos un código de 6 dígitos a ${destination}.`);
    } catch (cause) {
      setEmailError(
        cause instanceof Error ? cause.message : "No pudimos enviar el código. Intenta de nuevo.",
      );
    } finally {
      setEmailBusy(null);
    }
  };

  const verifyEmailCode = async () => {
    setEmailError(null);
    if (!/^\d{6}$/.test(emailCode.trim())) {
      setEmailError("Escribe el código de 6 dígitos que enviamos a tu correo.");
      return;
    }
    setEmailBusy("verifying");
    try {
      const response = await api.settings.verifyEmailChangeCode(emailCode.trim());
      setEmailChangeToken(response.changeToken);
      setEmailFlow("verified");
      setEmailCode("");
      setEmailNotice("Código verificado. Ahora ingresa tu nuevo correo electrónico.");
    } catch (cause) {
      setEmailError(
        cause instanceof Error ? cause.message : "No pudimos verificar el código. Intenta de nuevo.",
      );
    } finally {
      setEmailBusy(null);
    }
  };

  const saveNewEmail = async () => {
    setEmailError(null);
    const candidate = newEmail.trim().toLowerCase();
    if (!isEmail(candidate)) {
      setEmailError("Escribe un correo electrónico válido.");
      return;
    }
    if (data && candidate === data.profile.email.toLowerCase()) {
      setEmailError("El nuevo correo debe ser distinto del actual.");
      return;
    }
    if (!emailChangeToken) {
      setEmailError("Vuelve a verificar tu correo actual para continuar.");
      setEmailFlow("idle");
      return;
    }
    setEmailBusy("saving");
    try {
      await api.settings.changeEmail({ email: candidate, token: emailChangeToken });
      resetEmailFlow();
      onSaved("Correo actualizado.");
      void refreshAuth();
    } catch (cause) {
      setEmailError(
        cause instanceof Error ? cause.message : "No pudimos actualizar el correo. Intenta de nuevo.",
      );
    } finally {
      setEmailBusy(null);
    }
  };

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

  const currentEmail = data.profile.email;
  const nameDirty = profileName.trim() !== data.profile.name && profileName.trim().length > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Administra tu perfil, notificaciones, plan y seguridad."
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
          <Card className="space-y-8 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-2xl leading-none text-text">Perfil</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Tu nombre y el correo con el que accedes a Levertools.
              </p>
            </div>

            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                const name = profileName.trim();
                if (!name) return;
                updateProfile.mutate({ name });
              }}
            >
              <Field label="Nombre" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  autoComplete="name"
                />
              </Field>
              <Button type="submit" isLoading={updateProfile.isPending} disabled={!nameDirty}>
                Guardar nombre
              </Button>
            </form>

            <div className="space-y-5 border-t border-border pt-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-elevated text-primary">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-xl leading-none text-text">Correo electrónico</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Para cambiarlo, primero confirmamos que eres tú con un código enviado a tu correo actual.
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[13px] font-medium text-muted">Correo actual</p>
                <p
                  id="profile-email"
                  className="mt-2 flex min-h-10 items-center rounded-control border border-border bg-elevated px-3 text-sm font-medium text-text"
                >
                  {currentEmail}
                </p>
              </div>

              {emailError ? (
                <p role="alert" className="text-sm text-danger">{emailError}</p>
              ) : null}
              {emailNotice ? (
                <p role="status" className="text-sm text-success">{emailNotice}</p>
              ) : null}

              {emailFlow === "idle" ? (
                <Button
                  type="button"
                  variant="secondary"
                  leftIcon={<Mail className="h-4 w-4" />}
                  isLoading={emailBusy === "sending"}
                  onClick={() => void requestEmailCode()}
                >
                  Cambiar correo
                </Button>
              ) : null}

              {emailFlow === "code_sent" ? (
                <div className="space-y-4 rounded-card border border-border bg-elevated p-4 sm:p-5">
                  <Field
                    label="Código de verificación"
                    htmlFor="email-change-code"
                    help={`Escríbelo tal como llegó a ${sentTo || currentEmail}. Caduca en 10 minutos.`}
                  >
                    <Input
                      id="email-change-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      value={emailCode}
                      onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="max-w-[200px] font-mono tracking-[0.35em]"
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void verifyEmailCode()}
                      isLoading={emailBusy === "verifying"}
                      disabled={emailCode.length !== 6 || emailBusy !== null}
                    >
                      Verificar código
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void requestEmailCode()}
                      isLoading={emailBusy === "sending"}
                      disabled={resendCooldown > 0 || emailBusy !== null}
                    >
                      {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : "Reenviar código"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={resetEmailFlow}
                      disabled={emailBusy !== null}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}

              {emailFlow === "verified" ? (
                <div className="space-y-4 rounded-card border border-border bg-elevated p-4 sm:p-5">
                  <Field
                    label="Nuevo correo electrónico"
                    htmlFor="new-email"
                    help="Será el correo con el que inicies sesión a partir de ahora."
                  >
                    <Input
                      id="new-email"
                      type="email"
                      autoComplete="email"
                      placeholder="nuevo@correo.com"
                      value={newEmail}
                      onChange={(event) => setNewEmail(event.target.value)}
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void saveNewEmail()}
                      isLoading={emailBusy === "saving"}
                      disabled={!newEmail.trim() || emailBusy !== null}
                    >
                      Guardar nuevo correo
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={resetEmailFlow}
                      disabled={emailBusy !== null}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}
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
                Tu plan actual en Levertools.
              </p>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-4 border-y border-border py-5">
              <div>
                <p className="font-mono text-xs leading-none text-subtle">Plan actual</p>
                <p className="mt-2 font-display text-4xl leading-none text-primary">Gratis</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Free · Sin cobros, facturas ni métodos de pago por ahora.
                </p>
              </div>
              <Badge tone="success">Gratis</Badge>
            </div>
            <p className="text-sm leading-relaxed text-muted">
              Por el momento Levertools no tiene precios ni cobros: todo lo disponible está incluido
              en el plan gratuito.
            </p>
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
                  Escribe tu contraseña actual y tu nueva contraseña dos veces. Usa al menos 12
                  caracteres que no reutilices en otros sitios.
                </p>
              </div>
              <form
                className="space-y-5"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setPasswordMessage(null);
                  setPasswordError(null);
                  if (!currentPassword) {
                    setPasswordError("Escribe tu contraseña actual.");
                    return;
                  }
                  if (newPassword.length < 12) {
                    setPasswordError("La nueva contraseña debe tener al menos 12 caracteres.");
                    return;
                  }
                  if (newPassword === currentPassword) {
                    setPasswordError("La nueva contraseña debe ser diferente de la actual.");
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    setPasswordError("Las contraseñas nuevas no coinciden.");
                    return;
                  }
                  setPasswordSaving(true);
                  try {
                    await api.auth.changePassword(currentPassword, newPassword);
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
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
                <Field label="Repite la nueva contraseña" htmlFor="confirm-password">
                  <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </Field>
                <Button
                  type="submit"
                  variant="secondary"
                  isLoading={passwordSaving}
                  disabled={!currentPassword || !newPassword || !confirmPassword}
                >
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
