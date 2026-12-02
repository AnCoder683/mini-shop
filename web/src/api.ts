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

type ApiOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

export async function api<T>(path: string, options: ApiOptions = {}): Promise<{ data: T; meta?: PageMeta }> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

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
