/**
 * Centralized AppDoc AI REST API client (Doc 14 & Doc 18).
 * - Sends `Authorization: Bearer <token>` and `X-Request-ID`
 * - Supports `Idempotency-Key` for mutating job/resource creation
 * - Never sends tokens in query strings and never retries non-idempotent requests
 */

import type {
  APIInventoryReport,
  ApiErrorEnvelope,
  Application,
  ApplicationCreateInput,
  ApplicationSecretPutInput,
  ApplicationSecretStatus,
  ConnectionTestResult,
  DataEnvelope,
  DocumentCreateInput,
  DocumentRecord,
  DownloadUrlData,
  EvidenceAssetRecord,
  ExplorationRun,
  FindingRecord,
  FindingReviewInput,
  FindingUpdateInput,
  FunctionalModel,
  InvitationCreateInput,
  ListEnvelope,
  MePayload,
  NavigationGraph,
  Organization,
  OrganizationCreateInput,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationRole,
  ProcessModel,
  Project,
  ProjectCreateInput,
  RunCreatedData,
  RunCreateInput,
  RunEvent,
  ScreenElementRecord,
  ScreenRecord,
  SynthesisSummary,
  UseCasesPayload,
} from "@/types/api";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string;
  readonly details: Array<{ field?: string; message: string; type?: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId: string,
    details: Array<{ field?: string; message: string; type?: string }> = []
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  getAccessToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  requestId?: string;
}

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class AppDocApiClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = (
      options.baseUrl ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "http://localhost:5000/api/v1"
    ).replace(/\/$/, "");
    this.getAccessToken = options.getAccessToken || (async () => null);
    this.fetchImpl = options.fetchImpl || fetch;
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method || "GET";
    const requestId = options.requestId || generateRequestId();
    const token = await this.getAccessToken();

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Request-ID": requestId,
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      if (response.status === 204) {
        return undefined as T;
      }

      const contentType = response.headers.get("content-type") || "";
      const isJson = contentType.includes("application/json");
      const payload = isJson ? await response.json() : null;

      if (!response.ok) {
        const envelope = payload as ApiErrorEnvelope | null;
        throw new ApiClientError(
          response.status,
          envelope?.error?.code || "HTTP_ERROR",
          envelope?.error?.message || `Request failed with status ${response.status}`,
          envelope?.error?.request_id || requestId,
          envelope?.error?.details || []
        );
      }

      return payload as T;
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new ApiClientError(408, "REQUEST_TIMEOUT", "The request timed out.", requestId);
      }
      throw new ApiClientError(
        0,
        "NETWORK_ERROR",
        "Unable to reach the AppDoc AI API server.",
        requestId
      );
    } finally {
      clearTimeout(timer);
    }
  }

  getMe(): Promise<DataEnvelope<MePayload>> {
    return this.request<DataEnvelope<MePayload>>("/me");
  }

  listOrganizations(cursor?: string): Promise<ListEnvelope<Organization>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<Organization>>(`/organizations${query}`);
  }

  createOrganization(input: OrganizationCreateInput): Promise<DataEnvelope<Organization>> {
    return this.request<DataEnvelope<Organization>>("/organizations", {
      method: "POST",
      body: input,
    });
  }

  listMembers(orgId: string, cursor?: string): Promise<ListEnvelope<OrganizationMember>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<OrganizationMember>>(
      `/organizations/${encodeURIComponent(orgId)}/members${query}`
    );
  }

  createInvitation(
    orgId: string,
    input: InvitationCreateInput
  ): Promise<DataEnvelope<OrganizationInvitation>> {
    return this.request<DataEnvelope<OrganizationInvitation>>(
      `/organizations/${encodeURIComponent(orgId)}/invitations`,
      {
        method: "POST",
        body: input,
      }
    );
  }

  updateMemberRole(
    orgId: string,
    memberId: string,
    role: OrganizationRole
  ): Promise<DataEnvelope<OrganizationMember>> {
    return this.request<DataEnvelope<OrganizationMember>>(
      `/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}`,
      {
        method: "PATCH",
        body: { role },
      }
    );
  }

  removeMember(orgId: string, memberId: string): Promise<void> {
    return this.request<void>(
      `/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" }
    );
  }

  listProjects(orgId: string, cursor?: string): Promise<ListEnvelope<Project>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<Project>>(
      `/organizations/${encodeURIComponent(orgId)}/projects${query}`
    );
  }

  createProject(orgId: string, input: ProjectCreateInput): Promise<DataEnvelope<Project>> {
    return this.request<DataEnvelope<Project>>(
      `/organizations/${encodeURIComponent(orgId)}/projects`,
      { method: "POST", body: input }
    );
  }

  getProject(projectId: string): Promise<DataEnvelope<Project>> {
    return this.request<DataEnvelope<Project>>(`/projects/${encodeURIComponent(projectId)}`);
  }

  deleteProject(projectId: string): Promise<void> {
    return this.request<void>(`/projects/${encodeURIComponent(projectId)}`, {
      method: "DELETE",
    });
  }

  listApplications(projectId: string, cursor?: string): Promise<ListEnvelope<Application>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<Application>>(
      `/projects/${encodeURIComponent(projectId)}/applications${query}`
    );
  }

  createApplication(
    projectId: string,
    input: ApplicationCreateInput
  ): Promise<DataEnvelope<Application>> {
    return this.request<DataEnvelope<Application>>(
      `/projects/${encodeURIComponent(projectId)}/applications`,
      { method: "POST", body: input }
    );
  }

  getApplication(applicationId: string): Promise<DataEnvelope<Application>> {
    return this.request<DataEnvelope<Application>>(
      `/applications/${encodeURIComponent(applicationId)}`
    );
  }

  getApplicationSecretStatus(
    applicationId: string
  ): Promise<DataEnvelope<ApplicationSecretStatus>> {
    return this.request<DataEnvelope<ApplicationSecretStatus>>(
      `/applications/${encodeURIComponent(applicationId)}/secret`
    );
  }

  putApplicationSecret(
    applicationId: string,
    input: ApplicationSecretPutInput
  ): Promise<DataEnvelope<ApplicationSecretStatus>> {
    return this.request<DataEnvelope<ApplicationSecretStatus>>(
      `/applications/${encodeURIComponent(applicationId)}/secret`,
      { method: "PUT", body: input }
    );
  }

  deleteApplicationSecret(applicationId: string): Promise<void> {
    return this.request<void>(`/applications/${encodeURIComponent(applicationId)}/secret`, {
      method: "DELETE",
    });
  }

  testApplicationConnection(
    applicationId: string,
    checkLoginUrl = true
  ): Promise<DataEnvelope<ConnectionTestResult>> {
    return this.request<DataEnvelope<ConnectionTestResult>>(
      `/applications/${encodeURIComponent(applicationId)}/connection-test`,
      { method: "POST", body: { check_login_url: checkLoginUrl } }
    );
  }

  listRuns(applicationId: string, cursor?: string): Promise<ListEnvelope<ExplorationRun>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<ExplorationRun>>(
      `/applications/${encodeURIComponent(applicationId)}/runs${query}`
    );
  }

  createRun(
    applicationId: string,
    input: RunCreateInput = {},
    idempotencyKey?: string
  ): Promise<DataEnvelope<RunCreatedData>> {
    return this.request<DataEnvelope<RunCreatedData>>(
      `/applications/${encodeURIComponent(applicationId)}/runs`,
      {
        method: "POST",
        body: input,
        idempotencyKey: idempotencyKey || generateRequestId(),
      }
    );
  }

  getRun(runId: string): Promise<DataEnvelope<ExplorationRun>> {
    return this.request<DataEnvelope<ExplorationRun>>(`/runs/${encodeURIComponent(runId)}`);
  }

  cancelRun(runId: string): Promise<DataEnvelope<ExplorationRun>> {
    return this.request<DataEnvelope<ExplorationRun>>(
      `/runs/${encodeURIComponent(runId)}/cancel`,
      { method: "POST" }
    );
  }

  listRunEvents(runId: string, cursor?: string): Promise<ListEnvelope<RunEvent>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<RunEvent>>(
      `/runs/${encodeURIComponent(runId)}/events${query}`
    );
  }

  getEvidenceDownloadUrl(evidenceId: string): Promise<DataEnvelope<DownloadUrlData>> {
    return this.request<DataEnvelope<DownloadUrlData>>(
      `/evidence/${encodeURIComponent(evidenceId)}/download-url`
    );
  }

  listRunScreens(runId: string, cursor?: string): Promise<ListEnvelope<ScreenRecord>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<ScreenRecord>>(
      `/runs/${encodeURIComponent(runId)}/screens${query}`
    );
  }

  getRunNavigation(runId: string): Promise<DataEnvelope<NavigationGraph>> {
    return this.request<DataEnvelope<NavigationGraph>>(
      `/runs/${encodeURIComponent(runId)}/navigation`
    );
  }

  getScreen(screenId: string): Promise<DataEnvelope<ScreenRecord>> {
    return this.request<DataEnvelope<ScreenRecord>>(`/screens/${encodeURIComponent(screenId)}`);
  }

  listScreenElements(
    screenId: string,
    cursor?: string
  ): Promise<ListEnvelope<ScreenElementRecord>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<ScreenElementRecord>>(
      `/screens/${encodeURIComponent(screenId)}/elements${query}`
    );
  }

  listScreenEvidence(screenId: string): Promise<DataEnvelope<EvidenceAssetRecord[]>> {
    return this.request<DataEnvelope<EvidenceAssetRecord[]>>(
      `/screens/${encodeURIComponent(screenId)}/evidence`
    );
  }

  listRunFindings(
    runId: string,
    filters?: { screenId?: string; assertionType?: string; status?: string }
  ): Promise<ListEnvelope<FindingRecord>> {
    const params = new URLSearchParams();
    if (filters?.screenId) params.set("screen_id", filters.screenId);
    if (filters?.assertionType) params.set("assertion_type", filters.assertionType);
    if (filters?.status) params.set("status", filters.status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return this.request<ListEnvelope<FindingRecord>>(
      `/runs/${encodeURIComponent(runId)}/findings${qs}`
    );
  }

  updateFinding(
    findingId: string,
    input: FindingUpdateInput
  ): Promise<DataEnvelope<FindingRecord>> {
    return this.request<DataEnvelope<FindingRecord>>(
      `/findings/${encodeURIComponent(findingId)}`,
      { method: "PATCH", body: input }
    );
  }

  reviewFinding(
    findingId: string,
    input: FindingReviewInput
  ): Promise<DataEnvelope<FindingRecord>> {
    return this.request<DataEnvelope<FindingRecord>>(
      `/findings/${encodeURIComponent(findingId)}/review`,
      { method: "POST", body: input }
    );
  }

  getRunApis(runId: string): Promise<DataEnvelope<APIInventoryReport>> {
    return this.request<DataEnvelope<APIInventoryReport>>(
      `/runs/${encodeURIComponent(runId)}/apis`
    );
  }

  getRunFunctionalModel(runId: string): Promise<DataEnvelope<FunctionalModel>> {
    return this.request<DataEnvelope<FunctionalModel>>(
      `/runs/${encodeURIComponent(runId)}/functional-model`
    );
  }

  getRunProcesses(runId: string): Promise<DataEnvelope<ProcessModel[]>> {
    return this.request<DataEnvelope<ProcessModel[]>>(
      `/runs/${encodeURIComponent(runId)}/processes`
    );
  }

  getRunUseCases(runId: string): Promise<DataEnvelope<UseCasesPayload>> {
    return this.request<DataEnvelope<UseCasesPayload>>(
      `/runs/${encodeURIComponent(runId)}/use-cases`
    );
  }

  synthesizeRun(runId: string): Promise<DataEnvelope<SynthesisSummary>> {
    return this.request<DataEnvelope<SynthesisSummary>>(
      `/runs/${encodeURIComponent(runId)}/synthesize`,
      { method: "POST" }
    );
  }

  listOrgDocuments(
    orgId: string,
    filters?: { format?: string; status?: string; cursor?: string }
  ): Promise<ListEnvelope<DocumentRecord>> {
    const params = new URLSearchParams();
    if (filters?.format) params.set("format", filters.format);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.cursor) params.set("cursor", filters.cursor);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return this.request<ListEnvelope<DocumentRecord>>(
      `/organizations/${encodeURIComponent(orgId)}/documents${qs}`
    );
  }

  listRunDocuments(runId: string, cursor?: string): Promise<ListEnvelope<DocumentRecord>> {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<ListEnvelope<DocumentRecord>>(
      `/runs/${encodeURIComponent(runId)}/documents${query}`
    );
  }

  createRunDocument(
    runId: string,
    input: DocumentCreateInput,
    idempotencyKey?: string
  ): Promise<DataEnvelope<DocumentRecord>> {
    return this.request<DataEnvelope<DocumentRecord>>(
      `/runs/${encodeURIComponent(runId)}/documents`,
      {
        method: "POST",
        body: input,
        idempotencyKey: idempotencyKey || generateRequestId(),
      }
    );
  }

  getDocument(documentId: string): Promise<DataEnvelope<DocumentRecord>> {
    return this.request<DataEnvelope<DocumentRecord>>(
      `/documents/${encodeURIComponent(documentId)}`
    );
  }

  getDocumentDownloadUrl(documentId: string): Promise<DataEnvelope<DownloadUrlData>> {
    return this.request<DataEnvelope<DownloadUrlData>>(
      `/documents/${encodeURIComponent(documentId)}/download-url`
    );
  }

  regenerateDocument(documentId: string): Promise<DataEnvelope<DocumentRecord>> {
    return this.request<DataEnvelope<DocumentRecord>>(
      `/documents/${encodeURIComponent(documentId)}/regenerate`,
      { method: "POST" }
    );
  }
}
