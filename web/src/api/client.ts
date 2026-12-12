export const API_BASE = "/api/v1";

export interface ProblemFieldError {
  field: string;
  message: string;
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  request_id: string;
  errors?: ProblemFieldError[] | Record<string, string | string[]>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem | null;

  constructor(status: number, problem: Problem | null) {
    super(problem?.detail ?? `Request failed with status ${status}.`);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }

  fieldErrors(): Record<string, string> {
    const errors = this.problem?.errors;
    if (!errors) {
      return {};
    }
    if (Array.isArray(errors)) {
      return Object.fromEntries(errors.map((item) => [item.field, item.message]));
    }
    return Object.fromEntries(
      Object.entries(errors).map(([field, value]) => [
        field,
        Array.isArray(value) ? value[0] : value,
      ]),
    );
  }
}

function isProblem(value: unknown): value is Problem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<Problem>;
  return (
    typeof candidate.detail === "string" &&
    typeof candidate.code === "string" &&
    typeof candidate.status === "number"
  );
}

async function readProblem(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  return new ApiError(response.status, isProblem(body) ? body : null);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "same-origin",
    ...init,
    headers: {
      Accept: "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw await readProblem(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

let csrfPromise: Promise<string> | null = null;

export function resetCsrfToken(): void {
  csrfPromise = null;
}

async function csrfToken(): Promise<string> {
  if (!csrfPromise) {
    csrfPromise = request<{ data: { csrf_token: string } }>("/auth/csrf").then(
      (body) => body.data.csrf_token,
    );
    csrfPromise.catch(() => {
      csrfPromise = null;
    });
  }
  return csrfPromise;
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { method: "GET", signal });
}

export async function apiSend<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const token = await csrfToken();
  return request<T>(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": token,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiUpload<T>(
  method: "POST" | "PATCH",
  path: string,
  form: FormData,
): Promise<T> {
  const token = await csrfToken();
  return request<T>(path, {
    method,
    headers: { "X-CSRF-Token": token },
    body: form,
  });
}

export const apiPost = <T>(path: string, body?: unknown) =>
  apiSend<T>("POST", path, body);
export const apiPatch = <T>(path: string, body?: unknown) =>
  apiSend<T>("PATCH", path, body);
export const apiPut = <T>(path: string, body?: unknown) =>
  apiSend<T>("PUT", path, body);
export const apiDelete = <T>(path: string, body?: unknown) =>
  apiSend<T>("DELETE", path, body);
