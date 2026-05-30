/** API base path — local dev uses Vite proxy; Vercel Services mounts backend at /_/backend */
export function apiUrl(path) {
  if (import.meta.env.DEV) return path;
  if (path.startsWith('/api')) return `/_/backend${path}`;
  return `/_/backend/api${path.startsWith('/') ? path : `/${path}`}`;
}
