import { useEffect, useState } from "react";
import { api, errorMessage, formatPrice, type AdminOrder, type OrderStatus, type PageMeta } from "../api";

const PAGE_SIZE = 20;

const statusLabel: Record<OrderStatus, string> = {
  PENDING: "Chờ xử lý",
  SHIPPING: "Đang giao",
  DONE: "Hoàn thành",
  CANCELLED: "Đã huỷ",
};

// Giống bảng allowedNextStatuses ở backend, chỉ để biết vẽ nút nào.
// Backend vẫn kiểm tra lại: frontend sai thì vẫn nhận 409, không đổi bậy được
const nextActions: Record<OrderStatus, { status: OrderStatus; label: string }[]> = {
  PENDING: [
    { status: "SHIPPING", label: "Giao hàng" },
    { status: "CANCELLED", label: "Huỷ" },
  ],
  SHIPPING: [{ status: "DONE", label: "Hoàn thành" }],
  DONE: [],
  CANCELLED: [],
};

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  async function loadOrders() {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (status) {
      params.set("status", status);
    }
    try {
      const res = await api<AdminOrder[]>(`/admin/orders?${params}`);
      setOrders(res.data);
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    loadOrders();
  }, [status, page]);

  async function changeStatus(order: AdminOrder, newStatus: OrderStatus) {
    if (newStatus === "CANCELLED" && !window.confirm(`Huỷ đơn #${order.id}? Kho sẽ được hoàn lại.`)) {
      return;
    }
    setError("");
    try {
      const res = await api<AdminOrder>(`/admin/orders/${order.id}/status`, {
        method: "PATCH",
        
        body: { status: newStatus },
      });
      setOrders(orders.map((o) => (o.id === order.id ? res.data : o)));
    } catch (err) {
      // 409: có người khác vừa đổi đơn này → tải lại để thấy trạng thái thật
      setError(errorMessage(err));
      await loadOrders();
    }
  }

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <section>
      <h2>Quản lý đơn hàng</h2>
      <div className="search">
        <label>
          Trạng thái{" "}
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as OrderStatus | "");
            }}
          >
            <option value="">Tất cả</option>
            <option value="PENDING">Chờ xử lý</option>
            <option value="SHIPPING">Đang giao</option>
            <option value="DONE">Hoàn thành</option>
            <option value="CANCELLED">Đã huỷ</option>
          </select>
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {orders.length === 0 && !error && <p>Không có đơn nào.</p>}

      {orders.map((order) => (
        <div key={order.id} className="order">
          <div className="order-head">
            <strong>Đơn #{order.id}</strong>
            <span className={`status status-${order.status}`}>{statusLabel[order.status]}</span>
            <span>{order.user.email}</span>
            <span className="muted">{new Date(order.createdAt).toLocaleString("vi-VN")}</span>
            <span className="price">{formatPrice(order.total)}</span>
            {nextActions[order.status].map((action) => (
              <button key={action.status} onClick={() => changeStatus(order, action.status)}>
                {action.label}
              </button>
            ))}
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
            Trang {page} / {totalPages} ({meta.total} đơn)
          </span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Sau ›
          </button>
        </div>
      )}
    </section>
  );
}
