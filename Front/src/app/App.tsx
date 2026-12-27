import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ForgotPasswordPage } from "@/features/auth/forgot-password-page";
import { LoginPage } from "@/features/auth/login-page";
import { ProtectedRoute } from "@/features/auth/protected-route";
import { RegisterPage } from "@/features/auth/register-page";
import { ResetPasswordPage } from "@/features/auth/reset-password-page";
import { VerifyEmailPage } from "@/features/auth/verify-email-page";
import { BuilderPage } from "@/features/builder/builder-page";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { DomainsPage } from "@/features/domains/domains-page";
import { FunnelsPage } from "@/features/funnels/funnels-page";
import { IntegrationsPage } from "@/features/integrations/integrations-page";
import { SettingsPage } from "@/features/settings/settings-page";
import { Providers } from "./providers";

function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-md">
        <p className="font-display text-[clamp(6rem,22vw,10rem)] leading-[0.8] tracking-[-0.04em] text-primary">
          404
        </p>
        <h1 className="mt-8 font-display text-4xl leading-tight tracking-[-0.03em] text-text">
          Página no encontrada
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          La ruta que buscas no existe o cambió de lugar.
        </p>
        <Link to="/dashboard" className="mt-8 inline-block">
          <Button rightIcon={<span aria-hidden="true">→</span>}>
            Volver al dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/funnels" element={<FunnelsPage />} />
              <Route path="/domains" element={<DomainsPage />} />
              <Route path="/integrations" element={<IntegrationsPage />} />
              <Route path="/settings" element={<Navigate to="/settings/profile" replace />} />
              <Route path="/settings/:tab" element={<SettingsPage />} />
            </Route>
            <Route path="/funnels/:id/builder" element={<BuilderPage />} />
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
