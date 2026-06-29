import { Play, Shield } from "lucide-react";
import type { ApiClient, User } from "../api/client";
import { BeanBalance } from "../ui/BeanBalance";

export function HomePage({
  api,
  user,
  onUser,
  onStart,
  onAdmin
}: {
  api: ApiClient;
  user: User;
  onUser: (user: User) => void;
  onStart: () => void;
  onAdmin: () => void;
}) {
  async function grant() {
    const result = await api.dailyGrant();
    onUser({ ...user, beans: result.balanceAfter });
  }

  return (
    <main className="mobile-page home-page">
      <section className="home-hero">
        <p className="eyebrow">欢迎回来，{user.username}</p>
        <h1>开一局</h1>
        <BeanBalance beans={user.beans} />
      </section>
      <section className="action-stack">
        <button className="primary-button huge" onClick={onStart}>
          <Play size={20} />
          开始游戏
        </button>
        {user.beans < 2000 && (
          <button className="secondary-button" onClick={grant}>
            领取今日补豆到 3000
          </button>
        )}
        {user.role === "admin" && (
          <button className="secondary-button" onClick={onAdmin}>
            <Shield size={18} />
            管理员后台
          </button>
        )}
      </section>
    </main>
  );
}
