"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, StopCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { FindingsPanel } from "@/features/analysis/findings-panel";
import { useAuth } from "@/features/auth/auth-provider";
import { RunDocumentsPanel } from "@/features/documents/run-documents-panel";
import type { ExplorationRun, RunEvent, RunStatus } from "@/types/api";

const TERMINAL_STATUSES: ReadonlySet<RunStatus> = new Set([
  "completed",
  "partially_completed",
  "failed",
  "cancelled",
]);

function formatDuration(startedAt: string | null, finishedAt: string | null): string {
  if (!startedAt) return "No iniciada";
  const startMs = new Date(startedAt).getTime();
  const endMs = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  const diffSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default function RunDetailPage() {
  const params = useParams<{ runId: string }>();
  const runId = params.runId;
  const { session, apiClient } = useAuth();

  const [run, setRun] = useState<ExplorationRun | null>(null);
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRun = useCallback(async () => {
    if (!runId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [runRes, eventsRes] = await Promise.all([
        apiClient.getRun(runId),
        apiClient.listRunEvents(runId),
      ]);
      setRun(runRes.data);
      setEvents(eventsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la ejecución.");
    } finally {
      setLoading(false);
    }
  }, [runId, session, apiClient]);

  useEffect(() => {
    loadRun();
  }, [loadRun]);

  async function handleCancel() {
    if (!run) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await apiClient.cancelRun(run.id);
      setRun(res.data);
      await loadRun();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cancelar la ejecución.");
    } finally {
      setCancelling(false);
    }
  }

  const canCancel = Boolean(
    run && !TERMINAL_STATUSES.has(run.status) && run.status !== "cancel_requested"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={run ? `/applications/${run.application_id}` : "/projects"}
            className="text-xs text-brand-600 hover:underline"
          >
            ← Volver a la aplicación
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Ejecución de Exploración
          </h1>
          <p className="mt-0.5 font-mono text-xs text-slate-500">{runId}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/runs/${encodeURIComponent(runId)}/screens`}
            className="inline-flex h-10 items-center rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
          >
            Ver pantallas y grafo
          </Link>
          <Link
            href={`/runs/${encodeURIComponent(runId)}/analysis`}
            className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Ver síntesis y casos de uso
          </Link>
          <Button variant="secondary" onClick={loadRun} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Actualizar
          </Button>
          {canCancel && (
            <Button variant="danger" onClick={handleCancel} disabled={cancelling}>
              <StopCircle className="mr-2 h-4 w-4" aria-hidden="true" />
              {cancelling ? "Cancelando…" : "Cancelar ejecución"}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {run && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader>
                <span className="text-xs font-medium uppercase text-slate-500">Estado</span>
              </CardHeader>
              <CardContent>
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
                <p className="mt-2 text-xs text-slate-500">
                  Etapa: {run.progress.stage ?? run.status}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <span className="text-xs font-medium uppercase text-slate-500">Duración</span>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold text-slate-900">
                  {formatDuration(run.started_at, run.finished_at)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Modo: {run.mode} · Profundidad: {run.depth}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <span className="text-xs font-medium uppercase text-slate-500">Pantallas</span>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold text-slate-900">
                  {run.progress.screens_discovered ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">Pantallas únicas descubiertas</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <span className="text-xs font-medium uppercase text-slate-500">Acciones Safe Mode</span>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold text-slate-900">
                  {run.progress.actions_executed ?? 0}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    / {run.progress.actions_blocked ?? 0} bloqueadas
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Errores registrados: {run.progress.errors_count ?? 0}
                </p>
              </CardContent>
            </Card>
          </div>

          {run.error_summary && (
            <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">{run.error_code ?? "ERROR"}</p>
                <p>{run.error_summary}</p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader>
              <h2 className="text-base font-semibold text-slate-900">Eventos de ejecución</h2>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-500">Sin eventos registrados.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              ev.severity === "error"
                                ? "danger"
                                : ev.severity === "warning"
                                  ? "warning"
                                  : "info"
                            }
                          >
                            {ev.severity}
                          </Badge>
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {ev.event_type}
                          </span>
                        </div>
                        {ev.message && <p className="mt-1 text-sm text-slate-700">{ev.message}</p>}
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <FindingsPanel runId={run.id} />

          <RunDocumentsPanel runId={run.id} />
        </>
      )}
    </div>
  );
}
