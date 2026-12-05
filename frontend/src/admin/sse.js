import { API_BASE, uiLanguage } from '../lib/api';

/**
 * POST a JSON body and read a Server-Sent Events reply ("data: {...}\n\n" lines).
 * Calls onEvent(event) for each event; resolves when the stream ends. Throws on HTTP errors.
 */
export async function postSSE(path, { token, body, signal, onEvent }) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-UI-Lang': uiLanguage() },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    let detail = `Request failed (${res.status})`;
    try { detail = (await res.json()).detail || detail; } catch { /* not JSON */ }
    throw new Error(detail);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop();
    for (const part of parts) {
      if (part.startsWith('data: ')) onEvent(JSON.parse(part.slice(6)));
    }
  }
}
