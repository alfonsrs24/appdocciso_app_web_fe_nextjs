"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { AuthenticationType, Project, RunDepth, RunMode } from "@/types/api";

function NewApplicationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeOrganization, session, apiClient } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState(searchParams.get("projectId") ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startUrl, setStartUrl] = useState("https://");
  const [allowedOriginsRaw, setAllowedOriginsRaw] = useState("");
  const [authType, setAuthType] = useState<AuthenticationType>("form");
  const [loginUrl, setLoginUrl] = useState("");
  const [defaultMode, setDefaultMode] = useState<RunMode>("capture");
  const [defaultDepth, setDefaultDepth] = useState<RunDepth>("complete");
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrganization || !session) return;
    apiClient
      .listProjects(activeOrganization.id)
      .then((res) => {
        setProjects(res.data);
        setProjectId((prev) => prev || res.data[0]?.id || "");
      })
      .catch(() => {});
  }, [activeOrganization, session, apiClient]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!projectId) {
      setError("Seleccioná un proyecto antes de registrar la aplicación.");
      return;
    }
    setSubmitting(true);
    try {
      const allowedOrigins = allowedOriginsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiClient.createApplication(projectId, {
        name,
        description: description.trim() ? description.trim() : null,
        start_url: startUrl.trim(),
        allowed_origins: allowedOrigins,
        authentication_type: authType,
        auth_config: loginUrl.trim() ? { login_url: loginUrl.trim() } : {},
        default_mode: defaultMode,
        default_depth: defaultDepth,
        authorization_confirmed: authorizationConfirmed,
      });
      router.push(`/applications/${res.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la aplicación.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/projects" className="text-xs text-brand-600 hover:underline">
          ← Volver a proyectos
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Registrar aplicación objetivo
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Solo se permiten aplicaciones web HTTPS explícitamente autorizadas. Las direcciones
          privadas o internas se bloquean mediante protección anti-SSRF.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Configuración inicial</h2>
        </CardHeader>
        <CardContent>
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="app-project">Proyecto</Label>
                <select
                  id="app-project"
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Seleccioná un proyecto</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="app-name">Nombre de la aplicación</Label>
                <Input
                  id="app-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Demo ERP Clientes"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="app-start-url">URL inicial (HTTPS obligatorio)</Label>
              <Input
                id="app-start-url"
                type="url"
                required
                value={startUrl}
                onChange={(e) => setStartUrl(e.target.value)}
                placeholder="https://demo.empresa.com/login"
              />
            </div>

            <div>
              <Label htmlFor="app-origins">
                Orígenes adicionales permitidos (separados por coma, opcional)
              </Label>
              <Input
                id="app-origins"
                value={allowedOriginsRaw}
                onChange={(e) => setAllowedOriginsRaw(e.target.value)}
                placeholder="https://app.empresa.com, https://portal.empresa.com"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="app-auth-type">Autenticación objetivo</Label>
                <select
                  id="app-auth-type"
                  value={authType}
                  onChange={(e) => setAuthType(e.target.value as AuthenticationType)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="form">Formulario (usuario/contraseña)</option>
                  <option value="none">Sin autenticación</option>
                  <option value="manual_assisted">Asistida manualmente</option>
                </select>
              </div>
              <div>
                <Label htmlFor="app-mode">Modo por defecto</Label>
                <select
                  id="app-mode"
                  value={defaultMode}
                  onChange={(e) => setDefaultMode(e.target.value as RunMode)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="capture">Capture</option>
                  <option value="functional">Functional</option>
                  <option value="full_audit">Full Audit</option>
                </select>
              </div>
              <div>
                <Label htmlFor="app-depth">Profundidad por defecto</Label>
                <select
                  id="app-depth"
                  value={defaultDepth}
                  onChange={(e) => setDefaultDepth(e.target.value as RunDepth)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="basic">Basic</option>
                  <option value="complete">Complete</option>
                  <option value="exhaustive">Exhaustive</option>
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="app-login-url">URL de login (opcional, dentro del origen permitido)</Label>
              <Input
                id="app-login-url"
                type="url"
                value={loginUrl}
                onChange={(e) => setLoginUrl(e.target.value)}
                placeholder="https://demo.empresa.com/login"
              />
            </div>

            <div>
              <Label htmlFor="app-desc">Descripción</Label>
              <Input
                id="app-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notas sobre el entorno demo y alcance autorizado"
              />
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-start gap-3 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={authorizationConfirmed}
                  onChange={(e) => setAuthorizationConfirmed(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  <strong>Declaración obligatoria (BR-004):</strong> confirmo que cuento con
                  autorización explícita del propietario o responsable para explorar y documentar
                  esta aplicación web en modo seguro.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-3">
              <Link
                href="/projects"
                className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </Link>
              <Button type="submit" disabled={!session || submitting}>
                {submitting ? "Registrando…" : "Registrar aplicación"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function NewApplicationPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Cargando…</div>}>
      <NewApplicationForm />
    </Suspense>
  );
}
