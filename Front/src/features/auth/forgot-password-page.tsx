import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api/client";
import { AuthShell } from "./auth-shell";

const schema = z.object({
  email: z.string().trim().email("Revisa el formato del correo"),
});

type Values = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const email = values.email.trim();
    try {
      await api.auth.forgotPassword(email);
      navigate("/reset-password", {
        replace: true,
        state: {
          email,
          notice:
            "Si el correo existe, te enviamos un código de 6 dígitos para restablecer tu contraseña.",
        },
      });
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "No pudimos enviar el código. Intenta de nuevo.",
      );
    }
  });

  return (
    <AuthShell
      title="Recupera tu contraseña"
      subtitle="Te enviaremos un código de 6 dígitos si el correo existe."
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Volver a iniciar sesión
        </Link>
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
        {formError ? (
          <p
            role="alert"
            className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {formError}
          </p>
        ) : null}
        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Enviar código
        </Button>
      </form>
    </AuthShell>
  );
}
