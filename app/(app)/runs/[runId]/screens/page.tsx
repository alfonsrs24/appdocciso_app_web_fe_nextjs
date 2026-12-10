"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Camera, GitBranch, ShieldAlert } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { NavigationGraph, ScreenRecord } from "@/types/api";

export default function RunScreensPage() {
  const params = useParams<{ runId: string }>();
  const runId = params.runId;
  const { session, apiClient } = useAuth();

  const [screens, setScreens] = useState<ScreenRecord[]>([]);
  const [navGraph, setNavGraph] = useState<NavigationGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!runId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [screensRes, navRes] = await Promise.all([
        apiClient.listRunScreens(runId),
        apiClient.getRunNavigation(runId),
      ]);
      setScreens(screensRes.data);
      setNavGraph(navRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las pantallas.");
    } finally {
      setLoading(false);
    }
  }, [runId, session, apiClient]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/runs/${encodeURIComponent(runId)}`} className="text-xs text-brand-600 hover:underline">
          ← Volver a la ejecución
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Pantallas y Grafo de Navegación
        </h1>
        <p className="mt-0.5 font-mono text-xs text-slate-500">Run {runId}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {navGraph && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader>
              <span className="text-xs font-medium uppercase text-slate-500">Nodos</span>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-slate-900">
                {navGraph.coverage.nodes_discovered}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <span className="text-xs font-medium uppercase text-slate-500">Aristas visitadas</span>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-slate-900">
                {navGraph.coverage.edges_executed}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <span className="text-xs font-medium uppercase text-slate-500">Bloqueadas (Safe Mode)</span>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-amber-700">
                {navGraph.coverage.candidates_blocked}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <span className="text-xs font-medium uppercase text-slate-500">Fallidas / Omitidas</span>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-slate-900">
                {navGraph.coverage.candidates_failed + navGraph.coverage.candidates_skipped}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {navGraph && navGraph.limitations.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Cobertura observada y limitaciones
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {navGraph.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Catálogo de pantallas</h2>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Cargando pantallas…</p>
          ) : screens.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Aún no se capturaron pantallas para esta ejecución.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {screens.map((scr) => (
                <li key={scr.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <Link
                      href={`/screens/${scr.id}`}
                      className="font-medium text-slate-900 hover:text-brand-600 hover:underline"
                    >
                      {scr.title || scr.screen_key}
                    </Link>
                    <p className="font-mono text-xs text-slate-500">{scr.normalized_url}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{scr.page_type ?? "view"}</Badge>
                    <Badge variant="info">{scr.evidence_count} evidencias</Badge>
                    <Link
                      href={`/screens/${scr.id}`}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Inspeccionar
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {navGraph && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Diagrama de navegación (Mermaid)</h2>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <pre className="overflow-x-auto rounded-md bg-slate-900 p-4 text-xs text-slate-100">
              {navGraph.mermaid}
            </pre>
            {navGraph.edges.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Acción</th>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 pr-3">Riesgo</th>
                      <th className="py-2">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {navGraph.edges.slice(0, 50).map((edge) => (
                      <tr key={edge.id}>
                        <td className="py-2 pr-3 font-medium text-slate-800">
                          {edge.action_label || "—"}
                        </td>
                        <td className="py-2 pr-3 font-mono text-slate-600">{edge.action_type}</td>
                        <td className="py-2 pr-3">{edge.action_risk ?? "—"}</td>
                        <td className="py-2">
                          <Badge
                            variant={
                              edge.outcome === "visited"
                                ? "success"
                                : edge.outcome === "blocked"
                                  ? "warning"
                                  : "danger"
                            }
                          >
                            {edge.outcome}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
