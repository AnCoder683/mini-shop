# mini-shop

Backend bán hàng nhỏ: Express + TypeScript, Prisma + PostgreSQL, Zod, Vitest + Supertest.

## API

Response (trừ `/health`): thành công `{ success: true, data, meta? }` (`meta` = `{ total, page, pageSize }`, chỉ cho danh sách);
lỗi `{ success: false, code, message, errors? }`.

Mã lỗi chung: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### Auth

| Method | Path | Ai gọi | Thành công | Lỗi riêng |
|---|---|---|---|---|
| POST | `/auth/register` | ai cũng được | 201 | 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | ai cũng được | 200 + access token, cookie refresh | 401 `INVALID_CREDENTIALS` |
| POST | `/auth/refresh` | có cookie refresh | 200 + access token mới | 401 `INVALID_REFRESH_TOKEN` |
| POST | `/auth/logout` | có cookie refresh | 200 | — |
| GET | `/me` | đã đăng nhập | 200 | 401 |

### Sản phẩm

| Method | Path | Ai gọi | Body / Query | Thành công | Lỗi |
|---|---|---|---|---|---|
| POST | `/admin/products` | ADMIN | `name, sku, price, stock, imageUrl?` | 201 + sản phẩm | 400, 401, 403, 409 `SKU_TAKEN` |
| PATCH | `/admin/products/:id` | ADMIN | field nào gửi thì sửa field đó, thêm `isActive` | 200 + sản phẩm | 400, 401, 403, 404 `PRODUCT_NOT_FOUND`, 409 `SKU_TAKEN` |
| GET | `/admin/products` | ADMIN | `page, pageSize, q, sort` | 200 + meta (cả SP đã ẩn, có `isActive`) | 400, 401, 403 |
| GET | `/products` | ai cũng được | `page, pageSize, q, sort` | 200 + meta (chỉ SP active, field `id, name, sku, price, stock, imageUrl`) | 400 |
| GET | `/products/:id` | ai cũng được | — | 200 + sản phẩm | 400, 404 `PRODUCT_NOT_FOUND` (không có hoặc đã ẩn) |

Ẩn/hiện sản phẩm: `PATCH /admin/products/:id` với `{ "isActive": false }` hoặc `true`. Không có DELETE vì đơn hàng cũ còn trỏ tới sản phẩm.

**Field**

| Field | Quy tắc |
|---|---|
| `name` | trim, 1–200 ký tự |
| `sku` | trim + viết hoa, 1–50 ký tự, chỉ `A-Z 0-9 -`, unique (`abc-1` trùng `ABC-1`) |
| `price` | số nguyên (đồng), 0 – 1.000.000.000 (cột `Int` Postgres tối đa ~2,1 tỷ) |
| `stock` | số nguyên, 0 – 1.000.000 |
| `imageUrl` | không bắt buộc, URL `http/https`, tối đa 500 ký tự, `null` = xoá ảnh |
| `isActive` | chỉ sửa qua PATCH, tạo mới mặc định `true` |

Số gửi dạng chuỗi (`"1000"`) hoặc số lẻ (`1.5`) → 400. PATCH body rỗng → 400. Field lạ bị bỏ qua.

**Query danh sách**

| Param | Mặc định | Hợp lệ |
|---|---|---|
| `page` | 1 | số nguyên 1 – 1.000.000 |
| `pageSize` | 20 | số nguyên 1–100 |
| `q` | không lọc | trim, tối đa 100 ký tự, tìm trong `name` không phân biệt hoa thường; rỗng = không lọc; `%` `_` là ký tự thường |
| `sort` | mới nhất trước (`id` giảm dần) | `price_asc`, `price_desc` (khoá phụ `id` để phân trang ổn định) |

Giá trị sai → 400 (không tự đổi về mặc định). `page` vượt quá số trang → 200 với `data: []`.
`:id` không phải số nguyên dương → 400.

### Giỏ hàng

| Method | Path | Ai gọi | Body | Thành công | Lỗi |
|---|---|---|---|---|---|
| GET | `/cart` | đã đăng nhập | — | 200 + giỏ | 401 |
| POST | `/cart/items` | đã đăng nhập | `productId, quantity` | 200 + dòng giỏ (đã có thì cộng dồn `quantity`) | 400, 401, 404 `PRODUCT_NOT_FOUND`, 409 `INSUFFICIENT_STOCK` |
| PATCH | `/cart/items/:productId` | đã đăng nhập | `quantity` (gán, không cộng) | 200 + giỏ | 400, 401, 404 `PRODUCT_NOT_FOUND` / `CART_ITEM_NOT_FOUND`, 409 `INSUFFICIENT_STOCK` |
| DELETE | `/cart/items/:productId` | đã đăng nhập | — | 200 + giỏ | 400, 401, 404 `CART_ITEM_NOT_FOUND` |

Giỏ = `{ items: [{ productId, name, price, imageUrl, isActive, quantity, lineTotal }], total }`, xếp theo thứ tự thêm vào.
Giá là giá hiện tại của sản phẩm. Sản phẩm đã ẩn vẫn hiện (`isActive: false`) nhưng không tính vào `total`. Giỏ rỗng → `items: []`, `total: 0`.

`productId` số nguyên dương; `quantity` số nguyên 1–1.000. Giỏ luôn của user trong token, không nhận `userId` từ URL/body:
sản phẩm không có trong giỏ của mình (kể cả nằm trong giỏ người khác) → 404.

- Sản phẩm không tồn tại hoặc đã ẩn → 404 `PRODUCT_NOT_FOUND` khi thêm/sửa; DELETE vẫn luôn xoá được.
- Vượt kho → 409 `INSUFFICIENT_STOCK` (`"Only N left in stock"`): POST so `đang có trong giỏ + thêm` với `stock`, PATCH so `quantity` mới.
  Chỉ để báo sớm, giỏ không giữ hàng; kiểm tra kho thật khi đặt hàng.

### Đơn hàng

| Method | Path | Ai gọi | Body | Thành công | Lỗi |
|---|---|---|---|---|---|
| POST | `/orders` | đã đăng nhập | `voucherCode?` (không cần gửi body) | 201 + đơn | 400 (`CART_EMPTY` hoặc sai body), 401, 409 `PRODUCT_UNAVAILABLE` / `INSUFFICIENT_STOCK` / `CART_CHANGED` / `VOUCHER_INVALID` / `VOUCHER_SOLD_OUT` |
| GET | `/orders/me` | đã đăng nhập | `page, pageSize` | 200 + meta (đơn của mình, mới nhất trước) | 400, 401 |
| GET | `/orders/:id` | đã đăng nhập | — | 200 + đơn | 400, 401, 404 `ORDER_NOT_FOUND` (không có hoặc của người khác) |
| POST | `/orders/:id/cancel` | đã đăng nhập | — | 200 + đơn `CANCELLED`, hoàn kho và lượt mã giảm giá | 400, 401, 404 `ORDER_NOT_FOUND`, 409 `ORDER_NOT_CANCELLABLE` |
| GET | `/admin/orders` | ADMIN | `page, pageSize, status?` | 200 + meta (mọi đơn, kèm `user`) | 400, 401, 403 |
| PATCH | `/admin/orders/:id/status` | ADMIN | `status` | 200 + đơn (sang `CANCELLED` thì hoàn kho và lượt mã giảm giá) | 400, 401, 403, 404 `ORDER_NOT_FOUND`, 409 `INVALID_STATUS_TRANSITION` |

Đơn tạo từ giỏ của user trong token: xoá giỏ → trừ lượt mã giảm giá (nếu có) → tạo `Order` + `OrderItem` → trừ kho, trong một transaction.
Client chỉ gửi được mã giảm giá;
tên và giá chép từ sản phẩm lúc đặt (snapshot), `total` do server cộng. Giỏ có món đã ẩn → 409, không tạo đơn.
Một giỏ chỉ tạo một đơn: hai request cùng lúc thì một cái 201, cái kia 409 `CART_CHANGED`.

Mã giảm giá (`{ "voucherCode": "SALE10" }`):
- Không phân biệt hoa thường, bỏ khoảng trắng hai đầu. Chuỗi rỗng → 400. Trong DB, `Voucher.code` phải lưu viết hoa.
- Không tồn tại hoặc hết hạn → 409 `VOUCHER_INVALID`; hết lượt → 409 `VOUCHER_SOLD_OUT`. Không tạo đơn, kho và giỏ giữ nguyên.
- Giảm tối đa bằng tiền hàng nên `total` không âm; `discountAmount` là số tiền giảm thật.
- Huỷ đơn (khách hay admin) thì trả lại một lượt cho mã, đúng một lần.
- Chưa có API quản lý mã: tạo trực tiếp bằng Prisma.

Đơn = `{ id, status, total, voucherCode, discountAmount, createdAt, items: [{ productId, name, price, quantity }] }`, `status` mới tạo là `PENDING`.

Trạng thái: `PENDING → SHIPPING → DONE`, hoặc `PENDING → CANCELLED`. Khách chỉ huỷ được đơn `PENDING` của mình.

## Chạy thử giao diện (thư mục `web/`)

React + Vite, chỉ để demo. Vite proxy các đường dẫn API sang backend `localhost:3000`, nên trình duyệt thấy trang và API cùng một origin.

```bash
npm run dev                 # backend, cổng 3000
npm --prefix web install    # lần đầu
npm --prefix web run dev    # giao diện, mở http://localhost:5173
```

Access token chỉ giữ trong bộ nhớ: tải lại trang thì phải đăng nhập lại.
