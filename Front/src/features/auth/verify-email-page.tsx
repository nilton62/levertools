import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api/client";
import { AuthShell } from "./auth-shell";
import { useAuth } from "./auth-context";
import { safeInternalPath } from "./auth-navigation";
import { useResendCooldown } from "./use-resend-cooldown";

const verifySchema = z.object({
  email: z.string().trim().email("Revisa el formato del correo"),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Escribe el código de 6 dígitos"),
});

type VerifyValues = z.infer<typeof verifySchema>;

type VerifyLocationState = {
  email?: string;
  notice?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  from?: string;
};

export function VerifyEmailPage() {
  const { verifyEmail, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as VerifyLocationState | null) ?? null;
  const [formError, setFormError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const initialCooldown =
    typeof state?.resendAfterSeconds === "number"
      ? Math.min(60, Math.max(0, Math.floor(state.resendAfterSeconds)))
      : 0;
  const { remaining, start } = useResendCooldown(initialCooldown);
  const expiresInMinutes = Math.max(
    1,
    Math.round((state?.expiresInSeconds ?? 600) / 60),
  );
  const destination = safeInternalPath(state?.from);

  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<VerifyValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      email: state?.email ?? "",
      code: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setResendFeedback(null);
    try {
      await verifyEmail(values.email.trim(), values.code);
      navigate(destination, { replace: true });
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "No pudimos verificar tu correo. Intenta de nuevo.",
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
      await api.auth.resendVerification(email);
      start(60);
      setResendFeedback({
        tone: "success",
        message:
          "Si el correo está pendiente de verificación, te enviamos un nuevo código.",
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

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <AuthShell
      title="Verifica tu correo"
      subtitle="Introduce el código de 6 dígitos que enviamos a tu correo."
      footer={
        <>
          ¿Ya verificaste tu correo?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Iniciar sesión
          </Link>
        </>
      }
    >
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
          label="Código de verificación"
          htmlFor="code"
          help={`El código vence en ${expiresInMinutes} minutos.`}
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

        {formError ? (
          <p
            role="alert"
            className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {formError}
          </p>
        ) : null}

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Verificar correo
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
    </AuthShell>
  );
}
