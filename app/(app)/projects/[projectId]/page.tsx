"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Globe, KeyRound, Plus } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { Application, Project } from "@/types/api";

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const { session, apiClient } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!projectId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [projRes, appsRes] = await Promise.all([
        apiClient.getProject(projectId),
        apiClient.listApplications(projectId),
      ]);
      setProject(projRes.data);
      setApplications(appsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar el proyecto.");
    } finally {
      setLoading(false);
    }
  }, [projectId, session, apiClient]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/projects" className="text-xs text-brand-600 hover:underline">
            ← Volver a proyectos
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {project?.name ?? "Detalle del proyecto"}
          </h1>
          {project?.description && (
            <p className="mt-1 text-sm text-slate-600">{project.description}</p>
          )}
        </div>
        <Link
          href={`/applications/new?projectId=${encodeURIComponent(projectId)}`}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Registrar aplicación
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Aplicaciones objetivo</h2>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Cargando aplicaciones…</p>
          ) : applications.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Este proyecto todavía no tiene aplicaciones registradas.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {applications.map((app) => (
                <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <Link
                      href={`/applications/${app.id}`}
                      className="flex items-center gap-2 font-medium text-slate-900 hover:text-brand-600 hover:underline"
                    >
                      <Globe className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      {app.name}
                    </Link>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{app.start_url}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="info">{app.default_mode}</Badge>
                    <Badge variant="neutral">{app.default_depth}</Badge>
                    <Badge variant={app.has_secret ? "success" : "warning"}>
                      <KeyRound className="mr-1 h-3 w-3" aria-hidden="true" />
                      {app.has_secret ? "Credencial en vault" : "Sin credencial"}
                    </Badge>
                    <Link
                      href={`/applications/${app.id}`}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Configurar
                    </Link>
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
