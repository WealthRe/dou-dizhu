import { FormEvent, useEffect, useState } from "react";
import type { ApiClient, User } from "../api/client";

export function AdminPage({ api, onBack }: { api: ApiClient; onBack: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("playerpass");
  const [beans, setBeans] = useState(10000);

  async function load() {
    setUsers((await api.listUsers()).users);
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    await api.createUser(username, password, beans);
    setUsername("");
    await load();
  }

  async function adjust(user: User, delta: number) {
    await api.adjustBeans(user.id, delta, "管理员调整");
    await load();
  }

  return (
    <main className="mobile-page admin-page">
      <header className="page-header">
        <button className="ghost-button" onClick={onBack}>
          返回
        </button>
        <h1>管理员</h1>
      </header>
      <form className="panel admin-form" onSubmit={create}>
        <input placeholder="新用户账号" value={username} onChange={(event) => setUsername(event.target.value)} />
        <input placeholder="初始密码" value={password} onChange={(event) => setPassword(event.target.value)} />
        <input type="number" value={beans} onChange={(event) => setBeans(Number(event.target.value))} />
        <button className="primary-button" type="submit">
          创建用户
        </button>
      </form>
      <section className="user-list">
        {users.map((user) => (
          <article className="user-row" key={user.id}>
            <div>
              <strong>{user.username}</strong>
              <span>{user.role}</span>
            </div>
            <b>{user.beans.toLocaleString()}</b>
            <button onClick={() => adjust(user, 5000)}>+5000</button>
            <button onClick={() => adjust(user, -Math.min(1000, user.beans))}>-1000</button>
          </article>
        ))}
      </section>
    </main>
  );
}
