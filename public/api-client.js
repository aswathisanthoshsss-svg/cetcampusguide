/* ============================================================
   CET Campus Guide — api-client.js
   Thin wrapper around fetch() for talking to server.js.
   Every call goes to /api/* and uses the httpOnly auth cookie.
   ============================================================ */

const API_BASE = "/api";

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

const api = {
  health: () => apiRequest("/health"),
  session: () => apiRequest("/session"),

  login: (email, password) =>
    apiRequest("/auth/login", { method: "POST", body: { email, password } }),

  signup: (payload) =>
    apiRequest("/auth/register", { method: "POST", body: payload }),

  logout: () => apiRequest("/auth/logout", { method: "POST" }),

  getProfile: () => apiRequest("/profile"),
  saveProfile: (payload) =>
    apiRequest("/profile", { method: "POST", body: payload }),

  getCet: () => apiRequest("/cet"),
  getContacts: () => apiRequest("/contacts"),
  getHods: () => apiRequest("/hods"),
  getFacilities: () => apiRequest("/facilities"),
  getStyleGuide: () => apiRequest("/style-guide"),

  getGuide: () => apiRequest("/guide"),
  saveGuide: (payload) =>
    apiRequest("/guide", { method: "POST", body: payload }),

  getLocations: () => apiRequest("/locations"),
  createLocation: (payload) =>
    apiRequest("/locations", { method: "POST", body: payload }),
  updateLocation: (id, payload) =>
    apiRequest(`/locations/${encodeURIComponent(id)}`, { method: "PUT", body: payload }),
  deleteLocation: (id) =>
    apiRequest(`/locations/${encodeURIComponent(id)}`, { method: "DELETE" })
};

window.CETApi = api;
