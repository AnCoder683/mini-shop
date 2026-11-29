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
- 2026-11-27 — Bảng không có index: tìm giá 73.000đ thì "DB sẽ dò từng sản phẩm cho tới khi không còn sản phẩm nào trong bảng" (= Seq Scan; phải dò hết vì có thể nhiều SP cùng giá).
- 2026-11-27 — Index là gì: "một bảng riêng chỉ có hai cột: giá trị đã được sắp xếp theo thứ tự và tham chiếu ctid tới bảng chính" (ctid = vị trí dòng trong bảng chính. Còn học tiếp: DB dùng thứ tự đó thế nào, đọc `EXPLAIN`).
- 2026-11-27 — Index dùng cho `ORDER BY price DESC LIMIT 2`: "từ dưới lên, đọc 2 dòng lớn nhất ở cuối index, ánh xạ qua bảng chính tìm tên; Index Scan có thêm chữ Backward" (index đã xếp sẵn → đọc đủ LIMIT thì dừng; cùng một index dùng được cho cả ASC lẫn DESC).
- 2026-11-27 — Vì sao sort giá không index phải Seq Scan hết bảng: "không biết ở dưới có sản phẩm nào giá rẻ hơn không, phải đọc hết mới chắc chắn" (bảng chính không xếp theo giá → không dừng sớm được; index đã xếp sẵn nên đọc đủ LIMIT là dừng).
- 2026-11-27 — Filter + LIMIT: `q=trà` nhanh vì "trong db có %trà% nên nó sẽ rà cho tới khi thoả 20 row"; `q=xyz` "không có row nào thoả nên nó cứ rà mãi"; tự suy ra "nếu db chỉ có 19 %trà% thì postgres vẫn rà hết 10k dòng" (đúng: tốc độ phụ thuộc dữ liệu, không chỉ câu SQL. Sửa: câu `q` sắp theo `id`, không phải price; với `xyz` Postgres đoán trước là gần như không khớp nên chọn thẳng Seq Scan).
- 2026-11-27 — Chọn cột index cho 2.2: `price` "vì sắp xếp theo giá nhỏ–lớn hoặc ngược lại"; không `isActive` vì "dò isActive không tốn nhiều chi phí khi price đã được đánh index"; không `name` vì "tìm theo kiểu %name% nên không có ý nghĩa" (thêm: 90% SP active → index isActive gần như không loại được dòng nào).
- 2026-11-27 — Index `name` với LIKE: "giúp được `'Trà%'` vì sắp xếp theo bảng chữ cái bắt đầu chuỗi; `'%trà'` và `'%trà%'` thì không" (không có điểm bắt đầu cố định để nhảy tới).
- 2026-11-27 — Giá của index: "tăng dữ liệu cần lưu, và mỗi khi thêm/sửa/xoá thì index phải cập nhật lại" (vì vậy không index mọi cột).
- 2026-11-27 — `ORDER BY "createdAt" DESC LIMIT 10` không index: Seq Scan đọc hết rồi "Sort theo createdAt giảm dần và lấy 10 phần tử" (Seq Scan + Sort + Limit).
- 2026-11-27 — `Rows Removed by Filter` khi 9.000/10.000 SP đang bán: "số nhỏ vì tỷ lệ gặp sản phẩm đang bán chiếm 90%" (càng nhiều dòng khớp → càng ít dòng bị bỏ → dừng càng sớm).
- 2026-11-27 — Quy tắc LIMIT đủ 2 vế: 20 SP khớp → "dừng muộn, tuỳ vị trí của sản phẩm cuối cùng"; 19 SP → "dò hết bảng vì không có đủ 20"; 5.000 SP → "nhanh vì tỉ lệ gặp 50%" (gom đủ N thì dừng; bảng có ít hơn N dòng khớp → đọc hết. Từng sai ở 5 SP/LIMIT 20 trả lời "dừng giữa chừng", đã sửa).
- 2026-11-27 — `Incremental Sort` (index `price`, `ORDER BY price, id DESC`): "nhóm 10k được 3/20 phần tử, ánh xạ qua bảng chính lấy id rồi tiếp tục sắp xếp id theo thứ tự" (index chỉ có price + ctid; id/isActive lấy ở bảng chính; sắp riêng từng nhóm cùng giá, sang nhóm tiếp tới khi đủ LIMIT).
- 2026-11-27 — `isActive` cho Filter lấy "từ bảng chính vì bảng chính mới có field đó"; bỏ `id` khỏi ORDER BY thì "không sắp theo id nữa vì không có trong lệnh SQL" (chỉ còn Index Scan → Limit; nhưng cùng giá thì thứ tự không cố định → phân trang có thể lặp/sót, lý do 2.2 thêm khoá phụ `id`).
- 2026-11-27 — Tự kiểm tra Mốc 2: giá `Int` vì "Float có hiện tượng 0.1 + 0.2 sai, khó kiểm soát" (sửa số: ra 0.30000000000000004; Float lưu nhị phân nên 0.1 không chính xác, Int đồng thì cộng/nhân luôn đúng). Không index tất cả vì "DB phình to và mỗi lần thêm/sửa/xoá các index phải cập nhật theo" (+ index vô dụng nếu query không dùng được, như `name` với `%q%`).
- 2026-11-27 — Vì sao `if` (findFirst → create) trong code không chặn được trùng ở giỏ hàng: "B kiểm tra khi A chưa kịp ghi vào DB" (khe hở giữa lúc kiểm tra và lúc ghi → cả hai đều thấy "chưa có" và cùng tạo dòng; `@@unique([userId, productId])` để DB chặn lần ghi thứ hai → `P2002`).
- 2026-11-27 — `upsert` nhánh `update: { quantity: n }` (bỏ `increment`), thêm 2 lần mỗi lần 3: "quantity = 3, vì ghi đè chứ không cộng dồn" (lần 1 đi nhánh `create` → 3, lần 2 đi nhánh `update` → gán lại 3; `increment` mới thành `quantity = quantity + n`, DB cộng trên giá trị mới nhất nên request chen nhau không mất lần nào. Đã thấy thật: bản đọc → cộng trong Node → ghi, 10 request cùng lúc ra 9 thay vì 12).
- 2026-11-27 — Chống sửa giỏ người khác (3.3): "để lấy đúng giỏ hàng của mình thì userId (từ token) + productId = cartItem" (userId chỉ lấy từ token, client chỉ chọn sản phẩm nào; dùng `:id` thì B đoán id dòng giỏ của A là sửa được, trừ khi nhớ thêm `userId` vào mọi `where`. Mới là ý đầu của "quyền sở hữu", Mốc 5 học tiếp với đơn hàng).
- 2026-11-27 — Giỏ đọc giá sống từ `Product`, đơn phải lưu giá lúc mua: đoán sai "mai mở giỏ vẫn 60k" (chạy thật: tăng giá 30k → 35k thì giỏ thành 70k, vì `CartItem` không có cột giá). Vì sao `OrderItem` lưu giá: "vì nó sẽ ảnh hưởng tới báo cáo doanh thu" (đúng một phần. Còn học tiếp ở 4.1: đơn là bằng chứng lần mua đã xảy ra, khách đã trả đúng số tiền đó, giống hoá đơn siêu thị).
- 2026-11-28 — Kiểm tra kho ở giỏ có khe hở (3.4): kho 10, giỏ 9, 2 tab cùng "thêm 1" → "cả hai đều thấy currentQuantity là 9, cả hai qua được phép so sánh, upsert tăng lên 11"; chấp nhận vì "chỉ là bỏ vô cart" (thêm: giỏ không giữ hàng, người khác mua thì giỏ vẫn có thể vượt kho → đặt hàng luôn phải kiểm tra lại. Chỉ bọc transaction không sửa được: cả hai vẫn đọc 9; học ở Mốc 4).
- 2026-11-28 — Tự kiểm tra Mốc 3, `@@unique([userId, productId])` giống email trùng: không unique thì "ra hai dòng trùng" (user-1 đường ×2 và user-1 đường ×3); `if` trong code không đủ vì "có lỗ hổng giữa kiểm tra và thêm, bước kiểm tra chỉ đọc giá trị mà DB chưa cập nhật"; có unique thì "DB sẽ chặn ghi vì vi phạm ràng buộc unique" (sửa: mã lỗi là `P2002`, không phải 2009; unique chỉ làm lần ghi thứ hai lỗi, "gộp thành ×5" là nhờ `upsert` dùng chính unique đó để `ON CONFLICT DO UPDATE`; chặn theo CẶP nên user 6 thêm Trà xanh vẫn được).
- 2026-11-28 — Lưu `total` trong `Order`, không lưu trong giỏ (4.1): "giỏ hàng phải lấy giá sống của product, còn đơn hàng là snapshot của giỏ lúc bấm đặt hàng; tính lại total mỗi lần xem đơn thì tốn tài nguyên nên lưu luôn" (con số không bao giờ đổi → tính 1 lần lúc tạo; đổi lại có 2 chỗ cùng nói 1 con số → `total` phải cộng từ chính các `OrderItem` sắp tạo, không lấy từ client).
- 2026-11-28 — Giá/tên lúc mua (4.1): đổi Product 30.000 "Trà xanh" → 35.000 "Trà xanh 500ml" thì đơn vẫn "30000, Trà xanh, 60000", giỏ × 2 ra "Trà xanh 500ml, 70000"; "đã snapshot thì phải giữ nguyên, lấy tên mới từ product sẽ làm khách hoang mang" (đơn CHÉP giá + tên sang `OrderItem` lúc đặt, sau đó độc lập; giỏ không chép, mỗi lần xem đọc thẳng `Product`).
- 2026-11-28 — Restrict + Cascade cùng lúc (4.1): Trà xanh trong giỏ A (Cascade) và đơn cũ B (Restrict), `DELETE` Product → "còn trong giỏ, vì Restrict chặn việc xoá product nên việc xoá không được thực thi, product vẫn còn → product trong cart vẫn còn" (chạy thật: lỗi `OrderItem_productId_fkey`, giỏ A còn 1 dòng; một lệnh SQL thành công hết hoặc không có gì. Sửa nhỏ: Restrict không xoá OrderItem, chỉ chặn khi còn OrderItem trỏ tới).
- 2026-11-28 — Bỏ kiểm tra `isActive` trong `createOrder` (4.2): giỏ có món ẩn → "201, DB vẫn hoạt động bình thường, vẫn trừ kho của product đã ẩn, sai quy ước của project" (thêm: đơn có cả `OrderItem` Cà phê sữa, `total` tính luôn tiền món đó, giỏ bị xoá hết; DB không biết `isActive` nghĩa là "ngừng bán" nên không chặn, quy tắc nghiệp vụ phải nằm trong code).
- 2026-11-28 — Không transaction thì lỗi giữa chừng để lại DB lệch (4.2, trace bằng VS Code debugger + Prisma Studio): `throw` ngay sau `order.create` → "tạo đơn nhưng không trừ gì luôn cũng gây lệch db" (thêm: mỗi `await prisma...` tự lưu ngay khi chạy xong, `throw` không rút lại được; đổi thứ tự trừ kho trước, tạo đơn sau chỉ đổi kiểu lệch thành "kho mất mà không có đơn", không hết lệch).
- 2026-11-29 — Transaction: lỗi giữa chừng thì không gì được lưu (4.3, trace debugger + Prisma Studio): dừng ở dòng 68 code có `createdOrder.id = 10` mà Studio thấy `Order` trống; `throw` → 0 đơn, Trà xanh vẫn 10, giỏ còn; đơn thành công sau đó mang id 11 → "vì đơn 10 chưa được commit nên bộ đếm đã tăng nên đơn sau là 11" (sửa: lúc đầu nghĩ là nháp trong RAM của Prisma — thật ra Postgres đã ghi thật nhưng chỉ kết nối của transaction đó thấy, kết nối khác chỉ thấy dữ liệu đã COMMIT; ROLLBACK bỏ cả đơn lẫn `stock` 8, riêng bộ đếm id không lùi; bên trong phải dùng `tx.`, lỡ dùng `prisma.` là tự lưu ngay ngoài transaction; transaction mặc định chỉ sống 5 giây, dừng breakpoint lâu thì bị huỷ).
- 2026-11-29 — Trừ kho có điều kiện (4.4): code cũ `update` trừ thẳng → kho 1, giỏ × 2 → 201, kho −1; đổi sang `updateMany({ where: { id, stock: { gte: qty } } })` + `count === 0` → 409, rollback cả đơn. Bỏ dòng `if (count === 0) throw` thì: "vẫn tạo đơn, Cà phê thì trừ mà Trà xanh thì không" (thêm: response 201 vì `updateMany` không khớp dòng nào chỉ trả `{ count: 0 }`, không báo lỗi; đơn vẫn ghi Trà xanh × 2, giỏ bị xoá → bán mà không xuất kho; `gte` chứ không `gt` để mua đúng hết số còn lại).
- 2026-11-29 — Hai request cùng đặt món còn 1 (4.5). **Điểm chính (4.4 + 4.5): điều kiện `stock >= quantity` nằm ngay trong câu `UPDATE`, nên kiểm tra và trừ là MỘT bước — không có khe giữa "đọc" và "trừ" cho request khác chen vào.** Chi tiết: bản "đọc stock → `if` trong code → `update`" + chờ 1s → cả hai 201, kho −1 (đơn 17, 18 cùng `createdAt`); bản 4.4 → 201 + 409, kho 0, giỏ người thua còn → "vì trong lệnh update có thêm điều kiện stock phải lớn hơn hoặc bằng quantity, nên A commit xong tới lượt B update thấy stock nhỏ hơn quantity thì count = 0" (sửa: A commit là đổi `stock` của Product, không phải `quantity` giỏ; `count === 0` → code `throw` → Prisma ROLLBACK, không phải ngược lại; B "thấy" giá trị mới vì `UPDATE` cùng dòng phải chờ A COMMIT rồi Postgres xét lại `WHERE`. Bản đơn giản sai vì kiểm tra là `SELECT` riêng — `SELECT` không chờ ai nên B đọc số cũ 1; hai transaction chạy song song, chỉ chờ nhau khi sửa cùng một dòng; lỗi hiếm khi thử tay, hay lộ khi đông người/bấm đúp/server chậm).
