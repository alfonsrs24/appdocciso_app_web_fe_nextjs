"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";

export default function OrganizationsPage() {
  const { me, session, apiClient, refreshMe, setActiveOrganizationId } = useAuth();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await apiClient.createOrganization({
        name,
        slug: slug.trim() ? slug.trim() : null,
      });
      setName("");
      setSlug("");
      setSuccess(`Organización "${res.data.name}" creada correctamente.`);
      await refreshMe();
      setActiveOrganizationId(res.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la organización.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Organizaciones</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cada organización aísla estrictamente proyectos, aplicaciones, ejecuciones, evidencias y
          documentos.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Nueva organización</h2>
        </CardHeader>
        <CardContent>
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {success}
            </div>
          )}
          <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="org-name">Nombre</Label>
              <Input
                id="org-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Consulting"
              />
            </div>
            <div>
              <Label htmlFor="org-slug">Slug (opcional)</Label>
              <Input
                id="org-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="acme-consulting"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={!session || submitting} className="w-full">
                {submitting ? "Creando…" : "Crear organización"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Tus organizaciones</h2>
        </CardHeader>
        <CardContent>
          {!me?.organizations.length ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Aún no pertenecés a ninguna organización.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {me.organizations.map((org) => (
                <li key={org.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-slate-900">{org.name}</p>
                    <p className="text-xs text-slate-500">/{org.slug}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="info">{org.current_user_role ?? "member"}</Badge>
                    <Badge variant={org.status === "active" ? "success" : "warning"}>
                      {org.status}
                    </Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveOrganizationId(org.id)}
                    >
                      Seleccionar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
