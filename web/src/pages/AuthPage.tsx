import { useState, type FormEvent } from "react";
import { api, errorMessage, type User } from "../api";

type Props = { onLoggedIn: (accessToken: string, user: User) => void };

export function AuthPage({ onLoggedIn }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Đăng ký xong thì đăng nhập luôn bằng chính email/mật khẩu vừa nhập
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: { email, name, password } });
      }
      const { data } = await api<{ accessToken: string; user: User }>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      onLoggedIn(data.accessToken, data.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth">
      <h1>mini-shop</h1>
      <div className="tabs">
        <button className={mode === "login" ? "tab active" : "tab"} onClick={() => setMode("login")}>
          Đăng nhập
        </button>
        <button className={mode === "register" ? "tab active" : "tab"} onClick={() => setMode("register")}>
          Đăng ký
        </button>
      </div>

      <form onSubmit={handleSubmit} className="form">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {mode === "register" && (
          <label>
            Tên
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </label>
        )}
        <label>
          Mật khẩu {mode === "register" && <small>(8–72 ký tự)</small>}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === "register" ? 8 : 1}
            maxLength={72}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="primary" disabled={loading}>
          {loading ? "Đang xử lý..." : mode === "login" ? "Đăng nhập" : "Đăng ký"}
        </button>
      </form>
    </div>
  );
}
