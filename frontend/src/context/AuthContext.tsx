import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { loginUser, registerUser } from '../api/authApi';
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUserJson,
  setStoredAuth,
  setUnauthorizedHandler,
} from '../api/client';
import type { AuthResponse, User } from '../types/api';
import { AuthContext, type AuthContextValue } from './useAuth';

function readInitialUser(): User | null {
  const token = getStoredToken();
  const rawUser = getStoredUserJson();
  if (!token || !rawUser) {
    return null;
  }
  try {
    return JSON.parse(rawUser) as User;
  } catch {
    clearStoredAuth();
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => {
    const storedUser = readInitialUser();
    return storedUser ? getStoredToken() : null;
  });
  const [user, setUser] = useState<User | null>(() => readInitialUser());

  const persistAuth = useCallback((auth: AuthResponse) => {
    setStoredAuth(auth.token, JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout]);

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const auth = await loginUser(input);
      persistAuth(auth);
      return auth;
    },
    [persistAuth],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const auth = await registerUser(input);
      persistAuth(auth);
      return auth;
    },
    [persistAuth],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
