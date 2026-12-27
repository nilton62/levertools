import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { AuthShell } from "./auth-shell";
import { useAuth } from "./auth-context";
import { safeInternalPath } from "./auth-navigation";

const loginSchema = z.object({
  email: z.string().email("Revisa el formato del correo"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const from = (location.state as { from?: { pathname?: string } } | null)?.from
    ?.pathname;
  const destination = safeInternalPath(from);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values.email, values.password);
      navigate(destination, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === "email_not_verified") {
        navigate("/verify-email", {
          replace: true,
          state: {
            email: values.email,
            notice:
              "Tu correo aún no está verificado. Introduce el código que te enviamos.",
            from: destination,
          },
        });
        return;
      }
      setFormError(
        error instanceof ApiError
          ? error.message
          : "No pudimos iniciar sesión. Intenta de nuevo.",
      );
    }
  });

  const fillDemo = () => {
    setValue("email", "ana@levertools.test", { shouldValidate: true });
    setValue("password", "lever12345678", { shouldValidate: true });
  };

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <AuthShell
      title="Inicia sesión"
      subtitle="Vuelve a tus funnels y sigue construyendo."
      footer={
        <>
          ¿Aún no tienes cuenta?{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Crear cuenta
          </Link>
        </>
      }
    >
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
          label="Contraseña"
          htmlFor="password"
          error={errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Tu contraseña"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
        </Field>

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2 text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border bg-surface-solid accent-primary"
            />
            Recordarme
          </label>
          <Link to="/forgot-password" className="text-primary hover:underline">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        {formError ? (
          <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        ) : null}

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Entrar
        </Button>

        <button
          type="button"
          onClick={fillDemo}
          className="w-full text-xs text-subtle underline-offset-4 hover:text-muted hover:underline"
        >
          Usar credenciales demo
        </button>
      </form>
    </AuthShell>
  );
}
