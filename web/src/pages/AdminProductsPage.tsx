import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, formatPrice, type AdminProduct, type PageMeta } from "../api";

const PAGE_SIZE = 20;

const emptyForm = { name: "", sku: "", price: "", stock: "", imageUrl: "" };

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadProducts() {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (q) {
      params.set("q", q);
    }
    try {
      const res = await api<AdminProduct[]>(`/admin/products?${params}`);
      setProducts(res.data);
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    loadProducts();
  }, [q, page]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      // Giá/kho gửi dạng số; backend chỉ nhận số nguyên, sai thì trả 400 kèm lỗi từng field
      const body = {
        name: form.name,
        sku: form.sku,
        price: Number(form.price),
        stock: Number(form.stock),
        imageUrl: form.imageUrl.trim() === "" ? null : form.imageUrl,
      };
      const res = await api<AdminProduct>("/admin/products", { method: "POST", body });
      setNotice(`Đã thêm "${res.data.name}"`);
      setForm(emptyForm);
      // SP mới nhất đứng đầu → về trang 1, bỏ lọc để thấy ngay
      setSearchInput("");
      if (page === 1 && q === "") {
        await loadProducts();
      } else {
        setPage(1);
        setQ("");
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  // PATCH trả về SP đã sửa → thay đúng dòng đó trong danh sách
  async function updateProduct(id: number, changes: Partial<AdminProduct>) {
    setError("");
    setNotice("");
    try {
      const res = await api<AdminProduct>(`/admin/products/${id}`, { method: "PATCH", body: changes });
      setProducts(products.map((p) => (p.id === id ? res.data : p)));
      setNotice(`Đã lưu "${res.data.name}"`);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  }

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <section>
      <h2>Quản lý sản phẩm</h2>

      <form onSubmit={handleCreate} className="admin-form">
        <input
          placeholder="Tên"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
          maxLength={200}
        />
        <input
          placeholder="SKU"
          value={form.sku}
          onChange={(e) => setForm({ ...form, sku: e.target.value })}
          required
          maxLength={50}
        />
        <input
          placeholder="Giá (đồng)"
          type="number"
          min={0}
          step={1}
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          required
        />
        <input
          placeholder="Kho"
          type="number"
          min={0}
          step={1}
          value={form.stock}
          onChange={(e) => setForm({ ...form, stock: e.target.value })}
          required
        />
        <input
          placeholder="URL ảnh (không bắt buộc)"
          value={form.imageUrl}
          onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
          maxLength={500}
        />
        <button type="submit" className="primary">
          Thêm sản phẩm
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <form onSubmit={handleSearch} className="search">
        <input placeholder="Tìm theo tên..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        <button type="submit">Tìm</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Tên</th>
            <th>SKU</th>
            <th>Giá</th>
            <th>Kho</th>
            <th>Trạng thái</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <AdminProductRow key={product.id} product={product} onUpdate={updateProduct} />
          ))}
        </tbody>
      </table>
      {products.length === 0 && <p>Không có sản phẩm nào.</p>}

      {meta && (
        <div className="pager">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1}>
            ‹ Trước
          </button>
          <span>
            Trang {page} / {totalPages} ({meta.total} sản phẩm)
          </span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Sau ›
          </button>
        </div>
      )}
    </section>
  );
}

type RowProps = {
  product: AdminProduct;
  onUpdate: (id: number, changes: Partial<AdminProduct>) => Promise<boolean>;
};

// Mỗi dòng giữ ô giá/kho riêng; bấm "Lưu" mới gửi PATCH, chỉ gửi field đã đổi
function AdminProductRow({ product, onUpdate }: RowProps) {
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));

  // Backend trả bản mới (hoặc tải trang khác) → ô nhập theo số mới
  useEffect(() => {
    setPrice(String(product.price));
    setStock(String(product.stock));
  }, [product.price, product.stock]);

  const changed = Number(price) !== product.price || Number(stock) !== product.stock;

  async function save() {
    const changes: Partial<AdminProduct> = {};
    if (Number(price) !== product.price) {
      changes.price = Number(price);
    }
    if (Number(stock) !== product.stock) {
      changes.stock = Number(stock);
    }
    const ok = await onUpdate(product.id, changes);
    if (!ok) {
      setPrice(String(product.price));
      setStock(String(product.stock));
    }
  }

  return (
    <tr className={product.isActive ? "" : "inactive"}>
      <td>{product.id}</td>
      <td>{product.name}</td>
      <td>{product.sku}</td>
      <td>
        <input className="qty wide" type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} />
        <div className="muted">{formatPrice(product.price)}</div>
      </td>
      <td>
        <input className="qty" type="number" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} />
      </td>
      <td>{product.isActive ? "Đang bán" : "Đã ẩn"}</td>
      <td>
        <div className="actions">
          <button onClick={save} disabled={!changed}>
            Lưu
          </button>
          <button onClick={() => onUpdate(product.id, { isActive: !product.isActive })}>
            {product.isActive ? "Ẩn" : "Hiện"}
          </button>
        </div>
      </td>
    </tr>
  );
}
