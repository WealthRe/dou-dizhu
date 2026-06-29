import { FormEvent, useState } from "react";
import type { ApiClient, User } from "../api/client";

export function LoginPage({ api, onLogin }: { api: ApiClient; onLogin: (user: User) => void }) {
  const [username, setUsername] = useState(localStorage.getItem("doudizhu.username") ?? "player1");
  const [password, setPassword] = useState("playerpass");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await api.login(username, password);
      localStorage.setItem("doudizhu.username", username);
      onLogin(user);
    } catch {
      setError("登录失败，请检查账号或密码");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mobile-page login-page">
      <section className="brand-block">
        <p className="eyebrow">欢乐豆单机局</p>
        <h1>斗地主</h1>
        <p>手机浏览器打开就能玩，电脑自动陪打。</p>
      </section>
      <form className="panel login-form" onSubmit={submit}>
        <label>
          账号
          <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
        </label>
        <label>
          密码
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" />
        </label>
        {error && <p className="error-text">{error}</p>}
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? "登录中" : "登录"}
        </button>
      </form>
    </main>
  );
}
