import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api/client";
import { AuthShell } from "./auth-shell";
import { useAuth } from "./auth-context";
import { useResendCooldown } from "./use-resend-cooldown";

const schema = z
  .object({
    email: z.string().trim().email("Revisa el formato del correo"),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Escribe el código de 6 dígitos"),
    password: z.string().min(12, "Usa al menos 12 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

type Values = z.infer<typeof schema>;

type ResetLocationState = {
  email?: string;
  notice?: string;
};

export function ResetPasswordPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as ResetLocationState | null) ?? null;
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const { remaining, start } = useResendCooldown(0);

  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: state?.email ?? "",
      code: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setResendFeedback(null);
    try {
      await api.auth.resetPassword(
        values.email.trim(),
        values.code.trim(),
        values.password,
      );
      if (user) await logout();
      setDone(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "No pudimos actualizar la contraseña. Intenta de nuevo.",
      );
    }
  });

  const handleResend = async () => {
    setFormError(null);
    setResendFeedback(null);
    const emailValid = await trigger("email");
    if (!emailValid) return;
    const email = getValues("email").trim();
    setIsResending(true);
    try {
      await api.auth.forgotPassword(email);
      start(60);
      setResendFeedback({
        tone: "success",
        message:
          "Si el correo existe, te enviamos un nuevo código de 6 dígitos.",
      });
    } catch (error) {
      setResendFeedback({
        tone: "error",
        message:
          error instanceof ApiError
            ? error.message
            : "No pudimos reenviar el código. Intenta de nuevo.",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthShell
      title="Nueva contraseña"
      subtitle="Introduce el código que enviamos a tu correo y elige una contraseña segura."
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Volver a iniciar sesión
        </Link>
      }
    >
      {done ? (
        <div className="space-y-5">
          <div
            role="status"
            className="rounded-control border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
          >
            Contraseña actualizada. Ya puedes iniciar sesión.
          </div>
          <Button
            type="button"
            className="w-full"
            onClick={() => navigate("/login", { replace: true })}
          >
            Iniciar sesión
          </Button>
        </div>
      ) : (
        <>
          {state?.notice ? (
            <p
              role="status"
              className="mb-5 rounded-control border border-border bg-elevated px-4 py-3 text-sm leading-relaxed text-muted"
            >
              {state.notice}
            </p>
          ) : null}

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="tu@email.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
              />
            </Field>

            <Field
              label="Código de recuperación"
              htmlFor="code"
              help="Revisa tu correo; el código vence en 15 minutos."
              error={errors.code?.message}
            >
              <Input
                id="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                className="text-center font-mono text-base tracking-[0.28em] tabular-nums"
                aria-invalid={Boolean(errors.code)}
                aria-describedby={
                  errors.code ? "code-error" : "code-help"
                }
                {...register("code")}
              />
            </Field>

            <Field
              label="Contraseña"
              htmlFor="password"
              help="Mínimo 12 caracteres."
              error={errors.password?.message}
            >
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder="Nueva contraseña"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : "password-help"
                }
                {...register("password")}
              />
            </Field>

            <Field
              label="Confirmar contraseña"
              htmlFor="confirmPassword"
              error={errors.confirmPassword?.message}
            >
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repite la contraseña"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? "confirmPassword-error" : undefined
                }
                {...register("confirmPassword")}
              />
            </Field>

            {formError ? (
              <p
                role="alert"
                className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                {formError}
              </p>
            ) : null}

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Actualizar contraseña
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleResend()}
              isLoading={isResending}
              disabled={remaining > 0}
            >
              {remaining > 0 ? `Reenviar en ${remaining}s` : "Reenviar código"}
            </Button>
            <span className="font-mono text-xs tabular text-subtle">
              Código de 6 dígitos
            </span>
          </div>

          {resendFeedback ? (
            <p
              role={resendFeedback.tone === "error" ? "alert" : "status"}
              className={
                resendFeedback.tone === "error"
                  ? "mt-4 rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                  : "mt-4 rounded-control border border-success/30 bg-success/10 px-3 py-2 text-sm text-success"
              }
            >
              {resendFeedback.message}
            </p>
          ) : null}
        </>
      )}
    </AuthShell>
  );
}
