const configuredApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

function resolveApiBaseUrl() {
  if (typeof window === "undefined") return configuredApiBaseUrl;

  const apiUrl = new URL(configuredApiBaseUrl, window.location.origin);
  const isLoopback = (hostname: string) =>
    hostname === "localhost" || hostname === "127.0.0.1";

  if (
    isLoopback(window.location.hostname) &&
    isLoopback(apiUrl.hostname)
  ) {
    apiUrl.hostname = window.location.hostname;
  }

  return apiUrl.toString().replace(/\/$/, "");
}

export const API_BASE_URL = resolveApiBaseUrl();
