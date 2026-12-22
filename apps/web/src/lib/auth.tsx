import { useQueryClient } from '@tanstack/react-query';
import type { LoginInput, MeDto, RegisterInput } from '@penny/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshAccessToken, tokenStore } from './api';

interface AuthState {
  user: MeDto | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeDto | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  const reload = useCallback(async () => {
    setUser(tokenStore.get() ? await api.get<MeDto>('/users/me').catch(() => null) : null);
  }, []);

  // При старті відновлюємо сесію з httpOnly refresh-cookie
  useEffect(() => {
    tokenStore.onLost(() => setUser(null));
    refreshAccessToken()
      .then(reload)
      .finally(() => setLoading(false));
  }, [reload]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      reload,
      login: async (input) => {
        const r = await api.post<{ accessToken: string }>('/auth/login', input);
        tokenStore.set(r.accessToken);
        await reload();
        qc.invalidateQueries();
      },
      register: async (input) => {
        const r = await api.post<{ accessToken: string }>('/auth/register', input);
        tokenStore.set(r.accessToken);
        await reload();
        qc.invalidateQueries();
      },
      logout: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        tokenStore.set(null);
        setUser(null);
        qc.clear();
      },
    }),
    [user, loading, reload, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
