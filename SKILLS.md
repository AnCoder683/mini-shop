# Rà soát kỹ năng

Lấy từ hồ sơ học của football-booking (11/2026). Cập nhật khi tôi tự giải thích đúng một khái niệm.

## Đã biết (dùng ngay, không cần giảng lại)

- Express: route → controller → service, middleware, `return` sau khi gửi 401/403
- Prisma CRUD cơ bản, PostgreSQL, Docker Compose
- Validate input bằng Zod
- JWT: phân biệt 401/403, không tin `role` client gửi lên
- Unique constraint chống trùng: hai request đăng ký cùng email → DB chặn, bắt `P2002`, trả 409
- Index: giúp đọc nhanh, đổi lại ghi chậm hơn và tốn dung lượng đĩa
- `afterAll` đóng kết nối Prisma trong test

## Đã bỏ qua ở project cũ, học lại ở project này

| Khái niệm | Ở project cũ | Học lại ở |
|---|---|---|
| Tự viết "kết quả mong đợi" trước khi để AI code, rồi tự kiểm chứng | Chưa xong (G0-05) | Mọi việc — mỗi việc trong ROADMAP có dòng "Mong đợi" |
| `seed` (sửa SQL migration tay, generate vs migrate: đã xong) | Cần ôn (G1-07) | Mốc 0 |
| Tự viết test HTTP (Supertest) | Bỏ học `auth.test.ts` và cấu hình DB test | Mốc 1 |
| Refresh token cơ bản | Đã làm bản rất phức tạp, chưa tự giải thích được | Mốc 1 |
| Thiết kế API + chọn mã lỗi (400/401/403/404/409) | Cần ôn (G1-06) | Mốc 2–3 |
| Index tổng quát (cột nào nên có index, vì sao) | Hiểu ví dụ, chưa tự nói tổng quát | Mốc 2 |
| Transaction: tất cả hoặc không gì cả, rollback | Mới hiểu COMMIT/ROLLBACK cơ bản (G3-04) | Mốc 4 |
| Hai request cùng lúc tranh nhau một tài nguyên | Chỉ hiểu trường hợp email | Mốc 4 |
| Quyền sở hữu: user A không xem/huỷ đơn của user B | Chưa học (G2-04) | Mốc 5 |
| CORS, cookie `httpOnly`/`SameSite` | Hiểu một phần | Mốc 6 |
| CI (GitHub Actions), deploy | Chưa học | Mốc 7 |

## Không cần ở mức intern (project này cố tình tránh)

`SELECT FOR UPDATE/FOR SHARE`, isolation level, thứ tự khóa/deadlock, partial index,
khóa ngoại ghép, CHECK theo múi giờ, Web Locks/BroadcastChannel, refresh token xoay vòng.

## Đã tự giải thích được ở project này

(ghi ngày + một câu bằng lời của tôi)

- 2026-11-25 — Tách `app.ts`/`server.ts`: test import app có sẵn `listen(3000)` khi dev đang chạy → "báo lỗi cổng đã bị chiếm".
- 2026-11-25 — `generate` vs `migrate`: "sửa schema chỉ chạy generate thì DB không đổi, vì generate chỉ tạo API để giao tiếp với DB; migrate mới tạo lệnh SQL và áp dụng lên DB."
- 2026-11-25 — Seed dùng `create` thay `upsert`: "lần thứ 2 sẽ báo là trùng email" (chặn bởi unique index `User_email_key` trong DB → Prisma `P2002`).
- 2026-11-25 — Lỗi trong middleware/controller: "khi có lỗi thì express tự động next(err)" (try/catch + bắt promise reject trong `router/lib/layer.js`; chỉ khi lỗi xảy ra lúc hàm đang chạy hoặc được `await`).
- 2026-11-25 — Quên `await`: "đâu có nhảy vô nhánh catch và gọi next error phía sau hậu trường của express được và sẽ được đi luôn tới hết nhánh thành công" (client nhận 201 dù lỗi; promise reject không ai bắt → Node crash process).
- 2026-11-25 — `parse()` vs `safeParse()`: "parse ném lỗi để errorHandler xử lý nên không cần if" (`safeParse` không ném, trả `{ success, error }` → phải tự `if`; dùng khi xử lý lỗi tại chỗ).
- 2026-11-25 — Sửa migration tay khi thêm cột NOT NULL: "A đã có dữ liệu nhưng không có name mà name lại yêu cầu not null; B không có dữ liệu nên thêm cột không bị vi phạm gì." (cách sửa: thêm cột cho phép NULL → UPDATE điền giá trị → SET NOT NULL)
- 2026-11-25 — Thứ tự nạp env khi test: "vitest.config nạp `.env.test` trước → global-setup chạy `prisma migrate deploy` → prisma.config nạp `.env` nhưng `DATABASE_URL` đã có nên không bị ghi đè, chỉ thêm các biến mới."
- 2026-11-26 — Refresh token chỉ lưu hash trong DB: "hash RT client gửi rồi so với token trong db, bằng nhau thì cho refresh; hash ngược lại thì không thể" (lấy được hash từ DB đem gửi lên cũng vô dụng, vì server hash thêm lần nữa nên không khớp).
- 2026-11-26 — Logout phải xoá RT trong DB, không chỉ `clearCookie`: "ai giữ token cũ vẫn refresh được tới khi hết 7 ngày" (clearCookie chỉ xoá bản trong trình duyệt đó; bản đã bị copy/đánh cắp vẫn khớp dòng trong DB).
- 2026-11-26 — Sửa payload JWT bị 401: "từ a + secret (chỉ BE có) mới tạo ra được x; client sửa thành b, BE check b + secret != signature nên loại" (`jwt.verify` ném lỗi ngay trong `authenticate` → 401, request không tới `authorize` nên không phải 403).
- 2026-11-26 — Test phải tự tạo dữ liệu để code đi vào đúng nhánh: "check email trùng 409 thì email phải có sẵn trong db; test 3 phải có email trước, kiểm tra email trước rồi mới tới mật khẩu sai thì 401, còn lúc nào cũng đúng thì 200 nên test không pass" (thiếu bước đăng ký thì test 3 xanh dù bỏ so mật khẩu → test vô dụng; kiểm chứng bằng cách cố ý làm hỏng code).
- 2026-11-26 — Tự kiểm tra Mốc 1: "AT stateless, BE check bằng chữ ký jwt với secret nên lưu DB chẳng có ý nghĩa; logout xong AT vẫn dùng được nếu ai đó lưu, tới hết 15p" (RT lưu DB để thu hồi được khi logout, xem dòng logout ở trên).
- 2026-11-26 — Chuẩn hoá trước unique: bỏ `.toUpperCase()` ở sku thì "CF-01" vẫn 201, vì DB so chuỗi y nguyên, "CF-01" và "cf-01" là hai giá trị khác nhau nên unique không chặn.
- 2026-11-26 — `listProducts` phân trang: `?q=trà&sort=price_desc&page=2&pageSize=2` → "Trà đào, total là 3"; "total để FE biết có bao nhiêu trang" (`total` = `count` cùng `where`, không skip/take; `items` = khớp `where` → xếp `orderBy` → cắt 1 trang bằng skip/take).
- 2026-11-26 — `select` (cột) vs `where` (dòng) trong `listProducts`: đổi admin thành `onlyActive: true` → "những cột đã publicProductSelect và Trà ẩn không hiện ra vì thoả điều kiện `if (options.onlyActive) where.isActive = true`" (cùng một biến quyết định cả cột lẫn dòng; không viết `select`/`select: undefined` = lấy mọi cột).
