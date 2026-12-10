"use client";

import Link from "next/link";
import { Building2, ShieldCheck, Users } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";

export default function DashboardPage() {
  const { me, activeOrganization, session, error } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Panel de Control</h1>
        <p className="mt-1 text-sm text-slate-600">
          Fundación multi-tenant de AppDoc AI (Fase 1): identidad Supabase Auth, organizaciones y
          control de acceso basado en roles.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Estado de sesión</span>
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={session ? "success" : "warning"}>
                {session ? "Autenticado" : "Sin sesión"}
              </Badge>
            </div>
            <p className="mt-2 truncate text-xs text-slate-500">
              {me?.email ?? "Iniciá sesión para consultar el backend /api/v1"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Organización activa</span>
            <Building2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold text-slate-900">
              {activeOrganization?.name ?? "Ninguna"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Rol:{" "}
              <span className="font-medium uppercase">
                {activeOrganization?.current_user_role ?? "—"}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Organizaciones</span>
            <Users className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-slate-900">
              {me?.organizations.length ?? 0}
            </p>
            <Link
              href="/organizations"
              className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline"
            >
              Administrar organizaciones →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
