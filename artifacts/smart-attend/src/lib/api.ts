// Override the custom fetch to include auth token automatically
const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

export function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem("sa_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Patch the global fetch for API calls
const originalFetch = window.fetch;
window.fetch = function (input, init) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url;
  if (url.includes("/api/")) {
    const token = localStorage.getItem("sa_token");
    if (token) {
      init = init ?? {};
      init.headers = {
        ...(init.headers as Record<string, string> ?? {}),
        Authorization: `Bearer ${token}`,
      };
    }
  }
  return originalFetch(input, init);
};
