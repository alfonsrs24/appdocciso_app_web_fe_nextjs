"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FilePlus2, RefreshCw, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { DocumentFormat, DocumentRecord, DocumentType } from "@/types/api";

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  functional_specification: "Especificación Funcional y Técnica",
  screen_catalog: "Catálogo de Pantallas",
  use_cases_catalog: "Catálogo de Casos de Uso (UC)",
  api_inventory: "Inventario Pasivo de APIs",
  navigation_map: "Mapa de Navegación",
  run_manifest: "Manifiesto de Ejecución (run_manifest)",
};

const FORMAT_OPTIONS: DocumentFormat[] = ["docx", "pdf", "md", "json", "csv", "svg"];

function statusVariant(status: DocumentRecord["status"]): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  if (status === "generating" || status === "queued") return "info";
  return "neutral";
}

export function RunDocumentsPanel({ runId }: { runId: string }) {
  const { session, apiClient } = useAuth();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [docType, setDocType] = useState<DocumentType>("functional_specification");
  const [fmt, setFmt] = useState<DocumentFormat>("docx");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    if (!runId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listRunDocuments(runId);
      setDocs(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los documentos.");
    } finally {
      setLoading(false);
    }
  }, [runId, session, apiClient]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.createRunDocument(runId, {
        document_type: docType,
        format: fmt,
      });
      setNotice(
        `Generación encolada: ${res.data.document_type}.${res.data.format} (v${res.data.version}).`
      );
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo solicitar el documento.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownload(docId: string) {
    setBusyId(docId);
    setError(null);
    try {
      const res = await apiClient.getDocumentDownloadUrl(docId);
      window.open(res.data.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo emitir el enlace de descarga.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegenerate(docId: string) {
    setBusyId(docId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.regenerateDocument(docId);
      setNotice(`Regeneración solicitada: versión v${res.data.version} en cola.`);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo regenerar el documento.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Documentación y Exportación (R2 privado)
            </h2>
            <p className="text-xs text-slate-500">
              Generá entregables versionados en DOCX, PDF, Markdown, JSON, CSV o SVG con trazabilidad SHA-256.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={loadDocs} disabled={loading}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Actualizar
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleGenerate} className="flex flex-wrap items-end gap-3 rounded-md bg-slate-50 p-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="doc-type-select" className="mb-1 block text-xs font-medium text-slate-700">
              Tipo de documento
            </label>
            <select
              id="doc-type-select"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentType)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
            >
              {(Object.keys(DOC_TYPE_LABELS) as DocumentType[]).map((key) => (
                <option key={key} value={key}>
                  {DOC_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="w-36">
            <label htmlFor="doc-format-select" className="mb-1 block text-xs font-medium text-slate-700">
              Formato
            </label>
            <select
              id="doc-format-select"
              value={fmt}
              onChange={(e) => setFmt(e.target.value as DocumentFormat)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm uppercase text-slate-900"
            >
              {FORMAT_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" disabled={submitting}>
            <FilePlus2 className="mr-2 h-4 w-4" aria-hidden="true" />
            {submitting ? "Encolando…" : "Solicitar generación"}
          </Button>
        </form>

        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
            {notice}
          </div>
        )}

        {docs.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Aún no hay documentos generados para esta ejecución.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Documento</th>
                  <th className="py-2 pr-3">Formato</th>
                  <th className="py-2 pr-3">Versión</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 pr-3">SHA-256</th>
                  <th className="py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-800">
                      {DOC_TYPE_LABELS[doc.document_type as DocumentType] ?? doc.document_type}
                    </td>
                    <td className="py-2.5 pr-3 font-mono uppercase text-slate-700">{doc.format}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-700">v{doc.version}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={statusVariant(doc.status)}>{doc.status}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">
                      {doc.checksum_sha256 ? `${doc.checksum_sha256.slice(0, 12)}…` : "—"}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={doc.status !== "completed" || busyId === doc.id}
                          onClick={() => handleDownload(doc.id)}
                        >
                          <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Descargar
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === doc.id}
                          onClick={() => handleRegenerate(doc.id)}
                        >
                          <RotateCw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          Regenerar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
