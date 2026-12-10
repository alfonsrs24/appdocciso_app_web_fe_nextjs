"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FolderKanban, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { Project } from "@/types/api";

export default function ProjectsPage() {
  const { activeOrganization, session, apiClient } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManage =
    activeOrganization?.current_user_role === "owner" ||
    activeOrganization?.current_user_role === "admin" ||
    activeOrganization?.current_user_role === "analyst";

  const loadProjects = useCallback(async () => {
    if (!activeOrganization || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listProjects(activeOrganization.id);
      setProjects(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los proyectos.");
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, session, apiClient]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrganization) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await apiClient.createProject(activeOrganization.id, {
        name,
        description: description.trim() ? description.trim() : null,
      });
      setName("");
      setDescription("");
      setNotice(`Proyecto "${res.data.name}" creado correctamente.`);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al crear el proyecto.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Proyectos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Organización activa:{" "}
            <strong>{activeOrganization?.name ?? "Sin seleccionar"}</strong>.
          </p>
        </div>
        {canManage && activeOrganization && (
          <Link
            href="/applications/new"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva aplicación objetivo
          </Link>
        )}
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
            <h2 className="text-base font-semibold text-slate-900">Nuevo proyecto</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="project-name">Nombre del proyecto</Label>
                <Input
                  id="project-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Relevamiento ERP Demo"
                />
              </div>
              <div>
                <Label htmlFor="project-desc">Descripción</Label>
                <Input
                  id="project-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Alcance funcional y técnico"
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? "Creando…" : "Crear proyecto"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Listado de proyectos</h2>
        </CardHeader>
        <CardContent>
          {!activeOrganization ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Seleccioná o creá una organización primero.
            </p>
          ) : loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Cargando proyectos…</p>
          ) : projects.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No hay proyectos creados en esta organización.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {projects.map((project) => (
                <li key={project.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <FolderKanban className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    <div>
                      <Link
                        href={`/projects/${project.id}`}
                        className="font-medium text-slate-900 hover:text-brand-600 hover:underline"
                      >
                        {project.name}
                      </Link>
                      {project.description && (
                        <p className="text-xs text-slate-500">{project.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={project.status === "active" ? "success" : "warning"}>
                      {project.status}
                    </Badge>
                    <Link
                      href={`/projects/${project.id}`}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Ver aplicaciones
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
