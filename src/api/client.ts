import type { SettlementInput } from "../game/scoring";

const API_BASE = import.meta.env.VITE_API_BASE ?? `${import.meta.env.BASE_URL}api`;

export type User = {
  id: number;
  username: string;
  role: "admin" | "player";
  beans: number;
  disabled: boolean;
};

export type ApiClient = {
  token: string | null;
  setToken(token: string | null): void;
  login(username: string, password: string): Promise<User>;
  me(): Promise<User>;
  createGame(): Promise<{ gameId: string }>;
  settleGame(gameId: string, payload: SettlementInput & { startedAt: string; endedAt: string; summary: Record<string, unknown> }): Promise<{
    actualDelta: number;
    balanceBefore: number;
    balanceAfter: number;
  }>;
  dailyGrant(): Promise<{ balanceAfter: number }>;
  recentGames(): Promise<{ games: Array<Record<string, unknown>> }>;
  listUsers(): Promise<{ users: User[] }>;
  createUser(username: string, password: string, beans: number): Promise<{ user: User }>;
  adjustBeans(userId: number, delta: number, reason: string): Promise<{ balanceAfter: number }>;
};

export function createApiClient(initialToken: string | null): ApiClient {
  let token = initialToken;
  async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers ?? {})
      }
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(detail || response.statusText);
    }
    return response.json() as Promise<T>;
  }
  return {
    get token() {
      return token;
    },
    setToken(next) {
      token = next;
      if (next) localStorage.setItem("doudizhu.token", next);
      else localStorage.removeItem("doudizhu.token");
    },
    async login(username, password) {
      const data = await request<{ token: string; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      this.setToken(data.token);
      return data.user;
    },
    async me() {
      return (await request<{ user: User }>("/me")).user;
    },
    async createGame() {
      return request("/games", { method: "POST", body: "{}" });
    },
    async settleGame(gameId, payload) {
      return request(`/games/${gameId}/settle`, { method: "POST", body: JSON.stringify(payload) });
    },
    async dailyGrant() {
      return request("/beans/daily-grant", { method: "POST", body: "{}" });
    },
    async recentGames() {
      return request("/games/recent");
    },
    async listUsers() {
      return request("/admin/users");
    },
    async createUser(username, password, beans) {
      return request("/admin/users", { method: "POST", body: JSON.stringify({ username, password, beans }) });
    },
    async adjustBeans(userId, delta, reason) {
      return request(`/admin/users/${userId}/adjust-beans`, { method: "POST", body: JSON.stringify({ delta, reason }) });
    }
  };
}
