"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, FileText, RefreshCw, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import type { DocumentRecord } from "@/types/api";

function statusVariant(
  status: DocumentRecord["status"]
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  if (status === "generating" || status === "queued") return "info";
  return "neutral";
}

export default function DocumentsHubPage() {
  const { session, activeOrganization, apiClient } = useAuth();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [formatFilter, setFormatFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    if (!session || !activeOrganization) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listOrgDocuments(activeOrganization.id, {
        format: formatFilter || undefined,
        status: statusFilter || undefined,
      });
      setDocs(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los documentos.");
    } finally {
      setLoading(false);
    }
  }, [session, activeOrganization, apiClient, formatFilter, statusFilter]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  async function handleDownload(docId: string) {
    setBusyId(docId);
    setError(null);
    try {
      const res = await apiClient.getDocumentDownloadUrl(docId);
      window.open(res.data.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar la URL firmada.");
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
      setNotice(`Nueva versión v${res.data.version} encolada para generación.`);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo regenerar el documento.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Documentos Generados
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Entregables funcionales y técnicos versionados de la organización{" "}
            <strong>{activeOrganization?.name ?? "activa"}</strong> con descarga firmada breve.
          </p>
        </div>
        <Button variant="secondary" onClick={loadDocuments} disabled={loading}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          Actualizar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand-600" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-900">
                Catálogo de entregables ({docs.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Filtrar por formato"
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
              >
                <option value="">Todos los formatos</option>
                <option value="docx">DOCX</option>
                <option value="pdf">PDF</option>
                <option value="md">Markdown (MD)</option>
                <option value="json">JSON / Manifest</option>
                <option value="csv">CSV</option>
                <option value="svg">SVG</option>
              </select>
              <select
                aria-label="Filtrar por estado"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
              >
                <option value="">Todos los estados</option>
                <option value="completed">completed</option>
                <option value="queued">queued</option>
                <option value="generating">generating</option>
                <option value="failed">failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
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

          {!activeOrganization ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Seleccioná una organización activa para ver sus documentos.
            </p>
          ) : docs.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              <p>No hay documentos generados todavía con los filtros seleccionados.</p>
              <p className="mt-1 text-xs">
                Abrí cualquier ejecución en{" "}
                <Link href="/projects" className="text-brand-600 hover:underline">
                  Proyectos y Apps
                </Link>{" "}
                para generar entregas en DOCX, PDF, Markdown, JSON, CSV o SVG.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Tipo</th>
                    <th className="py-2 pr-3">Formato</th>
                    <th className="py-2 pr-3">Versión</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2 pr-3">Ejecución</th>
                    <th className="py-2 pr-3">Creado</th>
                    <th className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((doc) => (
                    <tr key={doc.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {doc.document_type}
                      </td>
                      <td className="py-2.5 pr-3 font-mono uppercase text-slate-700">
                        {doc.format}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">v{doc.version}</td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={statusVariant(doc.status)}>{doc.status}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        <Link
                          href={`/runs/${encodeURIComponent(doc.run_id)}`}
                          className="text-brand-600 hover:underline"
                        >
                          {doc.run_id.slice(0, 8)}…
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {new Date(doc.created_at).toLocaleString()}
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
    </div>
  );
}
