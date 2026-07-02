/** Временное отключение экрана входа: VITE_AUTH_DISABLED=1 при сборке фронта. */
export const AUTH_DISABLED =
  import.meta.env.VITE_AUTH_DISABLED === "1" || import.meta.env.VITE_AUTH_DISABLED === "true";

export const GUEST_USER = {
  id: "guest",
  email: "guest@local",
  name: "Гость",
  role: "admin" as const,
};
