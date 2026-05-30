/** Resolve API paths — backend is mounted at /api on Vercel and locally. */
export function apiUrl(path) {
  return path;
}

/** Parse JSON safely so empty/HTML error pages don't crash the UI. */
export async function parseJsonResponse(response) {
  const text = await response.text();
  if (!text) {
    throw new Error(`Server returned an empty response (${response.status}). Check backend env vars and logs.`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Server returned an invalid response (${response.status}). The API may be unreachable.`);
  }
}
