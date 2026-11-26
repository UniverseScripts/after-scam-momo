import type {
  AccessRequest,
  AccessView,
  Actor,
  CaseView,
  ErrorCode,
  FreezeDraft,
  MessageCheck,
  PackName,
  PackView,
  Step,
  StepCode,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
  ) {
    super(code);
  }
}

async function call<T>(method: string, path: string, opts: { body?: unknown; actor?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Demo-User": opts.actor ?? "victim" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, "NETWORK");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, (data.code as ErrorCode) ?? "BAD_REQUEST");
  return data as T;
}

export const api = {
  reset: () => call<void>("POST", "/reset"),
  actors: () => call<Actor[]>("GET", "/actors"),
  getCase: () => call<CaseView>("GET", "/case"),
  intake: (evidence_ids: string[]) => call<CaseView>("POST", "/intake", { body: { evidence_ids } }),
  setStep: (code: StepCode, done: boolean) => call<Step[]>("PATCH", `/checklist/${code}`, { body: { done } }),
  pack: (party: PackName, actor = "victim") => call<PackView>("GET", `/packs/${party}`, { actor }),
  share: (party: PackName) => call<AccessView>("POST", `/packs/${party}/share`),
  access: () => call<AccessView>("GET", "/access"),
  withdraw: (party: string) => call<AccessView>("POST", `/access/${party}/withdraw`),
  checkMessage: (input: { text?: string; preset_id?: string }) =>
    call<MessageCheck>("POST", "/messages/check", { body: input }),
  requests: () => call<AccessRequest[]>("GET", "/requests"),
  createRequest: (reason: string, actor: string) =>
    call<AccessRequest>("POST", "/requests", { body: { scope: "full_pack", reason }, actor }),
  approve: (id: string, actor: string) => call<AccessRequest>("POST", `/requests/${id}/approve`, { actor }),
  freezeDraft: () => call<FreezeDraft>("GET", "/actions/freeze-request"),
  sendFreeze: (actor: string) => call<FreezeDraft>("POST", "/actions/freeze-request/send", { actor }),
};
