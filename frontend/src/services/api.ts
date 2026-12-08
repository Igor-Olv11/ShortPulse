import { LinkStatsResponse, ShortLink, User } from '../types/api';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('shortpulse_token');
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined)
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  if (!res.ok) {
    let message = 'Erro inesperado na requisição.';
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      // ignora erro de parse JSON
    }
    throw new ApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  register(email: string, senha: string) {
    return request<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, senha })
    });
  },

  login(email: string, senha: string) {
    return request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha })
    });
  },

  getMe() {
    return request<{ user: User }>('/api/auth/me');
  },

  listLinks() {
    return request<{ links: ShortLink[] }>('/api/links');
  },

  createLink(payload: { url_original: string; alias?: string; expira_em?: string | null }) {
    return request<{ link: ShortLink }>('/api/links', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  updateLink(
    id: number,
    payload: { url_original?: string; ativo?: boolean; expira_em?: string | null }
  ) {
    return request<{ link: ShortLink }>(`/api/links/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },

  deleteLink(id: number) {
    return request<{ deleted: boolean; id: number }>(`/api/links/${id}`, {
      method: 'DELETE'
    });
  },

  getLinkStats(id: number, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    return request<LinkStatsResponse>(`/api/links/${id}/stats${qs ? `?${qs}` : ''}`);
  }
};
