import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, formatPrice, type PageMeta, type Product } from "../api";

const PAGE_SIZE = 12;

export function ProductsPage({ token }: { token: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (q) {
      params.set("q", q);
    }
    setError("");
    api<Product[]>(`/products?${params}`)
      .then((res) => {
        setProducts(res.data);
        setMeta(res.meta ?? null);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [q, page]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  }

  async function addToCart(product: Product) {
    setError("");
    setNotice("");
    try {
      await api("/cart/items", { method: "POST", token, body: { productId: product.id, quantity: 1 } });
      setNotice(`Đã thêm "${product.name}" vào giỏ`);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <section>
      <h2>Sản phẩm</h2>
      <form onSubmit={handleSearch} className="search">
        <input placeholder="Tìm theo tên..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        <button type="submit">Tìm</button>
      </form>

      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      {products.length === 0 && !error && <p>Không có sản phẩm nào.</p>}
      <div className="grid">
        {products.map((product) => (
          <div key={product.id} className="card">
            {product.imageUrl && <img src={product.imageUrl} alt={product.name} />}
            <div className="card-name">{product.name}</div>
            <div className="price">{formatPrice(product.price)}</div>
            <div className="muted">{product.stock > 0 ? `Còn ${product.stock}` : "Hết hàng"}</div>
            <button onClick={() => addToCart(product)} disabled={product.stock === 0}>
              Thêm vào giỏ
            </button>
          </div>
        ))}
      </div>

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
