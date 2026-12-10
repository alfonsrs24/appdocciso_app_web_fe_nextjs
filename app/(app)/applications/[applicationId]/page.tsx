"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Activity, KeyRound, Play, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type {
  Application,
  ApplicationSecretStatus,
  ConnectionTestResult,
  ExplorationRun,
} from "@/types/api";

export default function ApplicationDetailPage() {
  const params = useParams<{ applicationId: string }>();
  const router = useRouter();
  const applicationId = params.applicationId;
  const { session, apiClient } = useAuth();

  const [application, setApplication] = useState<Application | null>(null);
  const [secretStatus, setSecretStatus] = useState<ApplicationSecretStatus | null>(null);
  const [runs, setRuns] = useState<ExplorationRun[]>([]);
  const [probeResult, setProbeResult] = useState<ConnectionTestResult | null>(null);

  // Ephemeral form fields — NEVER persisted to localStorage, sessionStorage, or global state (Doc 14).
  const [targetUsername, setTargetUsername] = useState("");
  const [targetPassword, setTargetPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [savingSecret, setSavingSecret] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [startingRun, setStartingRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!applicationId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [appRes, runsRes] = await Promise.all([
        apiClient.getApplication(applicationId),
        apiClient.listRuns(applicationId),
      ]);
      setApplication(appRes.data);
      setRuns(runsRes.data);
      try {
        const secRes = await apiClient.getApplicationSecretStatus(applicationId);
        setSecretStatus(secRes.data);
      } catch {
        setSecretStatus(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la aplicación.");
    } finally {
      setLoading(false);
    }
  }, [applicationId, session, apiClient]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveSecret(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingSecret(true);
    try {
      const res = await apiClient.putApplicationSecret(applicationId, {
        username: targetUsername,
        password: targetPassword,
      });
      // Immediately clear sensitive inputs from component memory.
      setTargetUsername("");
      setTargetPassword("");
      setSecretStatus(res.data);
      setNotice("Credencial cifrada y almacenada en el vault (AES-256-GCM).");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la credencial.");
    } finally {
      setSavingSecret(false);
    }
  }

  async function handleDeleteSecret() {
    setError(null);
    setNotice(null);
    try {
      await apiClient.deleteApplicationSecret(applicationId);
      setSecretStatus({
        configured: false,
        secret_kind: "login_credential",
        key_version: null,
        created_at: null,
        rotated_at: null,
      });
      setNotice("Credencial revocada y eliminada del vault.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la credencial.");
    }
  }

  async function handleConnectionTest() {
    setError(null);
    setNotice(null);
    setTestingConn(true);
    try {
      const res = await apiClient.testApplicationConnection(applicationId, true);
      setProbeResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo ejecutar la prueba de conexión.");
    } finally {
      setTestingConn(false);
    }
  }

  async function handleStartRun() {
    if (!application) return;
    setError(null);
    setStartingRun(true);
    try {
      const res = await apiClient.createRun(applicationId, {
        mode: application.default_mode,
        depth: application.default_depth,
      });
      router.push(`/runs/${res.data.run_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo encolar la exploración.");
    } finally {
      setStartingRun(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={application ? `/projects/${application.project_id}` : "/projects"}
            className="text-xs text-brand-600 hover:underline"
          >
            ← Volver al proyecto
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {application?.name ?? "Aplicación objetivo"}
          </h1>
          {application && (
            <p className="mt-1 font-mono text-xs text-slate-600">{application.start_url}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleConnectionTest} disabled={!application || testingConn}>
            <Activity className="mr-2 h-4 w-4" aria-hidden="true" />
            {testingConn ? "Probando conexión…" : "Probar conectividad y SSRF"}
          </Button>
          <Button onClick={handleStartRun} disabled={!application || startingRun}>
            <Play className="mr-2 h-4 w-4" aria-hidden="true" />
            {startingRun ? "Encolando…" : "Iniciar exploración segura"}
          </Button>
        </div>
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

      {probeResult && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Resultado de prueba de conexión</h2>
            <Badge variant={probeResult.reachable ? "success" : "danger"}>
              {probeResult.reachable ? "Alcanzable" : probeResult.error_code ?? "Error"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-slate-700">
            <p>{probeResult.message}</p>
            <p className="font-mono text-xs text-slate-500">
              URL verificada: {probeResult.checked_url} → Final: {probeResult.final_url ?? "—"} (
              HTTP {probeResult.status_code ?? "—"}, redirects: {probeResult.redirect_count})
            </p>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Cargando configuración…</p>
      ) : (
        application && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">Alcance autorizado</h2>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <span className="font-medium text-slate-700">Orígenes permitidos:</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {application.allowed_origins.map((origin) => (
                      <Badge key={origin} variant="info" className="font-mono">
                        {origin}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="neutral">Auth: {application.authentication_type}</Badge>
                  <Badge variant="neutral">Modo: {application.default_mode}</Badge>
                  <Badge variant="neutral">Profundidad: {application.default_depth}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Autorización confirmada:{" "}
                  {application.authorization_confirmed_at
                    ? new Date(application.authorization_confirmed_at).toLocaleString()
                    : "Pendiente"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">Vault de credenciales</h2>
                </div>
                <Badge variant={secretStatus?.configured ? "success" : "warning"}>
                  {secretStatus?.configured ? "Configurada" : "No configurada"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-slate-600">
                  Las credenciales se transmiten por HTTPS y se cifran con AES-256-GCM en el
                  backend. La interfaz nunca muestra valores almacenados ni los guarda en
                  localStorage/sessionStorage.
                </p>

                {secretStatus?.configured && (
                  <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <div>
                      <p>
                        Versión de clave: <strong>{secretStatus.key_version}</strong>
                      </p>
                      <p className="text-slate-500">
                        {secretStatus.rotated_at
                          ? `Última rotación: ${new Date(secretStatus.rotated_at).toLocaleString()}`
                          : secretStatus.created_at
                            ? `Creada: ${new Date(secretStatus.created_at).toLocaleString()}`
                            : ""}
                      </p>
                    </div>
                    <Button variant="danger" size="sm" onClick={handleDeleteSecret}>
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Revocar
                    </Button>
                  </div>
                )}

                <form onSubmit={handleSaveSecret} className="space-y-3">
                  <div>
                    <Label htmlFor="vault-user">Usuario de la aplicación objetivo</Label>
                    <Input
                      id="vault-user"
                      autoComplete="off"
                      required
                      value={targetUsername}
                      onChange={(e) => setTargetUsername(e.target.value)}
                      placeholder="demo_user"
                    />
                  </div>
                  <div>
                    <Label htmlFor="vault-pass">Contraseña de la aplicación objetivo</Label>
                    <Input
                      id="vault-pass"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={targetPassword}
                      onChange={(e) => setTargetPassword(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={savingSecret} className="w-full">
                    {savingSecret
                      ? "Cifrando y guardando…"
                      : secretStatus?.configured
                        ? "Rotar credencial"
                        : "Guardar credencial cifrada"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )
      )}

      {application && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Ejecuciones recientes</h2>
          </CardHeader>
          <CardContent>
            {runs.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                Aún no se han ejecutado exploraciones para esta aplicación.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {runs.map((run) => (
                  <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link
                        href={`/runs/${run.id}`}
                        className="font-mono text-xs font-medium text-brand-600 hover:underline"
                      >
                        {run.id}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {new Date(run.created_at).toLocaleString()} · {run.mode} / {run.depth}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          run.status === "completed"
                            ? "success"
                            : run.status === "failed"
                              ? "danger"
                              : run.status === "cancelled" || run.status === "cancel_requested"
                                ? "warning"
                                : "info"
                        }
                      >
                        {run.status}
                      </Badge>
                      <Link
                        href={`/runs/${run.id}`}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ver estado
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
