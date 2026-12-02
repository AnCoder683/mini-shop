import { useEffect, useState } from "react";
import { api, errorMessage, formatPrice, type Order, type PageMeta } from "../api";

const PAGE_SIZE = 10;

const statusLabel: Record<Order["status"], string> = {
  PENDING: "Chờ xử lý",
  SHIPPING: "Đang giao",
  DONE: "Hoàn thành",
  CANCELLED: "Đã huỷ",
};

export function OrdersPage({ token }: { token: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  async function loadOrders(pageToLoad: number) {
    try {
      const res = await api<Order[]>(`/orders/me?page=${pageToLoad}&pageSize=${PAGE_SIZE}`, { token });
      setOrders(res.data);
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    loadOrders(page);
  }, [page]);

  async function cancelOrder(orderId: number) {
    if (!window.confirm(`Huỷ đơn #${orderId}?`)) {
      return;
    }
    setError("");
    try {
      const res = await api<Order>(`/orders/${orderId}/cancel`, { method: "POST", token });
      // Thay đúng đơn vừa huỷ bằng bản mới backend trả về
      setOrders(orders.map((order) => (order.id === orderId ? res.data : order)));
    } catch (err) {
      setError(errorMessage(err));
      await loadOrders(page);
    }
  }

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <section>
      <h2>Đơn của tôi</h2>
      {error && <p className="error">{error}</p>}
      {orders.length === 0 && !error && <p>Chưa có đơn nào.</p>}

      {orders.map((order) => (
        <div key={order.id} className="order">
          <div className="order-head">
            <strong>Đơn #{order.id}</strong>
            <span className={`status status-${order.status}`}>{statusLabel[order.status]}</span>
            <span className="muted">{new Date(order.createdAt).toLocaleString("vi-VN")}</span>
            <span className="price">{formatPrice(order.total)}</span>
            {order.status === "PENDING" && <button onClick={() => cancelOrder(order.id)}>Huỷ đơn</button>}
          </div>
          <ul>
            {order.items.map((item) => (
              <li key={item.productId}>
                {item.name} × {item.quantity} — {formatPrice(item.price)}
              </li>
            ))}
          </ul>
        </div>
      ))}

      {meta && meta.total > 0 && (
        <div className="pager">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1}>
            ‹ Trước
          </button>
          <span>
            Trang {page} / {totalPages}
          </span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Sau ›
          </button>
        </div>
      )}
    </section>
  );
}
