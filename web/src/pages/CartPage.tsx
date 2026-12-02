import { useEffect, useState } from "react";
import { api, errorMessage, formatPrice, type Cart } from "../api";

type Props = { token: string; onOrdered: () => void };

export function CartPage({ token, onOrdered }: Props) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadCart() {
    try {
      const res = await api<Cart>("/cart", { token });
      setCart(res.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    loadCart();
  }, []);

  // PATCH/DELETE trả về cả giỏ mới → gán thẳng, không cần gọi lại GET /cart.
  // Trả về false khi không sửa được → ô nhập quay về số cũ
  async function changeQuantity(productId: number, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Số lượng phải là số nguyên từ 1 trở lên");
      return false;
    }
    setError("");
    try {
      const res = await api<Cart>(`/cart/items/${productId}`, { method: "PATCH", token, body: { quantity } });
      setCart(res.data);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  }

  async function removeItem(productId: number) {
    setError("");
    try {
      const res = await api<Cart>(`/cart/items/${productId}`, { method: "DELETE", token });
      setCart(res.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function placeOrder() {
    setError("");
    setLoading(true);
    try {
      await api("/orders", { method: "POST", token });
      onOrdered();
    } catch (err) {
      // 409 hết hàng / sản phẩm đã ẩn: giỏ vẫn còn nguyên, tải lại để thấy số mới
      setError(errorMessage(err));
      await loadCart();
    } finally {
      setLoading(false);
    }
  }

  if (!cart) {
    return <section>{error ? <p className="error">{error}</p> : <p>Đang tải...</p>}</section>;
  }

  return (
    <section>
      <h2>Giỏ hàng</h2>
      {error && <p className="error">{error}</p>}
      {cart.items.length === 0 ? (
        <p>Giỏ hàng trống.</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Giá</th>
                <th>Số lượng</th>
                <th>Thành tiền</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cart.items.map((item) => (
                <tr key={item.productId} className={item.isActive ? "" : "inactive"}>
                  <td>
                    {item.name}
                    {!item.isActive && <div className="error">Ngừng bán — xoá khỏi giỏ để đặt hàng</div>}
                  </td>
                  <td>{formatPrice(item.price)}</td>
                  <td>
                    <input
                      type="number"
                      min={1}
                      className="qty"
                      defaultValue={item.quantity}
                      // key đổi theo quantity → ô nhập vẽ lại với số mới khi backend trả về
                      key={item.quantity}
                      onBlur={async (e) => {
                        const input = e.target;
                        const value = Number(input.value);
                        if (value !== item.quantity) {
                          const ok = await changeQuantity(item.productId, value);
                          // Sửa bị từ chối (vd 409 vượt kho) → hiện lại số đang có trong giỏ
                          if (!ok) {
                            input.value = String(item.quantity);
                          }
                        }
                      }}
                    />
                  </td>
                  <td>{formatPrice(item.lineTotal)}</td>
                  <td>
                    <button onClick={() => removeItem(item.productId)}>Xoá</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="total">Tổng: {formatPrice(cart.total)}</p>
          <button className="primary" onClick={placeOrder} disabled={loading}>
            {loading ? "Đang đặt..." : "Đặt hàng"}
          </button>
        </>
      )}
    </section>
  );
}
