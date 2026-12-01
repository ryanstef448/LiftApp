// Small JSON wrapper around authFetch: sends/parses JSON and turns error responses
// into Error objects carrying the server's message (e.g. "calories must be ...").
export async function apiJson(authFetch, url, { method = 'GET', body } = {}) {
  const res = await authFetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON body
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}
