import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000/api";

// ---- token storage -------------------------------------------------------
const ACCESS_KEY = "access";
const REFRESH_KEY = "refresh";

export const tokens = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  save({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

// ---- axios instance ------------------------------------------------------
const api = axios.create({ baseURL: API_URL });

// Attach the access token to every request (unless the call opts out with skipAuth).
api.interceptors.request.use((config) => {
  if (tokens.access && !config.skipAuth) {
    config.headers.Authorization = `Bearer ${tokens.access}`;
  }
  return config;
});

// Several requests can fail with 401 at the same time: they all wait for ONE refresh.
let refreshPromise = null;

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/auth/token/refresh/`, { refresh: tokens.refresh })
      .then(({ data }) => {
        tokens.save(data);
        return data.access;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const sentToken = Boolean(original?.headers?.Authorization);

    // Only handle "401 with a token we sent", once per request.
    if (error.response?.status !== 401 || !original || original._retry || !sentToken) {
      return Promise.reject(error);
    }
    original._retry = true;

    // 1) Access token expired -> get a new one and replay the request.
    if (tokens.refresh) {
      try {
        await refreshAccessToken();
        return api(original);
      } catch {
        // refresh token expired or invalid: fall through to "session over"
      }
    }

    // 2) Session is over: forget the tokens, tell the app, and replay the request
    //    without a token, so public pages (events, contests) keep working.
    tokens.clear();
    window.dispatchEvent(new Event("auth:logout"));
    original.skipAuth = true;
    original.headers.delete("Authorization");
    return api(original);
  },
);

export default api;
