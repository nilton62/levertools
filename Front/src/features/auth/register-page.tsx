import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { AuthShell } from "./auth-shell";
import { useAuth } from "./auth-context";

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre"),
    email: z.string().email("Revisa el formato del correo"),
    password: z.string().min(12, "Usa al menos 12 caracteres"),
    confirmPassword: z.string(),
    terms: z.boolean().refine((value) => value, "Debes aceptar los términos"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden",
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: createAccount, user } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await createAccount(values.name, values.email, values.password);
      navigate("/verify-email", {
        replace: true,
        state: {
          email: result.email,
          expiresInSeconds: result.expiresInSeconds,
          resendAfterSeconds: result.resendAfterSeconds,
          notice: "Te enviamos un código de 6 dígitos a tu correo.",
        },
      });
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "No pudimos crear tu cuenta. Intenta de nuevo.",
      );
    }
  });

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Empieza a construir tu primer funnel."
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Iniciar sesión
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Nombre" htmlFor="name" error={errors.name?.message}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Ana Torres"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </Field>

        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="tu@email.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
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
            placeholder="Crea una contraseña"
            aria-invalid={Boolean(errors.password)}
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
            {...register("confirmPassword")}
          />
        </Field>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-border bg-surface-solid accent-primary"
              {...register("terms")}
            />
            <span>
              Acepto los términos y la política de privacidad.
            </span>
          </label>
          {errors.terms ? (
            <p role="alert" className="text-xs text-danger">
              {errors.terms.message}
            </p>
          ) : null}
        </div>

        {formError ? (
          <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        ) : null}

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Crear cuenta
        </Button>
      </form>
    </AuthShell>
  );
}
