import { useCallback, useEffect, useMemo, useState, useContext } from 'react';
import * as authApi from '../services/authApi';
import { clearSession, isSessionExpired, readSession, writeSession } from '../services/tokenStore';
import { AuthContext } from './authStore';

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}

function initialSession() {
  const stored = readSession();
  if (!stored) return null;
  if (isSessionExpired(stored)) {
    clearSession();
    return null;
  }
  return stored;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initialSession);
  const [bootstrapping, setBootstrapping] = useState(() => Boolean(initialSession()?.token));
  const [sessionExpired, setSessionExpired] = useState(false);

  const persist = useCallback((nextSession) => {
    setSession(nextSession);
    if (nextSession) writeSession(nextSession);
    else clearSession();
  }, []);

  const login = useCallback(
    async (identifier, password) => {
      const data = await authApi.login({ identifier, password });
      const nextSession = {
        token: data.token,
        expiresAt: data.expiresAt,
        user: data.user,
      };
      persist(nextSession);
      setSessionExpired(false);
      return data.user;
    },
    [persist]
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      const nextSession = {
        token: data.token,
        expiresAt: data.expiresAt,
        user: data.user,
      };
      persist(nextSession);
      setSessionExpired(false);
      return data.user;
    },
    [persist]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // A revoked or expired token is already signed out locally.
    }
    persist(null);
  }, [persist]);

  const updateUser = useCallback((user) => {
    setSession((current) => {
      if (!current) return current;
      const nextSession = { ...current, user };
      writeSession(nextSession);
      return nextSession;
    });
  }, []);

  const applyTokenSession = useCallback(
    (data) => {
      const nextSession = {
        token: data.token,
        expiresAt: data.expiresAt,
        user: data.user,
      };
      persist(nextSession);
    },
    [persist]
  );

  useEffect(() => {
    const handleUnauthorized = () => {
      persist(null);
      setSessionExpired(true);
    };
    window.addEventListener('inu:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('inu:unauthorized', handleUnauthorized);
  }, [persist]);

  useEffect(() => {
    const current = readSession();
    if (!current?.token) {
      return undefined;
    }

    let active = true;

    authApi
      .me()
      .then((user) => {
        if (!active) return;
        const nextSession = { ...current, user };
        writeSession(nextSession);
        setSession(nextSession);
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status === 401) {
          persist(null);
          setSessionExpired(true);
        }
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });

    return () => {
      active = false;
    };
  }, [persist]);

  const value = useMemo(() => {
    const user = session?.user ?? null;
    const role = user?.roleName ?? null;
    return {
      session,
      user,
      role,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token),
      bootstrapping,
      sessionExpired,
      login,
      register,
      logout,
      updateUser,
      applyTokenSession,
      hasRole: (...roles) => Boolean(role && roles.flat().includes(role)),
    };
  }, [
    session,
    bootstrapping,
    sessionExpired,
    login,
    register,
    logout,
    updateUser,
    applyTokenSession,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}