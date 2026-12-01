// Small JSON wrapper around authFetch: sends/parses JSON and turns error responses
// into Error objects carrying the server's message (e.g. "calories must be ...").

export const SERVER_DOWN_MESSAGE =
  "Can't reach the Lift Off server. Make sure the backend is running (cd server && npm start).";

export async function apiJson(authFetch, url, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await authFetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(SERVER_DOWN_MESSAGE); // network error: nothing answered at all
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON body
  }
  if (!res.ok) {
    if (data?.error) throw new Error(data.error);
    // Our API always answers errors with JSON. A 5xx without it means the dev proxy
    // could not reach the backend (it is not running).
    if (res.status >= 500) throw new Error(SERVER_DOWN_MESSAGE);
    throw new Error(`Request failed (${res.status})`);
  }
  return data;
}
