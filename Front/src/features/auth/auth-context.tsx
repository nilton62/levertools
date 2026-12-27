import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api } from "@/lib/api/client";
import type { AuthResponse, RegisterResponse, User } from "@/lib/api/types";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<RegisterResponse>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const response = await api.auth.me();
        if (cancelled) return;
        setUser(response.user);
        await api.auth.csrf().catch(() => undefined);
        if (!cancelled) setStatus("authenticated");
      } catch {
        if (!cancelled) {
          setUser(null);
          setStatus("anonymous");
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setStatus("anonymous");
      queryClient.clear();
    };
    window.addEventListener("lever:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("lever:unauthorized", handleUnauthorized);
  }, [queryClient]);

  const applyAuthResponse = useCallback(async (response: AuthResponse) => {
    setUser(response.user);
    if (!response.csrfToken) await api.auth.csrf().catch(() => undefined);
    setStatus("authenticated");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.auth.login(email, password);
      await applyAuthResponse(response);
    },
    [applyAuthResponse],
  );

  const register = useCallback(async (name: string, email: string, password: string) => {
    return api.auth.register(name, email, password);
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const response = await api.auth.verifyEmail(email, code);
      await applyAuthResponse(response);
    },
    [applyAuthResponse],
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // La sesión local se limpia igualmente.
    }
    setUser(null);
    setStatus("anonymous");
    queryClient.clear();
  }, [queryClient]);

  const refresh = useCallback(async () => {
    try {
      const response = await api.auth.me();
      setUser(response.user);
      setStatus("authenticated");
    } catch {
      // Si falla, se mantiene el usuario actual.
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, login, register, verifyEmail, logout, refresh }),
    [user, status, login, register, verifyEmail, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return context;
}
