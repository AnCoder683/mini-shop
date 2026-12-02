import { useEffect, useState } from "react";
import { api, refreshAccessToken, setAccessToken, setOnSessionExpired, type User } from "./api";
import { AdminOrdersPage } from "./pages/AdminOrdersPage";
import { AdminProductsPage } from "./pages/AdminProductsPage";
import { AuthPage } from "./pages/AuthPage";
import { CartPage } from "./pages/CartPage";
import { OrdersPage } from "./pages/OrdersPage";
import { ProductsPage } from "./pages/ProductsPage";

type Page = "products" | "cart" | "orders" | "admin-products" | "admin-orders";

// Access token nằm trong api.ts (bộ nhớ). App chỉ giữ user đang đăng nhập.
export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("products");
  // Lúc mới mở trang: đang thử lấy lại đăng nhập bằng cookie refresh, chưa biết có đăng nhập không
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    // api() gọi hàm này khi refresh hỏng → về trang đăng nhập
    setOnSessionExpired(() => setUser(null));

    // F5: access token trong bộ nhớ đã mất, nhưng cookie refresh (7 ngày) vẫn còn
    // → đổi lấy access token mới, rồi GET /me để biết user là ai
    async function restoreSession() {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        try {
          const res = await api<User>("/me");
          setUser(res.data);
        } catch {
          setAccessToken(null);
        }
      }
      setCheckingSession(false);
    }
    restoreSession();
  }, []);

  function handleLoggedIn(accessToken: string, loggedInUser: User) {
    setAccessToken(accessToken);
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
    setAccessToken(null);
    setUser(null);
  }

  if (checkingSession) {
    return <p className="container">Đang tải...</p>;
  }

  if (!user) {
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
          {/* Chỉ ẩn nút cho đẹp; chặn thật là authorize("ADMIN") ở backend (403) */}
          {user.role === "ADMIN" && (
            <>
              <button
                className={page === "admin-products" ? "tab active" : "tab"}
                onClick={() => setPage("admin-products")}
              >
                QL sản phẩm
              </button>
              <button
                className={page === "admin-orders" ? "tab active" : "tab"}
                onClick={() => setPage("admin-orders")}
              >
                QL đơn hàng
              </button>
            </>
          )}
        </nav>
        <span className="user">
          {user.name} ({user.email})
          <button onClick={handleLogout}>Đăng xuất</button>
        </span>
      </header>

      <main>
        {page === "products" && <ProductsPage />}
        {page === "cart" && <CartPage onOrdered={() => setPage("orders")} />}
        {page === "orders" && <OrdersPage />}
        {page === "admin-products" && user.role === "ADMIN" && <AdminProductsPage />}
        {page === "admin-orders" && user.role === "ADMIN" && <AdminOrdersPage />}
      </main>
    </div>
  );
}
