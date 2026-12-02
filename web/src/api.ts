// Gọi API backend. Mọi response có dạng { success, data, meta? } hoặc { success: false, code, message, errors? }

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ---------- Access token ----------
// Giữ trong biến của module (bộ nhớ), không lưu localStorage: tải lại trang là mất,
// lúc đó App gọi refreshAccessToken() để lấy lại bằng cookie refresh (httpOnly, JS không đọc được).
let accessToken: string | null = null;
// App đăng ký hàm này: refresh hỏng → xoá đăng nhập, về trang đăng nhập
let onSessionExpired: () => void = () => {};

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setOnSessionExpired(handler: () => void) {
  onSessionExpired = handler;
}

// Đổi cookie refresh lấy access token mới. Cookie path=/auth nên trình duyệt tự gửi kèm;
// cùng origin (qua proxy Vite) nên không cần credentials: "include".
// Trả về true/false, không ném lỗi: người gọi tự quyết định làm gì khi hỏng
export async function refreshAccessToken() {
  try {
    const res = await fetch("/auth/refresh", { method: "POST" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return false;
    }
    accessToken = json.data.accessToken;
    return true;
  } catch {
    return false;
  }
}

type ApiOptions = {
  method?: string;
  body?: unknown;
};

function sendRequest(path: string, options: ApiOptions) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }
  return fetch(path, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<{ data: T; meta?: PageMeta }> {
  const hadToken = accessToken !== null;
  let res = await sendRequest(path, options);

  // 6.3: access token hết hạn → 401. Đổi token mới đúng MỘT lần rồi gửi lại đúng request đó MỘT lần.
  // Không áp cho /auth/... (đăng nhập sai mật khẩu cũng là 401, không phải hết hạn).
  // Gửi lại vẫn 401 hoặc refresh hỏng → hết phiên, về trang đăng nhập (không lặp vô hạn)
  if (res.status === 401 && hadToken && !path.startsWith("/auth/")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await sendRequest(path, options);
    }
    if (!refreshed || res.status === 401) {
      accessToken = null;
      onSessionExpired();
      throw new ApiError(401, "SESSION_EXPIRED", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
    }
  }

  const json = await res.json().catch(() => null);
  if (!json || !json.success) {
    let message = json?.message ?? `Request failed (${res.status})`;
    // Lỗi validate: ghép lỗi từng field để người dùng biết sửa chỗ nào
    if (json?.errors?.length) {
      const details = json.errors.map((e: { field: string; message: string }) => `${e.field}: ${e.message}`);
      message += ` — ${details.join("; ")}`;
    }
    throw new ApiError(res.status, json?.code ?? "UNKNOWN", message);
  }
  return { data: json.data as T, meta: json.meta };
}

export function errorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong";
}

export function formatPrice(value: number) {
  return `${value.toLocaleString("vi-VN")} đ`;
}

// ---------- Kiểu dữ liệu từ backend ----------

export type PageMeta = { total: number; page: number; pageSize: number };

export type User = { id: number; email: string; name: string; role: "USER" | "ADMIN" };

export type Product = {
  id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  imageUrl: string | null;
};

export type CartItem = {
  productId: number;
  name: string;
  price: number;
  imageUrl: string | null;
  isActive: boolean;
  quantity: number;
  lineTotal: number;
};

export type Cart = { items: CartItem[]; total: number };

export type OrderStatus = "PENDING" | "SHIPPING" | "DONE" | "CANCELLED";

export type Order = {
  id: number;
  status: OrderStatus;
  total: number;
  createdAt: string;
  items: { productId: number; name: string; price: number; quantity: number }[];
};

// Admin xem sản phẩm: thêm isActive (gồm cả SP đã ẩn)
export type AdminProduct = Product & { isActive: boolean };

// Admin xem đơn: thêm người đặt
export type AdminOrder = Order & { user: { id: number; email: string; name: string } };
