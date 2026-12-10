import { describe, expect, it, vi } from "vitest";
import { ApiClientError, AppDocApiClient } from "@/lib/api/client";

describe("AppDocApiClient", () => {
  it("attaches Authorization Bearer, X-Request-ID, and Idempotency-Key headers", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: { ok: true }, request_id: "req-123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      getAccessToken: async () => "test-access-token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const result = await client.request<{ data: { ok: boolean } }>("/organizations", {
      method: "POST",
      body: { name: "Acme" },
      idempotencyKey: "idem-001",
      requestId: "req-123",
    });

    expect(result.data.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.appdoc.test/api/v1/organizations");
    expect(url).not.toContain("test-access-token");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-access-token");
    expect(headers["X-Request-ID"]).toBe("req-123");
    expect(headers["Idempotency-Key"]).toBe("idem-001");
  });

  it("parses standard Flask JSON error envelopes without retrying POST", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "FORBIDDEN",
            message: "Permission denied.",
            request_id: "req-err-1",
            details: [],
          },
        }),
        { status: 403, headers: { "content-type": "application/json" } }
      )
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(
      client.createOrganization({ name: "Blocked Org" })
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 403,
      code: "FORBIDDEN",
      requestId: "req-err-1",
    } satisfies Partial<ApiClientError>);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends target credentials in PUT body only, never in URL query params", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            configured: true,
            secret_kind: "login_credential",
            key_version: "v1",
            created_at: "2026-12-08T18:00:00Z",
            rotated_at: null,
          },
          request_id: "req-sec-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      getAccessToken: async () => "jwt-token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const res = await client.putApplicationSecret("app-123", {
      username: "demo@target.test",
      password: "VaultSecretPassword!",
    });

    expect(res.data.configured).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.appdoc.test/api/v1/applications/app-123/secret");
    expect(url).not.toContain("VaultSecretPassword!");
    expect(init.method).toBe("PUT");
  });

  it("sends Idempotency-Key when enqueuing an exploration run (202 Accepted)", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: { run_id: "run-999", status: "queued" },
          request_id: "req-run-1",
        }),
        { status: 202, headers: { "content-type": "application/json" } }
      )
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      getAccessToken: async () => "jwt-token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const res = await client.createRun(
      "app-123",
      { mode: "capture", depth: "complete" },
      "idem-run-key-1"
    );

    expect(res.data.run_id).toBe("run-999");
    expect(res.data.status).toBe("queued");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.appdoc.test/api/v1/applications/app-123/runs");
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("idem-run-key-1");
  });

  it("fetches run navigation graph with Mermaid diagram", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            run_id: "run-999",
            nodes: [],
            edges: [],
            coverage: {
              nodes_discovered: 3,
              edges_executed: 2,
              candidates_blocked: 4,
              candidates_failed: 0,
              candidates_skipped: 0,
              coverage_statement: "Observed coverage within limits.",
            },
            limitations: ["Safe Mode active."],
            mermaid: "flowchart TD\n    S1[\"Dashboard\"]",
          },
          request_id: "req-nav-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const res = await client.getRunNavigation("run-999");
    expect(res.data.coverage.nodes_discovered).toBe(3);
    expect(res.data.mermaid).toContain("flowchart TD");
  });

  it("submits human review decisions for findings via POST /findings/{id}/review", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            id: "find-1",
            status: "approved",
            assertion_type: "observed",
          },
          request_id: "req-rev-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const res = await client.reviewFinding("find-1", {
      decision: "approved",
      review_note: "Checked screenshot.",
    });
    expect(res.data.status).toBe("approved");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.appdoc.test/api/v1/findings/find-1/review");
    expect(init.method).toBe("POST");
  });

  it("triggers synthesis via POST /runs/{id}/synthesize and fetches use cases", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/synthesize")) {
        return new Response(
          JSON.stringify({
            data: {
              run_id: "run-7",
              counts: {
                modules: 2,
                processes: 2,
                use_cases: 2,
                apis: 1,
                consistency_warnings: 0,
                persisted_findings: 7,
                superseded_use_cases: 0,
              },
              superseded_use_case_ids: [],
              api_inventory: { run_id: "run-7", items: [], total_observations: 1, limitations: [] },
              functional_model: { run_id: "run-7", modules: [], consistency_warnings: [], limitations: [] },
              processes: [],
              use_cases: [],
            },
            request_id: "req-synth-1",
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            run_id: "run-7",
            items: [{ use_case_id: "UC-001", version: 1, name: "Consultar módulo Users" }],
            superseded_use_case_ids: [],
          },
          request_id: "req-uc-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      getAccessToken: async () => "jwt-token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const synth = await client.synthesizeRun("run-7");
    expect(synth.data.counts.use_cases).toBe(2);
    const ucs = await client.getRunUseCases("run-7");
    expect(ucs.data.items[0]?.use_case_id).toBe("UC-001");
  });

  it("enqueues document generation with Idempotency-Key and requests signed download URL", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/documents")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "doc-88",
              run_id: "run-7",
              document_type: "functional_specification",
              format: "docx",
              version: 1,
              status: "queued",
            },
            request_id: "req-doc-1",
          }),
          { status: 202, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            download_url: "https://r2-signed.test/download/abc?expires=300",
            expires_in_seconds: 300,
            content_type:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            size_bytes: null,
            checksum_sha256: "deadbeef",
          },
          request_id: "req-dl-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const client = new AppDocApiClient({
      baseUrl: "https://api.appdoc.test/api/v1",
      getAccessToken: async () => "jwt-token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const created = await client.createRunDocument(
      "run-7",
      { document_type: "functional_specification", format: "docx" },
      "idem-doc-88"
    );
    expect(created.data.id).toBe("doc-88");
    const [_url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("idem-doc-88");

    const dl = await client.getDocumentDownloadUrl("doc-88");
    expect(dl.data.download_url).toContain("r2-signed.test");
    expect(dl.data.expires_in_seconds).toBe(300);
  });
});
