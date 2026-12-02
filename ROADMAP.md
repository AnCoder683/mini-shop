# Roadmap — mini-shop

**Đang ở đâu:** Xong Mốc 1 (auth) và Mốc 2 (sản phẩm), kể cả Tự kiểm tra. Auth ở `src/modules/auth/`: access JWT 15 phút trong body, refresh ngẫu nhiên 7 ngày trong cookie `httpOnly` `path=/auth`, DB chỉ lưu hash; `authenticate` (401) + `authorize(role)` (403) ở `src/middlewares/auth.ts`; `GET /me` ở `src/modules/users/`; test HTTP ở `tests/auth.test.ts` (`beforeEach` xoá bảng trên DB test). Products ở `src/modules/products/`: router admin dùng `authenticate` + `authorize("ADMIN")`; sku trùng → `P2002` → 409 `SKU_TAKEN`; `listProducts(query, { onlyActive })` (where → orderBy có `id` làm khoá phụ → skip/take → `count` + `findMany` song song), `q` escape `%` `_`; `@@index([price])` cho sort giá (Seq Scan + Sort 2,19 ms → Index Scan + Incremental Sort 0,16 ms trên 10.000 SP); `npm run seed:products` seed 10.000 SP `SEED-` trên DB dev. Chưa có test tự động cho products. Lưu ý: cần `JWT_ACCESS_SECRET` trong `.env`; Prisma 7 `migrate dev` không tự `generate`; khi có thêm file test chạm DB thì cân nhắc `fileParallelism: false`. Mốc 3 (giỏ hàng) xong 3.1–3.4, kể cả Tự kiểm tra: `CartItem` (`id` + unique `(userId, productId)`, Cascade); `src/modules/cart/`: `GET /cart` (giá sống từ Product, SP ẩn không tính total), `POST /cart/items` (`upsert` + `increment`), `PATCH`/`DELETE /cart/items/:productId`; userId luôn từ token; lỗi: `P2025` → 404 `CART_ITEM_NOT_FOUND`, SP không có/ẩn → 404 `PRODUCT_NOT_FOUND`, vượt kho → 409 `INSUFFICIENT_STOCK` (chỉ báo sớm, có khe hở khi chen nhau, chặn thật ở Mốc 4). Mốc 4: xong 4.1 (`prisma/schema.prisma`: enum `OrderStatus`, `Order` lưu `total`, `OrderItem` chép `name` + `price` lúc mua; Order→User Restrict, OrderItem→Order Cascade, OrderItem→Product Restrict). Xong 4.2: `POST /orders` (`src/modules/orders/`, `createOrder`: đọc giỏ → 400 `CART_EMPTY` / 409 `PRODUCT_UNAVAILABLE` → tạo Order + OrderItem → `for` trừ kho → xoá giỏ). Xong 4.3: 3 bước ghi bọc trong `prisma.$transaction(async (tx) => ...)`, bên trong dùng `tx.`; phần đọc/kiểm tra giỏ ở ngoài. Xong 4.4: trừ kho bằng `tx.product.updateMany({ where: { id, stock: { gte: qty } } })`, `count === 0` → 409 `INSUFFICIENT_STOCK` → rollback cả đơn. Xong 4.5: 2 request cùng lúc khi kho 1 → 1 × 201 + 1 × 409, kho 0 (không đổi code). DB dev: admin + user `order-demo@example.com` (id 33) + `order-demo2@example.com` (id 34); giỏ user 33 còn Trà xanh × 1; Trà xanh kho 0, Cà phê sữa 4; đơn 12–23 là đơn thử (13, 17, 18 là đơn lỗi kho âm; 21, 22 do lần chạy sai lệnh, không phải tranh nhau). Xong 4.6: `tests/orders.test.ts` 4 test (thành công; thiếu kho → 409 + rollback; kho vừa đủ → 0; 2 request cùng lúc → 201 + 409); `vitest.config.ts` có `fileParallelism: false`; `beforeEach` của `auth.test.ts` xoá cả Order/Cart. Đã giảng lại 4.6 (2026-11-30). Xong Mốc 4, kể cả câu kiểm tra 4.6 và Tự kiểm tra (2026-12-01). 3.5: AI đã viết `tests/cart.test.ts` 3 test (cộng dồn 3 + 2 → 5; giỏ 3 + thêm 3 > kho 5 → 409, giỏ giữ 3; B `PATCH`/`DELETE` món trong giỏ A → 404, giỏ A giữ nguyên), cả bộ 11 test xanh 3 lần. Xong 3.5 (đã review: 3 chỗ làm hỏng, mỗi chỗ đỏ đúng 1 test). Mốc 5: xong 5.1 (`src/modules/orders/`: `orders.schema.ts` mới; `listMyOrders` lọc `where: { userId }`, `createdAt desc` + `id desc`, `count` + `findMany` song song; `getMyOrder` dùng `findFirst({ where: { id, userId } })` → null → 404 `ORDER_NOT_FOUND`; route `/me` khai báo trước `/:id`). Test cho 5.1 để ở 5.4. Đã trả lời câu kiểm tra 5.1 (thứ tự route). Xong 5.2: `POST /orders/:id/cancel` → `cancelMyOrder` trong `$transaction`: `tx.order.updateMany({ where: { id, userId, status: "PENDING" } })` → `count 0` thì `findFirst` báo 404 `ORDER_NOT_FOUND` / 409 `ORDER_NOT_CANCELLABLE`; rồi `for` OrderItem → `tx.product.update` `increment` kho (SP ẩn vẫn hoàn). DB dev: đơn 16 đã huỷ, Trà xanh kho 2, Cà phê sữa 5. Đã trả lời câu kiểm tra 5.2 (2 request huỷ cùng lúc) và giảng khối `if (result.count === 0)` trong `cancelMyOrder` (2026-12-02). Xong 5.3 (2026-12-02): `orders.admin.routes.ts` mount `/admin/orders` (`authenticate` + `authorize("ADMIN")`); `GET /` → `listAllOrders` (không lọc userId, `?status=` tuỳ chọn, kèm `user` id/email/name); `PATCH /:id/status` → `updateOrderStatus` trong `$transaction`: `findUnique` → 404 → bảng `allowedNextStatuses` (PENDING → SHIPPING/CANCELLED, SHIPPING → DONE) → 409 `INVALID_STATUS_TRANSITION` → `updateMany` có điều kiện status cũ (`count 0` → 409) → CANCELLED thì `restoreStock(tx, orderId)` (tách từ 5.2, khách huỷ cũng dùng). DB dev: user thử `admin-demo-53@example.com`, đơn 25–30, SP 10006 kho 165. Đã trả lời câu kiểm tra 5.3 (bỏ điều kiện status cũ → 2 admin cùng huỷ → kho hoàn 2 lần). Đã commit 5.2 + 5.3 (`4b69efa`). Xong 5.4 (2026-12-02): `tests/orders.test.ts` thêm 4 test (helper `placeOrder`, `getStock`): A xem đơn B → 404 giống `/999999`; B huỷ đơn A → 404, đơn PENDING, kho giữ; huỷ SHIPPING → 409; huỷ PENDING → 200 + hoàn kho, huỷ lại → 409 kho không cộng thêm. Cả bộ 15 test. Đã commit 5.4 (`b933eea`). Câu kiểm tra 5.4: tôi đã tự tracing (2026-12-02), không hỏi lại. Bỏ qua Tự kiểm tra Mốc 5 (tôi chọn, 2026-12-02). Xong Mốc 5. Mốc 6: xong 6.1 (2026-12-02): `web/` (React + Vite, `package.json` riêng, giữ backend ở gốc); `vite.config.ts` proxy `/auth /me /products /cart /orders /admin` → `localhost:3000` (không cần CORS); `src/api.ts` (`api()` gắn token, ném `ApiError` với `message` backend); `App.tsx` giữ token trong state, chuyển trang bằng state (không router); `pages/` Auth, Products, Cart, Orders. `.claude/launch.json` có `api` + `web`. Đã commit 6.1. **Bắt đầu bằng: 6.2 (trang admin: sản phẩm, đơn hàng).**

Stack: Express + TypeScript, Prisma + PostgreSQL (Docker), Zod, Vitest + Supertest, React + Vite.

Quy ước response (trừ `/health`): thành công `{ success: true, data, meta? }` (`meta` chỉ cho danh sách: total, page, pageSize);
lỗi `{ success: false, code, message, errors? }` (`errors` chỉ cho lỗi validate). Lỗi nghiệp vụ: `throw new HttpError(status, code, message)`.

Quy tắc: làm theo thứ tự. Mỗi việc có dòng **Mong đợi** — tôi tự viết (hoặc sửa) trước khi AI code,
xong thì tự chạy thử xem có đúng không. Xong Mốc 5 là đủ đưa vào CV; Mốc 6–7 làm cho đẹp.
Mỗi mốc khoảng 3–5 buổi.

## Nghiệp vụ (bản đầu, không thêm)

- Khách: đăng ký/đăng nhập, xem/tìm sản phẩm, giỏ hàng, đặt hàng, xem/huỷ đơn của mình.
- Admin: thêm/sửa/ẩn sản phẩm, xem tất cả đơn, đổi trạng thái đơn.
- Đơn: `PENDING → SHIPPING → DONE`, hoặc `PENDING → CANCELLED`. Chỉ huỷ được khi `PENDING`.
- Không có: thanh toán, mã giảm giá, đánh giá, nhiều kho, upload ảnh (dùng URL ảnh).

---

## Mốc 0 — Khung project
- [x] 0.1 `git init`, Express + TS, `GET /health`. Mong đợi: `curl /health` → `{"status":"ok"}`
- [x] 0.2 Docker Postgres + Prisma, model `User`, migration đầu. Mong đợi: thấy bảng `User` trong psql
- [x] 0.3 Seed 1 admin. Mong đợi: chạy seed 2 lần vẫn chỉ 1 admin
- [x] 0.4 Vitest + Supertest, DB test riêng, 1 test cho `/health`

**Tự kiểm tra:** `generate`, `migrate dev`, `seed` mỗi lệnh làm gì? Sửa `schema.prisma` mà chỉ chạy `generate` thì DB có đổi không?

## Mốc 1 — Đăng nhập
- [x] 1.1 Đăng ký: email (trim + lowercase), name, password (8–72 ký tự, hash bcrypt); email trùng → 409
- [x] 1.2 Đăng nhập → access token (15 phút) + refresh token (7 ngày, lưu DB, gửi bằng cookie `httpOnly`)
- [x] 1.3 `POST /auth/refresh` → access token mới; `POST /auth/logout` → xoá refresh token trong DB
- [x] 1.4 Middleware `authenticate` + `authorize('ADMIN')`, `GET /me`
- [x] 1.5 Test HTTP: đăng ký thành công, email trùng 409, sai mật khẩu 401. AI viết, **tôi review**: giải thích từng test bắt lỗi gì + cố ý làm hỏng code để thấy test đỏ

**Tự kiểm tra:** Vì sao lưu refresh token trong DB mà access token thì không? Logout xong, access token cũ còn dùng được không, tới khi nào?

## Mốc 2 — Sản phẩm
- [x] 2.1 Model `Product` (name, sku unique, price Int (đồng), stock Int, isActive). Admin tạo/sửa/ẩn
- [x] 2.2 `GET /products`: chỉ sản phẩm active, phân trang, tìm theo tên, sắp xếp theo giá
- [x] 2.3 Index: chọn cột cần index cho 2.2, seed ~10.000 sản phẩm, so thời gian trước/sau.
      Mong đợi: thêm `@@index([price])` → câu danh sách sắp theo giá từ `Seq Scan` + `Sort` (10.006 dòng, ~2 ms) sang `Index Scan` (~20 dòng, nhanh hơn rõ);
      câu mặc định, câu `q` và `count` không đổi; không index `isActive` (90% true, không loại được bao nhiêu) và `name` (`%q%` không dùng được); dữ liệu trả về trước/sau giống hệt
- [x] 2.4 Trước khi code, **tôi viết bảng API** (method, path, body, mã lỗi) cho mốc này

**Tự kiểm tra:** Vì sao giá lưu `Int` (đồng) thay vì `Float`? Cột nào bạn index, vì sao không index tất cả?

## Mốc 3 — Giỏ hàng
- [x] 3.1 Model `CartItem` (userId, productId, quantity), `@@unique([userId, productId])` (đã thử khoá chính ghép `@@id`, quay lại `id` + `@@unique` cho thống nhất với các bảng khác). Mong đợi: migrate xong có bảng `CartItem` (id, userId, productId, quantity, createdAt, updatedAt); chèn tay 2 dòng cùng userId + productId → DB báo lỗi unique; xoá user → các dòng giỏ của user đó mất theo. Kết quả: đúng cả 3 (trùng → lỗi `CartItem_userId_productId_key`, FK `ON DELETE CASCADE` cho cả user và product); không thêm `@@index([userId])` vì index của unique đã bắt đầu bằng `userId`
- [x] 3.2 Thêm vào giỏ: đã có → cộng số lượng (upsert). Mong đợi: thêm 2 lần cùng sản phẩm → 1 dòng, quantity = tổng. Kết quả: `POST /cart/items` đúng. Bản đơn giản (findUnique → cộng trong Node → update/create) gửi 10 request cùng lúc: SP có sẵn 2 → 9 (đúng 12, lost update), SP mới → 5 + một 500 (P2002). Bản `upsert` + `increment` = 1 câu `INSERT ... ON CONFLICT DO UPDATE SET quantity = quantity + n` → 12 và 10, không 500
- [x] 3.3 Sửa số lượng, xoá khỏi giỏ, xem giỏ (kèm tổng tiền). Mong đợi: Trà xanh × 2 + Cà phê sữa × 1 → `GET /cart` 2 dòng có tên, giá, số lượng, thành tiền + `total`; `PATCH /cart/items/1 {quantity: 5}` → gán 5 (không cộng); `DELETE /cart/items/1` → còn Cà phê sữa; giỏ rỗng → `items: []`, `total: 0`; user B không thấy/sửa/xoá được giỏ A. Kết quả (giá thật 30.000/20.000): 80.000 → 170.000 → 20.000; B PATCH/DELETE sp 1 → 404, giỏ A không đổi; SP ẩn vẫn hiện `isActive: false`, không tính vào total. Đường dẫn dùng `:productId` + userId từ token (không dùng `:id` dòng giỏ); không tìm trước rồi mới sửa, bắt `P2025` → 404
- [x] 3.4 Lỗi: sản phẩm không tồn tại/đã ẩn → 404, quantity ≤ 0 → 400, quantity sau khi cộng dồn/sửa > `stock` → 409 `INSUFFICIENT_STOCK` (chỉ để báo sớm; chặn thật ở Mốc 4 khi đặt hàng). Mong đợi: SP không tồn tại/đã ẩn → 404, quantity 0/-1 → 400, giỏ 8 (kho 10): +2 → 10, +1 → 409; PATCH 11 → 409, 10 → 200; kho 0 → 409. Kết quả: đúng hết, giỏ không đổi khi lỗi; SP trong giỏ bị ẩn: PATCH → 404, DELETE vẫn được. Dùng lại `getActiveProduct`; POST đọc số đang có để so nhưng vẫn ghi bằng `increment`
- [x] 3.5 Test HTTP giỏ hàng (làm sau Mốc 4): thêm 2 lần cộng dồn, vượt kho 409, user B sửa/xoá giỏ A → 404. AI viết, **tôi review** như 1.5. Kết quả: `tests/cart.test.ts` 3 test xanh; bỏ `increment` → `expected 2 to be 5`; bỏ `currentQuantity +` → 200 thay 409; xoá theo `productId` thôi → 200 thay 404

**Tự kiểm tra:** `@@unique([userId, productId])` giống bài email trùng ở chỗ nào?

## Mốc 4 — Đặt hàng (trọng tâm: transaction)
Đi từng bước, mỗi bước chạy thử thấy kết quả rồi mới sang bước sau.
- [x] 4.1 Model `Order` (userId, status, total) + `OrderItem` (productId, quantity, **giá lúc mua**, tên lúc mua) Mong đợi: migrate xong có enum `OrderStatus` (PENDING, SHIPPING, DONE, CANCELLED), bảng `Order` (id, userId, status mặc định PENDING, total, createdAt, updatedAt) và `OrderItem` (id, orderId, productId, name, price, quantity); chèn tay đơn Trà xanh 30.000 × 2 (total 60.000) rồi đổi Product thành 35.000 "Trà xanh 500ml" → đơn vẫn 30.000 "Trà xanh", total 60.000, còn giỏ × 2 ra "Trà xanh 500ml" 70.000; xoá Product có trong đơn → DB báo lỗi; xoá Order → OrderItem mất theo; xoá User có đơn → DB báo lỗi; OrderItem trỏ productId không tồn tại → lỗi khoá ngoại; status `'DONEE'` → lỗi enum. Kết quả: đúng hết (chạy psql trong `BEGIN … ROLLBACK` trên DB dev): status mặc định PENDING; đổi giá/tên → đơn vẫn 60.000 "Trà xanh", giỏ 70.000 "Trà xanh 500ml"; xoá Product/User → lỗi `OrderItem_productId_fkey`/`Order_userId_fkey`; xoá Order → OrderItem 1 → 0; productId không tồn tại → lỗi khoá ngoại (lần đầu dùng 9999 không lỗi vì DB dev có 10.000 SP seed); `'DONEE'` → `invalid input value for enum`
      Trước khi code: giảng lại vì sao lưu giá lúc mua (giỏ đọc giá sống: tăng giá 30k → 35k thì giỏ 60k → 70k; đơn mà làm vậy thì đơn cũ đổi tiền theo), tôi tự giải thích lại
- [x] 4.2 Viết `POST /orders` **chưa có transaction**: tạo đơn → trừ kho → xoá giỏ.
      Cố tình làm bước "trừ kho" lỗi giữa chừng, xem DB: đơn đã tạo nhưng kho chưa trừ → thấy vấn đề
      Mong đợi: giỏ có Trà xanh × 2 (30.000, kho 10) + Cà phê sữa × 1 (20.000, kho 5) → `POST /orders` → 201, đơn `PENDING`, total 80.000, 2 `OrderItem` chép đúng tên và giá; kho còn 8 và 4; giỏ rỗng. Giỏ rỗng → 400 `CART_EMPTY`. Giỏ có món đã ẩn → 409, không tạo đơn. Cố tình cho lỗi ngay sau khi trừ kho Trà xanh (trước Cà phê sữa) → client nhận 500, nhưng DB: đơn + 2 OrderItem vẫn được tạo, kho Trà xanh 8 nhưng Cà phê sữa vẫn 5, giỏ vẫn còn → dữ liệu lệch nhau. Kết quả: đúng hết. Trace bằng VS Code debugger (BP dòng 57/64/70) + Prisma Studio: dừng ở dòng 64 (hàm chưa xong, curl còn chờ) đã thấy đơn 8 trong DB; dòng 70 Trà xanh 8 (`updatedAt` mới), Cà phê sữa 5; sau 500 không ai dọn. Bấm đặt lại → thêm đơn mồ côi, kho trừ tiếp
- [x] 4.3 Bọc bằng `prisma.$transaction`, làm lỗi lại. Mong đợi: không có gì được lưu. Kết quả: đúng (user 32, giỏ Trà xanh × 2). Trace BP dòng 61/68/74: ở 68 Variables có `createdOrder.id = 10` nhưng Studio `Order` trống; ở 74 Studio Trà xanh vẫn 10; sau 500 → 0 đơn, Trà xanh 10, giỏ còn, không còn transaction mở. Gỡ `throw` → 201, đơn id 11 (id 10 bị rollback "tiêu" mất), Trà xanh 8, giỏ rỗng. Lần trace đầu lỗi vì transaction hết giờ (mặc định 5 giây) (đã tạm nâng timeout lúc trace, đã gỡ)
- [x] 4.4 Không cho kho âm: trừ kho bằng `updateMany({ where: { id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })`,
      `count === 0` → hết hàng → rollback, trả 409
      Mong đợi: user 31 giỏ Trà xanh × 2 + Cà phê sữa × 1; admin sửa kho Trà xanh còn 1 (giả lập người khác đã mua sau khi bỏ vào giỏ) → `POST /orders` → 409 `INSUFFICIENT_STOCK`, message có tên "Trà xanh"; DB không đổi: không thêm đơn, Trà xanh vẫn 1, Cà phê sữa vẫn 5, giỏ còn nguyên. Kho đủ → 201 như 4.3. Kho bằng đúng số trong giỏ (2) → 201, kho về 0. Kết quả (user 33 thay user 31 vì đã dọn user rác): code cũ → 201, đơn 13, Trà xanh −1; code mới → 409 `Not enough stock for "Trà xanh"`, vẫn đơn 12/13/14, Trà xanh 1, Cà phê sữa 5, giỏ còn 2 món; kho 2 → 201 đơn 16 (id 15 bị lần 409 rollback tiêu mất), Trà xanh 0, Cà phê sữa 4, giỏ rỗng
- [x] 4.5 Thử đồng thời: sản phẩm còn 1, gửi 2 request đặt cùng lúc. Mong đợi: 1 thành công, 1 nhận 409, kho = 0. Kết quả: user 33 + 34 mỗi người giỏ Trà xanh × 1, kho 1, bắn `curl ... & curl ... & wait`. Bản tạm "đọc → so → trừ" (+ chờ 1s) → 2 × 201 (đơn 17, 18 cùng `createdAt`), kho −1. Bản 4.4 (+ chờ 1s) → 201 đơn 19 + 409, kho 0, giỏ người thua còn. Bản 4.4 thật (không chờ) → 201 đơn 23 + 409, kho 0. Không đổi code (4.4 đã đúng)
- [x] 4.6 Test HTTP cho 4.3–4.5. Kết quả: 4 test xanh (chạy 3 lần đều xanh). Làm hỏng thử: `tx.` → `prisma.` ở bước trừ kho → test thiếu kho đỏ (Trà xanh 8 thay vì 10). Bản "đọc → so → trừ" không có chờ → vẫn xanh (2 request hiếm khi chen nhau); thêm chờ 1s → test đồng thời đỏ (2 × 201). Đã trả code về

**Tự kiểm tra:** Vì sao lưu giá trong `OrderItem` thay vì lấy từ `Product`? Nếu "đọc stock rồi kiểm tra trong code rồi mới update" thì 2 request cùng lúc sai thế nào, vì sao 4.4 không bị?

## Mốc 5 — Quản lý đơn
- [x] 5.1 `GET /orders/me`, `GET /orders/:id` — đơn của người khác → 404
      Mong đợi: `/orders/me` → đơn của user trong token, mới nhất trước, có `meta` (page, pageSize mặc định 20); `?page=2&pageSize=1` → đơn kế tiếp; xem đơn của mình → 200 kèm `items` giá lúc mua; xem đơn người khác và id không tồn tại → cùng 404 `ORDER_NOT_FOUND`; `/orders/abc`, `?page=abc` → 400; không token → 401. Kết quả (DB dev, user 33/34): đúng hết; 33 có 6 đơn (22, 17, 16, 14, 13, …), trang 2 cỡ 1 → đơn 17; 34 có 4 đơn (23, 21, 19, 18, không phải 0 như nháp); 34 xem đơn 22 của 33 → 404 giống hệt `/orders/999999`
- [x] 5.2 Khách huỷ đơn `PENDING`: đổi trạng thái + hoàn kho trong một transaction
      Mong đợi: `POST /orders/:id/cancel` đơn PENDING (Trà xanh × 2 + Cà phê sữa × 1) → 200 `CANCELLED`, kho +2 / +1; huỷ lại → 409 `ORDER_NOT_CANCELLABLE`, kho không đổi; user khác / id không có → cùng 404; đơn `SHIPPING` → 409; `abc` → 400; không token → 401. Kết quả (DB dev, user 33): đúng hết; huỷ đơn 16 → Trà xanh 0 → 2, Cà phê sữa 4 → 5; huỷ lại → 409, kho vẫn 2/5; 34 huỷ đơn 22 → 404 giống `/999999`; đơn 14 tạm đổi `SHIPPING` → 409 (đã trả về PENDING)
- [x] 5.3 Admin: xem tất cả đơn (lọc theo trạng thái), đổi trạng thái đúng thứ tự
      Mong đợi: `GET /admin/orders` → đơn của mọi user, mới nhất trước, có `meta` (pageSize mặc định 20), mỗi đơn kèm người đặt (id, email, name); `?status=SHIPPING` → chỉ đơn SHIPPING, `?status=abc` → 400. `PATCH /admin/orders/:id/status` `{ "status": ... }`: `PENDING → SHIPPING`, `SHIPPING → DONE`, `PENDING → CANCELLED` (hoàn kho như 5.2) → 200; nhảy cóc / đi lùi / đổi đơn DONE hay CANCELLED → 409 `INVALID_STATUS_TRANSITION`, kho không đổi; id không có → 404; body sai → 400; 2 admin cùng đổi một đơn → 1 × 200 + 1 × 409 (`updateMany` có điều kiện status cũ). User thường → 403, không token → 401. Kết quả (DB dev, AI chạy curl): đúng hết; 10 đơn, `?status=CANCELLED` → đơn 16; user thử `admin-demo-53@example.com` đặt đơn 25–30 (SP 10006, mỗi đơn × 2): đơn 25 PENDING→DONE 409 → SHIPPING → PENDING 409 / CANCELLED 409 → DONE → CANCELLED 409; đơn 26 admin huỷ → kho 165 → 167, huỷ lại 409, kho giữ 167; đơn 27–29: 2 request huỷ cùng lúc → 200 + 409, kho +2 đúng một lần; đơn 30: 2 request SHIPPING cùng lúc → 200 + 409
- [x] 5.4 Test: user A xem đơn user B → 404; huỷ đơn `SHIPPING` → 409
      Mong đợi: thêm 4 test vào `tests/orders.test.ts`: A xem đơn B → 404 `ORDER_NOT_FOUND`, body giống hệt `/orders/999999`; B huỷ đơn A → 404, đơn A vẫn PENDING, kho không đổi; huỷ đơn SHIPPING → 409 `ORDER_NOT_CANCELLABLE`, kho không đổi; huỷ PENDING → 200 CANCELLED + hoàn kho, huỷ lại → 409, kho không cộng thêm. Review: bỏ `userId` / bỏ `status: "PENDING"` / bỏ `if (count === 0)` trong `cancelMyOrder` → test đỏ. Kết quả: cả bộ 15 test xanh 3 lần. Làm hỏng: bỏ `userId` trong `getMyOrder` → đỏ test xem đơn (200 thay 404); bỏ `userId` trong `updateMany` huỷ → đỏ test B huỷ đơn A (CANCELLED thay PENDING); bỏ `status: "PENDING"` → đỏ 2 test (SHIPPING và huỷ lại đều 200 thay 409); bỏ `if (count === 0)` → đỏ 3 test (B huỷ đơn A vẫn 404 nhưng kho 10 thay 8)

**Tự kiểm tra:** Vì sao trả 404 chứ không phải 403 khi xem đơn người khác?

## Mốc 6 — Giao diện đơn giản (AI viết, tôi demo)
- [x] 6.1 Đăng nhập/đăng ký, danh sách sản phẩm, giỏ hàng, đặt hàng, đơn của tôi
      Mong đợi: đăng ký → đăng nhập → tìm "Trà" → thêm vào giỏ → sửa số lượng → đặt hàng: giỏ rỗng, đơn mới đầu danh sách `PENDING`; huỷ → `CANCELLED`; vượt kho → hiện lỗi từ backend. Kết quả (AI bấm thử trong trình duyệt, DB dev): đúng hết; user thử `web-demo-61@example.com`, đơn 31 (Trà xanh × 1) đã huỷ, Trà xanh kho vẫn 2; thêm lần 3 → "Only 2 left in stock"; sửa số lượng 6 → 409, ô quay về 2
- [ ] 6.2 Trang admin: sản phẩm, đơn hàng
- [ ] 6.3 401 → gọi refresh 1 lần → thử lại; refresh lỗi → về trang đăng nhập

**Tự kiểm tra:** CORS là gì, bên nào chặn — trình duyệt hay backend?

## Mốc 7 — CI, deploy, CV
- [ ] 7.1 GitHub Actions chạy test mỗi lần push
- [ ] 7.2 Deploy backend + DB + frontend, có link thật
- [ ] 7.3 README: ảnh, sơ đồ DB, cách chạy, mục "Khó khăn và cách giải quyết" (viết về Mốc 4)
- [ ] 7.4 Viết 3 dòng CV từ những gì **thực sự làm và hiểu**

---

## Để sau (không làm trong bản đầu)
Thanh toán, mã giảm giá, đánh giá sản phẩm, upload ảnh, refresh token xoay vòng, nhiều tab.
