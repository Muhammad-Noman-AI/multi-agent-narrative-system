import { API_BASE } from "../lib/api";

// Audience members are anonymous: the browser keeps a random id so votes count once per person.
const CLIENT_KEY = "unscripted-live-client";

export function clientId() {
  try {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now();
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

function headers(hostKey) {
  return {
    "Content-Type": "application/json",
    "X-Client-Id": clientId(),
    ...(hostKey ? { "X-Host-Key": hostKey } : {}),
  };
}

async function call(path, { method = "GET", body, hostKey } = {}) {
  const res = await fetch(`${API_BASE}/api/live/${path}`, {
    method,
    headers: headers(hostKey),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Error ${res.status}`);
  return data;
}

export const liveApi = {
  room: (code) => call(encodeURIComponent(code)),
  suggest: (code, kind, text, author, hostKey) =>
    call(`${encodeURIComponent(code)}/suggest`, { method: "POST", body: { kind, text, author }, hostKey }),
  vote: (code, id) => call(`${encodeURIComponent(code)}/vote/${id}`, { method: "POST" }),
  remove: (code, id, hostKey) => call(`${encodeURIComponent(code)}/suggestions/${id}`, { method: "DELETE", hostKey }),
};

export function joinUrl(code) {
  return `${window.location.origin}/live/${code}`;
}

// Quick ideas so nobody stares at an empty box.
export const SHOUT_IDEAS = [
  "I saw everything, I'll be the witness!",
  "Just settle it, we're all getting late!",
  "Somebody call the police!",
];
export const EVENT_IDEAS = [
  "It suddenly starts pouring rain",
  "A TV news reporter arrives with a camera",
  "The power goes out on the whole street",
];
