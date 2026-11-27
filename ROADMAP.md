# Roadmap — mini-shop

**Đang ở đâu:** Xong Mốc 1 (auth). Đăng ký/đăng nhập/refresh/logout ở `src/modules/auth/`; access JWT 15 phút trong body, refresh ngẫu nhiên 7 ngày trong cookie `httpOnly` `path=/auth`, DB chỉ lưu hash; `authenticate` (401) + `authorize(role)` (403) ở `src/middlewares/auth.ts`, chưa route nào dùng `authorize`; `GET /me` ở `src/modules/users/`; test HTTP ở `tests/auth.test.ts` (`beforeEach` xoá bảng trên DB test). Cần `JWT_ACCESS_SECRET` trong `.env`. Lưu ý: Prisma 7 `migrate dev` không tự `generate`, phải chạy thêm `npx prisma generate`; khi có thêm file test chạm DB thì cân nhắc `fileParallelism: false`. Mốc 2: xong 2.4 (bảng API + quy tắc ở `README.md`) và 2.1: model `Product`, `POST /admin/products` + `PATCH /admin/products/:id` (ẩn = `isActive: false`) ở `src/modules/products/`, router admin dùng `authenticate` + `authorize("ADMIN")` cho cả router; `:id` parse bằng Zod trong controller; sku trùng → bắt `P2002` → 409 `SKU_TAKEN`. 2.2: `GET /products`, `GET /products/:id` (`products.routes.ts`), `GET /admin/products`; một hàm `listProducts(query, { onlyActive })` trong `products.service.ts` (where → orderBy có `id` làm khoá phụ → skip/take → `count` + `findMany` song song); query parse bằng Zod trong controller (Express 5 `req.query` chỉ đọc); `q` escape `%` `_`. Chưa có test tự động cho products. Đã giảng lại `listProducts` kèm SQL (2026-11-26). Đang làm 2.3 (vừa làm vừa học, đã giảng index/Seq Scan/Index Scan/`EXPLAIN ANALYZE` 2026-11-27). (1) xong: `npm run seed:products` (`prisma/seed-products.ts`) tạo `SEED-00001`…`SEED-10000` trên DB dev, 10% ẩn, dữ liệu theo công thức cố định, `createMany` + `skipDuplicates` từng lô 1.000 → chạy lại thêm 0 dòng. Còn: tôi đoán Seq/Index Scan cho 3 câu (= dòng Mong đợi) → (2) `EXPLAIN ANALYZE` 3 câu của 2.2 (mặc định, sort giá, `q`) → (3) tôi chọn cột, thêm `@@index`, migrate + generate → (4) đo lại, so Seq Scan/Index Scan. Lưu ý: `ILIKE '%...%'` không dùng được B-tree, `pg_trgm` ngoài ROADMAP → tôi quyết. Đi chậm theo yêu cầu, mỗi lần một câu query. Đo TRƯỚC index (sau `ANALYZE "Product"`): mặc định → `Index Scan Backward using "Product_pkey"`, 0,04 ms (chạm 23 dòng); sort giá → `Seq Scan` 10.006 dòng + `Sort` (top-N heapsort), 2,19 ms. `q=trà` → findMany dùng `Product_pkey` + Filter (chạm 196 dòng, 0,13 ms vì "trà" phổ biến); `q=xyz` (không khớp) → `Seq Scan` 10.006 dòng, 3,67 ms; `count` của `q` → `Seq Scan`, 3,72 ms. Tôi chọn `price` (Mong đợi ghi ở việc 2.3). Đã thêm `@@index([price])` (migration `add_product_price_index` = `CREATE INDEX "Product_price_idx"`), migrate + generate, `npm test` xanh. Đo SAU: sort giá → `Index Scan` (Backward khi desc) trên `Product_price_idx` + `Incremental Sort` (index chỉ xếp theo price, khoá phụ `id DESC` sắp trong từng nhóm cùng giá), đọc ~42 dòng, 2,19 → 0,16 ms; mặc định, `q`, `count` không đổi; dữ liệu trang 1 asc + trang 2 desc trước/sau giống hệt. Xong 2.3 (đã hiểu `Incremental Sort`, index chỉ có giá + ctid, cột khác lấy ở bảng chính). Xong việc của Mốc 2, chưa có test tự động cho products. **Bắt đầu bằng: tôi trả lời Tự kiểm tra Mốc 2, rồi sang 3.1.**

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
- [ ] 3.1 Model `CartItem` (userId, productId, quantity), `@@unique([userId, productId])`
- [ ] 3.2 Thêm vào giỏ: đã có → cộng số lượng (upsert). Mong đợi: thêm 2 lần cùng sản phẩm → 1 dòng, quantity = tổng
- [ ] 3.3 Sửa số lượng, xoá khỏi giỏ, xem giỏ (kèm tổng tiền)
- [ ] 3.4 Lỗi: sản phẩm không tồn tại/đã ẩn → 404, quantity ≤ 0 → 400

**Tự kiểm tra:** `@@unique([userId, productId])` giống bài email trùng ở chỗ nào?

## Mốc 4 — Đặt hàng (trọng tâm: transaction)
Đi từng bước, mỗi bước chạy thử thấy kết quả rồi mới sang bước sau.
- [ ] 4.1 Model `Order` (userId, status, total) + `OrderItem` (productId, quantity, **giá lúc mua**)
- [ ] 4.2 Viết `POST /orders` **chưa có transaction**: tạo đơn → trừ kho → xoá giỏ.
      Cố tình làm bước "trừ kho" lỗi giữa chừng, xem DB: đơn đã tạo nhưng kho chưa trừ → thấy vấn đề
- [ ] 4.3 Bọc bằng `prisma.$transaction`, làm lỗi lại. Mong đợi: không có gì được lưu
- [ ] 4.4 Không cho kho âm: trừ kho bằng `updateMany({ where: { id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })`,
      `count === 0` → hết hàng → rollback, trả 409
- [ ] 4.5 Thử đồng thời: sản phẩm còn 1, gửi 2 request đặt cùng lúc. Mong đợi: 1 thành công, 1 nhận 409, kho = 0
- [ ] 4.6 Test HTTP cho 4.3–4.5

**Tự kiểm tra:** Vì sao lưu giá trong `OrderItem` thay vì lấy từ `Product`? Nếu "đọc stock rồi kiểm tra trong code rồi mới update" thì 2 request cùng lúc sai thế nào, vì sao 4.4 không bị?

## Mốc 5 — Quản lý đơn
- [ ] 5.1 `GET /orders/me`, `GET /orders/:id` — đơn của người khác → 404
- [ ] 5.2 Khách huỷ đơn `PENDING`: đổi trạng thái + hoàn kho trong một transaction
- [ ] 5.3 Admin: xem tất cả đơn (lọc theo trạng thái), đổi trạng thái đúng thứ tự
- [ ] 5.4 Test: user A xem đơn user B → 404; huỷ đơn `SHIPPING` → 409

**Tự kiểm tra:** Vì sao trả 404 chứ không phải 403 khi xem đơn người khác?

## Mốc 6 — Giao diện đơn giản (AI viết, tôi demo)
- [ ] 6.1 Đăng nhập/đăng ký, danh sách sản phẩm, giỏ hàng, đặt hàng, đơn của tôi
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
