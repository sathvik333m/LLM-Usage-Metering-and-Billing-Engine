import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import { authApi } from "../api/services";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async (signal) => {
    let cancelled = false;
    try {
      const data = await authApi.me(signal);
      if (signal?.aborted) {
        cancelled = true;
        return null;
      }
      setSession(data);
      return data;
    } catch (err) {
      if (axios.isCancel(err) || signal?.aborted || err?.name === "CanceledError") {
        cancelled = true;
        return null;
      }
      setSession(null);
      return null;
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshSession(controller.signal);
    return () => controller.abort();
  }, [refreshSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setSession(null);
      setLoading(false);
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, []);

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setSession(data);
    return data;
  };

  const login = async (payload) => {
    const data = await authApi.login(payload);
    setSession(data);
    return data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setSession(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user || null,
        tenant: session?.tenant || null,
        subscription: session?.subscription || null,
        plan: session?.plan || null,
        isAuthenticated: Boolean(session?.user),
        loading,
        register,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
