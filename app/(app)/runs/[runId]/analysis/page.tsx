"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  FileCode2,
  GitBranch,
  Layers,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type {
  APIInventoryReport,
  EpistemicStepStatus,
  FunctionalModel,
  ProcessModel,
  UseCasesPayload,
} from "@/types/api";

type TabId = "modules" | "processes" | "use_cases" | "apis";

function epistemicBadgeVariant(
  status: EpistemicStepStatus
): "success" | "warning" | "info" | "neutral" {
  if (status === "observed") return "success";
  if (status === "available_not_executed") return "warning";
  if (status === "inferred") return "info";
  return "neutral";
}

export default function RunAnalysisPage() {
  const params = useParams<{ runId: string }>();
  const runId = params.runId;
  const { session, apiClient } = useAuth();

  const [activeTab, setActiveTab] = useState<TabId>("modules");
  const [functionalModel, setFunctionalModel] = useState<FunctionalModel | null>(null);
  const [processes, setProcesses] = useState<ProcessModel[]>([]);
  const [useCases, setUseCases] = useState<UseCasesPayload | null>(null);
  const [apiReport, setApiReport] = useState<APIInventoryReport | null>(null);

  const [loading, setLoading] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!runId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [fmRes, procRes, ucRes, apiRes] = await Promise.all([
        apiClient.getRunFunctionalModel(runId),
        apiClient.getRunProcesses(runId),
        apiClient.getRunUseCases(runId),
        apiClient.getRunApis(runId),
      ]);
      setFunctionalModel(fmRes.data);
      setProcesses(procRes.data);
      setUseCases(ucRes.data);
      setApiReport(apiRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la síntesis funcional.");
    } finally {
      setLoading(false);
    }
  }, [runId, session, apiClient]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRunSynthesis() {
    if (!runId) return;
    setSynthesizing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.synthesizeRun(runId);
      setFunctionalModel(res.data.functional_model);
      setProcesses(res.data.processes);
      setUseCases({
        run_id: res.data.run_id,
        items: res.data.use_cases,
        superseded_use_case_ids: res.data.superseded_use_case_ids,
      });
      setApiReport(res.data.api_inventory);
      setNotice(
        `Síntesis persistida: ${res.data.counts.modules} módulos, ${res.data.counts.processes} procesos, ` +
          `${res.data.counts.use_cases} casos de uso y ${res.data.counts.apis} patrones de API.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo ejecutar la síntesis.");
    } finally {
      setSynthesizing(false);
    }
  }

  const tabs: Array<{ id: TabId; label: string; count: number; icon: typeof Boxes }> = [
    {
      id: "modules",
      label: "Módulos Funcionales",
      count: functionalModel?.modules.length ?? 0,
      icon: Boxes,
    },
    {
      id: "processes",
      label: "Procesos y Mermaid",
      count: processes.length,
      icon: GitBranch,
    },
    {
      id: "use_cases",
      label: "Casos de Uso (UC-xxx)",
      count: useCases?.items.length ?? 0,
      icon: Layers,
    },
    {
      id: "apis",
      label: "APIs Observadas",
      count: apiReport?.items.length ?? 0,
      icon: FileCode2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 text-xs">
            <Link
              href={`/runs/${encodeURIComponent(runId)}`}
              className="text-brand-600 hover:underline"
            >
              ← Volver a la ejecución
            </Link>
            <span className="text-slate-300">|</span>
            <Link
              href={`/runs/${encodeURIComponent(runId)}/screens`}
              className="text-brand-600 hover:underline"
            >
              Ver pantallas y grafo
            </Link>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Síntesis Funcional, Procesos, Casos de Uso y APIs
          </h1>
          <p className="mt-0.5 font-mono text-xs text-slate-500">{runId}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Actualizar
          </Button>
          <Button onClick={handleRunSynthesis} disabled={synthesizing || loading}>
            <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
            {synthesizing ? "Sintetizando…" : "Ejecutar síntesis"}
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {functionalModel && functionalModel.consistency_warnings.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Advertencias de consistencia ({functionalModel.consistency_warnings.length})
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
            {functionalModel.consistency_warnings.map((w, idx) => (
              <li key={`${w.code}-${idx}`}>
                <span className="font-mono font-semibold">{w.code}</span>: {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-brand-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isActive ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Functional Modules */}
      {activeTab === "modules" && (
        <div className="space-y-4">
          {functionalModel?.limitations.length ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              {functionalModel.limitations.join(" ")}
            </div>
          ) : null}

          {!functionalModel || functionalModel.modules.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-slate-500">
                No se detectaron módulos funcionales para esta ejecución.
              </CardContent>
            </Card>
          ) : (
            functionalModel.modules.map((mod) => (
              <Card key={mod.module_key}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">{mod.name}</h2>
                      <p className="text-xs text-slate-500">{mod.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{mod.assertion_type}</Badge>
                      <Badge variant="neutral">Confianza {(mod.confidence * 100).toFixed(0)}%</Badge>
                      <Badge variant="neutral">{mod.screen_ids.length} pantallas</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="flex flex-wrap gap-1.5 text-xs text-slate-600">
                    <span className="font-medium text-slate-700">Señales de agrupación:</span>
                    {mod.grouping_signals.map((sig) => (
                      <code key={sig} className="rounded bg-slate-100 px-1.5 py-0.5">
                        {sig}
                      </code>
                    ))}
                  </div>

                  {mod.actions.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Acciones detectadas ({mod.actions.length})
                      </h3>
                      <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                        {mod.actions.map((act, idx) => (
                          <li
                            key={`${act.screen_id}-${act.label}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                          >
                            <div>
                              <span className="font-medium text-slate-800">{act.label}</span>
                              <p className="text-xs text-slate-500">{act.note}</p>
                            </div>
                            <Badge
                              variant={
                                act.execution_kind === "navigated"
                                  ? "success"
                                  : act.execution_kind === "not_tested"
                                    ? "warning"
                                    : "neutral"
                              }
                            >
                              {act.execution_kind}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {mod.visible_rules.length > 0 && (
                    <div>
                      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Reglas y restricciones visibles
                      </h3>
                      <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                        {mod.visible_rules.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Processes & Mermaid */}
      {activeTab === "processes" && (
        <div className="space-y-4">
          {processes.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-slate-500">
                No se reconstruyeron procesos descriptivos para esta ejecución.
              </CardContent>
            </Card>
          ) : (
            processes.map((proc) => (
              <Card key={proc.process_id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-brand-600">
                        {proc.process_id}
                      </span>
                      <h2 className="text-base font-semibold text-slate-900">{proc.name}</h2>
                      <p className="text-xs text-slate-500">{proc.purpose}</p>
                    </div>
                    <Badge variant="neutral">{proc.steps.length} pasos</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-md bg-slate-50 p-3 text-xs">
                      <p className="font-semibold text-slate-700">Disparador</p>
                      <p className="mt-1 text-slate-600">{proc.trigger}</p>
                    </div>
                    <div className="rounded-md bg-slate-50 p-3 text-xs">
                      <p className="font-semibold text-slate-700">Precondiciones</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {proc.preconditions.map((pre, i) => (
                          <li key={i}>{pre}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Secuencia de pasos (estatus epistémico)
                    </h3>
                    <ol className="divide-y divide-slate-100 rounded-md border border-slate-200">
                      {proc.steps.map((step) => (
                        <li
                          key={step.sequence}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <span className="text-slate-800">
                            <strong className="mr-2 font-mono">{step.sequence}.</strong>
                            {step.description}
                          </span>
                          <Badge variant={epistemicBadgeVariant(step.epistemic_status)}>
                            {step.epistemic_status}
                          </Badge>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Diagrama Mermaid (con leyenda de certeza)
                    </h3>
                    <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 font-mono text-xs text-slate-100">
                      {proc.mermaid}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Use Cases */}
      {activeTab === "use_cases" && (
        <div className="space-y-4">
          {useCases && useCases.superseded_use_case_ids.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Casos de uso marcados como superseded respecto a ejecuciones previas:</strong>{" "}
              {useCases.superseded_use_case_ids.join(", ")} (los identificadores no se reciclan).
            </div>
          )}

          {!useCases || useCases.items.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-slate-500">
                No hay casos de uso generados para esta ejecución.
              </CardContent>
            </Card>
          ) : (
            useCases.items.map((uc) => (
              <Card key={uc.use_case_id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-brand-700">
                          {uc.use_case_id}
                        </span>
                        <Badge variant="neutral">v{uc.version}</Badge>
                        <Badge variant="warning">{uc.review_status}</Badge>
                      </div>
                      <h2 className="mt-1 text-base font-semibold text-slate-900">{uc.name}</h2>
                      <p className="text-xs text-slate-500">{uc.objective}</p>
                    </div>
                    <Badge variant="info">
                      Actor: {uc.primary_actor} ({uc.actor_certainty})
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-md bg-slate-50 p-3">
                      <p className="font-semibold text-slate-700">Precondiciones</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {uc.preconditions.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-md bg-slate-50 p-3">
                      <p className="font-semibold text-slate-700">Postcondiciones</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {uc.postconditions.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold uppercase tracking-wide text-slate-500">
                      Flujo principal
                    </p>
                    <ol className="divide-y divide-slate-100 rounded-md border border-slate-200">
                      {uc.main_flow.map((st) => (
                        <li
                          key={st.step_number}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                        >
                          <span className="text-slate-800">
                            <strong className="mr-2 font-mono">{st.step_number}.</strong>
                            {st.description}
                          </span>
                          <Badge variant={epistemicBadgeVariant(st.epistemic_status)}>
                            {st.epistemic_status}
                          </Badge>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <p className="font-semibold text-slate-700">Flujos alternativos</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {uc.alternative_flows.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Excepciones</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {uc.exceptions.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Reglas de negocio visibles</p>
                      <ul className="mt-1 list-disc pl-4 text-slate-600">
                        {uc.business_rules.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {uc.limitations.length > 0 && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-slate-600">
                      <strong>Limitaciones:</strong> {uc.limitations.join(" ")}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Passive APIs */}
      {activeTab === "apis" && (
        <div className="space-y-4">
          {apiReport?.limitations.length ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              {apiReport.limitations.join(" ")}
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Inventario Pasivo de Endpoints Observados
                </h2>
                <Badge variant="neutral">
                  {apiReport?.total_observations ?? 0} observaciones totales
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {!apiReport || apiReport.items.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No se registraron llamadas API pasivas en esta ejecución.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Método</th>
                        <th className="py-2 pr-3">Patrón</th>
                        <th className="py-2 pr-3">Host</th>
                        <th className="py-2 pr-3">Tipo</th>
                        <th className="py-2 pr-3">Certeza</th>
                        <th className="py-2 pr-3">Estados HTTP</th>
                        <th className="py-2">Obs.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {apiReport.items.map((item) => (
                        <tr key={`${item.method}-${item.host}-${item.endpoint_pattern}`}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                            {item.method}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-800">
                            {item.endpoint_pattern}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">{item.host}</td>
                          <td className="py-2.5 pr-3">
                            <Badge variant="neutral">{item.api_type}</Badge>
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant={item.assertion_type === "observed" ? "success" : "info"}>
                              {item.assertion_type}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-600">
                            {item.observed_statuses.join(", ") || "—"}
                          </td>
                          <td className="py-2.5 font-semibold text-slate-800">
                            {item.observation_count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
