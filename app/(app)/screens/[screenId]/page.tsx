"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Download, Eye, Layers, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { FindingsPanel } from "@/features/analysis/findings-panel";
import { useAuth } from "@/features/auth/auth-provider";
import type {
  EvidenceAssetRecord,
  ScreenElementRecord,
  ScreenRecord,
} from "@/types/api";

export default function ScreenDetailPage() {
  const params = useParams<{ screenId: string }>();
  const screenId = params.screenId;
  const { session, apiClient } = useAuth();

  const [screen, setScreen] = useState<ScreenRecord | null>(null);
  const [elements, setElements] = useState<ScreenElementRecord[]>([]);
  const [evidence, setEvidence] = useState<EvidenceAssetRecord[]>([]);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!screenId || !session) return;
    setLoading(true);
    setError(null);
    try {
      const [scrRes, elRes, evRes] = await Promise.all([
        apiClient.getScreen(screenId),
        apiClient.listScreenElements(screenId),
        apiClient.listScreenEvidence(screenId),
      ]);
      setScreen(scrRes.data);
      setElements(elRes.data);
      setEvidence(evRes.data);

      // Request short-TTL signed URL for primary screenshot if available & redacted
      const primaryShot = evRes.data.find(
        (a) =>
          (a.asset_type === "viewport_screenshot" || a.asset_type === "screenshot") &&
          a.upload_status === "available" &&
          (a.redaction_status === "redacted" || a.redaction_status === "not_required")
      );
      if (primaryShot) {
        try {
          const dl = await apiClient.getEvidenceDownloadUrl(primaryShot.id);
          setScreenshotUrl(dl.data.download_url);
        } catch {
          setScreenshotUrl(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la pantalla.");
    } finally {
      setLoading(false);
    }
  }, [screenId, session, apiClient]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDownloadAsset(assetId: string) {
    try {
      const res = await apiClient.getEvidenceDownloadUrl(assetId);
      window.open(res.data.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar la URL de descarga.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={screen ? `/runs/${encodeURIComponent(screen.run_id)}/screens` : "/projects"}
          className="text-xs text-brand-600 hover:underline"
        >
          ← Volver a pantallas de la ejecución
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          {screen?.title || screen?.screen_key || "Detalle de pantalla"}
        </h1>
        {screen && <p className="mt-0.5 font-mono text-xs text-slate-500">{screen.normalized_url}</p>}
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Cargando evidencia…</p>
      ) : (
        screen && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-slate-900">Captura visual</h2>
                  </div>
                  <Badge variant="neutral">{screen.page_type ?? "view"}</Badge>
                </CardHeader>
                <CardContent>
                  {screenshotUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={screenshotUrl}
                      alt={`Captura de ${screen.title || screen.screen_key}`}
                      className="w-full rounded-md border border-slate-200"
                    />
                  ) : (
                    <p className="py-8 text-center text-sm text-slate-500">
                      Captura visual no disponible o pendiente de redacción.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 className="text-base font-semibold text-slate-900">Artefactos de evidencia (R2)</h2>
                </CardHeader>
                <CardContent>
                  {evidence.length === 0 ? (
                    <p className="py-4 text-sm text-slate-500">Sin artefactos registrados.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {evidence.map((asset) => (
                        <li key={asset.id} className="flex items-center justify-between gap-2 py-3">
                          <div>
                            <p className="font-mono text-xs font-semibold text-slate-800">
                              {asset.asset_type}
                            </p>
                            <p className="text-xs text-slate-500">
                              {asset.size_bytes ? `${Math.round(asset.size_bytes / 1024)} KB` : "—"} ·
                              Redacción: {asset.redaction_status}
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={asset.upload_status !== "available"}
                            onClick={() => handleDownloadAsset(asset.id)}
                          >
                            <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            Descargar
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Elementos DOM detectados ({elements.length})
                  </h2>
                </div>
              </CardHeader>
              <CardContent>
                {elements.length === 0 ? (
                  <p className="py-4 text-sm text-slate-500">Sin elementos registrados.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Tipo</th>
                          <th className="py-2 pr-3">Etiqueta</th>
                          <th className="py-2 pr-3">Selector sugerido</th>
                          <th className="py-2">Sensibilidad</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {elements.map((el) => (
                          <tr key={el.id}>
                            <td className="py-2 pr-3 font-mono text-slate-700">{el.element_type}</td>
                            <td className="py-2 pr-3 text-slate-900">{el.label || "—"}</td>
                            <td className="py-2 pr-3 font-mono text-slate-500">
                              {el.selector_hint || "—"}
                            </td>
                            <td className="py-2">
                              {el.is_sensitive ? (
                                <Badge variant="warning">
                                  <Lock className="mr-1 h-3 w-3" aria-hidden="true" />
                                  Sensible (redactado)
                                </Badge>
                              ) : (
                                <Badge variant="neutral">Normal</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <FindingsPanel runId={screen.run_id} screenId={screen.id} />
          </>
        )
      )}
    </div>
  );
}
