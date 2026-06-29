import { useEffect, useMemo, useState } from "react";
import { createApiClient, User } from "../api/client";
import { AdminPage } from "./AdminPage";
import { GameTable } from "./GameTable";
import { HomePage } from "./HomePage";
import { LoginPage } from "./LoginPage";

type Page = "login" | "home" | "game" | "admin";

export function App() {
  const api = useMemo(() => createApiClient(localStorage.getItem("doudizhu.token")), []);
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("login");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!api.token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((nextUser) => {
        setUser(nextUser);
        setPage("home");
      })
      .catch(() => api.setToken(null))
      .finally(() => setLoading(false));
  }, [api]);

  if (loading) {
    return (
      <main className="app-shell">
        <section className="loading-panel">
          <h1>斗地主</h1>
          <p>正在载入。</p>
        </section>
      </main>
    );
  }

  if (!user || page === "login") {
    return (
      <LoginPage api={api} onLogin={(nextUser) => { setUser(nextUser); setPage("home"); }} />
    );
  }

  if (page === "game") {
    return (
      <GameTable api={api} user={user} onUser={setUser} onExit={() => setPage("home")} />
    );
  }

  if (page === "admin") {
    return (
      <AdminPage api={api} onBack={() => setPage("home")} />
    );
  }

  return (
    <HomePage api={api} user={user} onUser={setUser} onStart={() => setPage("game")} onAdmin={() => setPage("admin")} />
  );
}
