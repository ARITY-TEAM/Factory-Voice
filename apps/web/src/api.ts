import { API_BASE_URL } from "./config";

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("Request failed");
  }
  return readJson<T>(response);
}

export async function apiPost<T>(
  path: string,
  body: unknown,
): Promise<T> {
  const csrf = await apiGet<{ csrfToken: string }>("/api/auth/csrf");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": csrf.csrfToken,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error("Request failed");
  }
  return readJson<T>(response);
}

