"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { OrganizationMember, OrganizationRole } from "@/types/api";

const ROLES: OrganizationRole[] = ["owner", "admin", "analyst", "reviewer", "viewer"];

export default function MembersSettingsPage() {
  const { activeOrganization, session, apiClient } = useAuth();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrganizationRole>("analyst");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManage =
    activeOrganization?.current_user_role === "owner" ||
    activeOrganization?.current_user_role === "admin";

  const loadMembers = useCallback(async () => {
    if (!activeOrganization || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listMembers(activeOrganization.id);
      setMembers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los miembros.");
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, session, apiClient]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrganization) return;
    setError(null);
    setNotice(null);
    try {
      await apiClient.createInvitation(activeOrganization.id, { email, role });
      setEmail("");
      setNotice("Invitación registrada correctamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar la invitación.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Miembros y Roles</h1>
        <p className="mt-1 text-sm text-slate-600">
          Administración de membresías y permisos para{" "}
          <strong>{activeOrganization?.name ?? "la organización activa"}</strong>.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {canManage && activeOrganization && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Invitar miembro</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="invite-email">Correo electrónico</Label>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                />
              </div>
              <div>
                <Label htmlFor="invite-role">Rol</Label>
                <select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as OrganizationRole)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  Enviar invitación
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Miembros actuales</h2>
        </CardHeader>
        <CardContent>
          {!activeOrganization ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Seleccioná una organización para ver sus miembros.
            </p>
          ) : loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Cargando miembros…</p>
          ) : members.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No se encontraron miembros.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {members.map((member) => (
                <li key={member.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-mono text-xs text-slate-800">{member.user_id}</p>
                    <p className="text-xs text-slate-500">Estado: {member.status}</p>
                  </div>
                  <Badge variant="info">{member.role}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
