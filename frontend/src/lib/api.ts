import axios from "axios";
import { AUTH_DISABLED } from "./config";

export const api = axios.create({
  baseURL: "/api",
});

const TOKEN_KEY = "ap_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (!AUTH_DISABLED && error.response?.status === 401) {
      setToken(null);
      if (location.pathname !== "/login") location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export function apiError(e: unknown): string {
  if (axios.isAxiosError(e)) {
    return e.response?.data?.error || e.message;
  }
  return e instanceof Error ? e.message : "Неизвестная ошибка";
}
