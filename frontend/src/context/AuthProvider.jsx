import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import api, { tokens } from "../api/client";
import { AuthContext } from "./auth-context";

export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  // If a token is stored, we are "loading" until /auth/me/ answers.
  const [loading, setLoading] = useState(() => Boolean(tokens.access));

  // On page load: restore the session from the stored token.
  useEffect(() => {
    if (!tokens.access) return;
    let cancelled = false;
    api
      .get("/auth/me/")
      .then(({ data }) => {
        if (!cancelled) setUser(data);
      })
      .catch((error) => {
        // 401 = session over. Other errors (server down) keep the tokens for later.
        if (error.response?.status === 401) tokens.clear();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // The axios client fires this when the refresh token is no longer valid.
  useEffect(() => {
    const onLogout = () => {
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, [queryClient]);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post(
        "/auth/token/",
        { email: email.trim().toLowerCase(), password },
        { skipAuth: true },
      );
      tokens.save(data);
      const me = await api.get("/auth/me/");
      queryClient.clear(); // never show the previous user's cached data
      setUser(me.data);
      return me.data;
    },
    [queryClient],
  );

  const signup = useCallback(
    async (payload) => {
      await api.post("/auth/register/", payload, { skipAuth: true });
      return login(payload.email, payload.password);
    },
    [login],
  );

  const logout = useCallback(() => {
    const refresh = tokens.refresh;
    tokens.clear();
    setUser(null);
    queryClient.clear();
    // Revoke the refresh token on the server too, so a copied token stops working.
    // Fire-and-forget: the user is logged out locally even if this request fails.
    if (refresh) api.post("/auth/logout/", { refresh }, { skipAuth: true }).catch(() => {});
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get("/auth/me/");
    setUser(data);
    return data;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, signup, logout, refreshUser }),
    [user, loading, login, signup, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
