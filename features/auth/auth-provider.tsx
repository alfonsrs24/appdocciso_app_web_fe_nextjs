"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { AppDocApiClient } from "@/lib/api/client";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { MePayload, Organization } from "@/types/api";

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  me: MePayload | null;
  activeOrganization: Organization | null;
  setActiveOrganizationId: (orgId: string) => void;
  apiClient: AppDocApiClient;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<MePayload | null>(null);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiClient = useMemo(
    () =>
      new AppDocApiClient({
        getAccessToken: async () => {
          const supabase = getSupabaseBrowserClient();
          if (!supabase) return null;
          const { data } = await supabase.auth.getSession();
          return data.session?.access_token ?? null;
        },
      }),
    []
  );

  const refreshMe = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.getMe();
      setMe(res.data);
      setActiveOrgId((prev) => {
        if (prev && res.data.organizations.some((o) => o.id === prev)) {
          return prev;
        }
        return res.data.organizations[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load account context.");
    }
  }, [apiClient]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session) {
        await refreshMe();
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        await refreshMe();
      } else {
        setMe(null);
        setActiveOrgId(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [refreshMe]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setMe(null);
    setActiveOrgId(null);
  }, []);

  const activeOrganization = useMemo(() => {
    if (!me?.organizations.length) return null;
    return me.organizations.find((o) => o.id === activeOrgId) ?? me.organizations[0] ?? null;
  }, [me, activeOrgId]);

  const value: AuthContextValue = {
    configured,
    loading,
    session,
    me,
    activeOrganization,
    setActiveOrganizationId: setActiveOrgId,
    apiClient,
    refreshMe,
    signOut,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
