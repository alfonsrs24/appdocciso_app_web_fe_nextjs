"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Edit3, Sparkles, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { AssertionType, FindingRecord } from "@/types/api";

interface FindingsPanelProps {
  runId: string;
  screenId?: string;
}

function assertionBadgeVariant(t: AssertionType): "success" | "warning" | "neutral" {
  if (t === "observed") return "success";
  if (t === "inferred") return "warning";
  return "neutral";
}

export function FindingsPanel({ runId, screenId }: FindingsPanelProps) {
  const { session, activeOrganization, apiClient } = useAuth();
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [filterType, setFilterType] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editAssertion, setEditAssertion] = useState<AssertionType>("observed");
  const [error, setError] = useState<string | null>(null);

  const role = activeOrganization?.current_user_role;
  const canEdit = role === "owner" || role === "admin" || role === "analyst" || role === "reviewer";
  const canReview = role === "owner" || role === "admin" || role === "reviewer";

  const loadFindings = useCallback(async () => {
    if (!runId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listRunFindings(runId, {
        screenId,
        assertionType: filterType || undefined,
      });
      setFindings(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los hallazgos.");
    } finally {
      setLoading(false);
    }
  }, [runId, screenId, filterType, session, apiClient]);

  useEffect(() => {
    loadFindings();
  }, [loadFindings]);

  function startEdit(f: FindingRecord) {
    setEditingId(f.id);
    setEditTitle(f.title);
    setEditDesc(f.description || "");
    setEditAssertion(f.assertion_type);
  }

  async function handleSaveEdit(findingId: string) {
    setError(null);
    try {
      await apiClient.updateFinding(findingId, {
        title: editTitle,
        description: editDesc,
        assertion_type: editAssertion,
      });
      setEditingId(null);
      await loadFindings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el hallazgo.");
    }
  }

  async function handleReview(findingId: string, decision: "approved" | "rejected") {
    setError(null);
    try {
      await apiClient.reviewFinding(findingId, { decision });
      await loadFindings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la revisión.");
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Hallazgos IA y Revisión Humana ({findings.length})
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {["", "observed", "inferred", "unknown"].map((t) => (
            <Button
              key={t || "all"}
              variant={filterType === t ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFilterType(t)}
            >
              {t || "Todos"}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}
        {loading ? (
          <p className="py-4 text-center text-sm text-slate-500">Cargando hallazgos…</p>
        ) : findings.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Sin hallazgos registrados para este filtro.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {findings.map((f) => (
              <li key={f.id} className="space-y-2 py-4">
                {editingId === f.id ? (
                  <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <Label htmlFor={`edit-title-${f.id}`}>Título</Label>
                      <Input
                        id={`edit-title-${f.id}`}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`edit-desc-${f.id}`}>Descripción</Label>
                      <Input
                        id={`edit-desc-${f.id}`}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`edit-type-${f.id}`}>Clasificación epistemológica</Label>
                      <select
                        id={`edit-type-${f.id}`}
                        value={editAssertion}
                        onChange={(e) => setEditAssertion(e.target.value as AssertionType)}
                        className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                      >
                        <option value="observed">observed (evidencia directa)</option>
                        <option value="inferred">inferred (interpretación)</option>
                        <option value="unknown">unknown (no determinado)</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={() => handleSaveEdit(f.id)}>
                        Guardar cambios
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={assertionBadgeVariant(f.assertion_type)}>
                          {f.assertion_type}
                        </Badge>
                        <Badge
                          variant={
                            f.status === "approved"
                              ? "success"
                              : f.status === "rejected"
                                ? "danger"
                                : "info"
                          }
                        >
                          {f.status}
                        </Badge>
                        <Badge variant="neutral">{f.category}</Badge>
                        {f.confidence !== null && (
                          <span className="text-xs text-slate-500">
                            confianza: {Math.round(f.confidence * 100)}%
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{f.title}</p>
                      {f.description && <p className="text-sm text-slate-700">{f.description}</p>}
                      <p className="font-mono text-[11px] text-slate-500">
                        Evidencias: {f.evidence_ids.length} · Motor: {f.ai_provider ?? "—"} /{" "}
                        {f.ai_model ?? "—"} (prompt {f.prompt_version ?? "—"})
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {canEdit && (
                        <Button variant="secondary" size="sm" onClick={() => startEdit(f)}>
                          <Edit3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Editar
                        </Button>
                      )}
                      {canReview && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleReview(f.id, "approved")}
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Aprobar
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleReview(f.id, "rejected")}
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                            Rechazar
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
