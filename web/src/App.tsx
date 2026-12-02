import { useState } from "react";
import { api, type User } from "./api";
import { AuthPage } from "./pages/AuthPage";
import { CartPage } from "./pages/CartPage";
import { OrdersPage } from "./pages/OrdersPage";
import { ProductsPage } from "./pages/ProductsPage";

type Page = "products" | "cart" | "orders";

// Access token chỉ giữ trong state (bộ nhớ): tải lại trang là mất, phải đăng nhập lại.
// Tự gọi /auth/refresh để giữ đăng nhập làm ở 6.3
export function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("products");

  function handleLoggedIn(accessToken: string, loggedInUser: User) {
    setToken(accessToken);
    setUser(loggedInUser);
    setPage("products");
  }

  async function handleLogout() {
    // Xoá refresh token trong DB + cookie; lỗi cũng vẫn đăng xuất phía trình duyệt
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // bỏ qua
    }
    setToken(null);
    setUser(null);
  }

  if (!token || !user) {
    return <AuthPage onLoggedIn={handleLoggedIn} />;
  }

  return (
    <div className="container">
      <header className="header">
        <strong>mini-shop</strong>
        <nav>
          <button className={page === "products" ? "tab active" : "tab"} onClick={() => setPage("products")}>
            Sản phẩm
          </button>
          <button className={page === "cart" ? "tab active" : "tab"} onClick={() => setPage("cart")}>
            Giỏ hàng
          </button>
          <button className={page === "orders" ? "tab active" : "tab"} onClick={() => setPage("orders")}>
            Đơn của tôi
          </button>
        </nav>
        <span className="user">
          {user.name} ({user.email})
          <button onClick={handleLogout}>Đăng xuất</button>
        </span>
      </header>

      <main>
        {page === "products" && <ProductsPage token={token} />}
        {page === "cart" && <CartPage token={token} onOrdered={() => setPage("orders")} />}
        {page === "orders" && <OrdersPage token={token} />}
      </main>
    </div>
  );
}
