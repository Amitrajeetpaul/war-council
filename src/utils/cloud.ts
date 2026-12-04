export interface CloudUser {
  id: string;
  email: string;
  name: string;
}

export interface SyncDoc<T = unknown> {
  id: string;
  data: T;
  updatedAt: number;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as any).error || `Request failed (${res.status}).`);
  return body as T;
}

export const cloud = {
  me: () => call<{ user: CloudUser | null }>('/auth/me'),
  register: (email: string, password: string, name: string) =>
    call<{ user: CloudUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    call<{ user: CloudUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => call<{ ok: true }>('/auth/logout', { method: 'POST' }),
  pull: () => call<Record<string, SyncDoc | SyncDoc[]>>('/sync'),
  put: (kind: string, data: unknown, id?: string) =>
    call<{ ok: true }>(`/sync/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    }),
  remove: (kind: string, id: string) =>
    call<{ ok: true }>(`/sync/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
