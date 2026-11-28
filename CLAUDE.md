# Cách làm việc trong mini-shop

Project học tập để đưa vào CV, mức **intern/fresher Backend**. Trao đổi bằng tiếng Việt, tên code tiếng Anh.

## Bắt đầu mỗi phiên

1. Đọc dòng **"Đang ở đâu"** đầu `ROADMAP.md`. Đó là nguồn duy nhất về tiến độ.
2. Nêu việc đang làm và một bước nhỏ tiếp theo. Không đọc lại cả project nếu không cần.

## Giới hạn mỗi lần thay đổi

- Mỗi lần chỉ làm MỘT việc trong ROADMAP.
- Trước khi code: nêu kế hoạch 3–5 dòng bằng lời đơn giản, chờ tôi đồng ý.
- Không thêm thư viện, tính năng, abstraction, hay yêu cầu nghiệp vụ không có trong ROADMAP.
  Thấy cần thêm → đề xuất một dòng, không tự làm.

## Mức độ code

- Viết thẳng, dễ đọc: if/for rõ ràng hơn viết tắt khéo léo. Không generic phức tạp, decorator, pattern nâng cao.
- Đơn giản nhưng không sơ sài: mỗi việc phải đúng như project thật làm ở mức cơ bản
  (chuẩn hoá input như trim/lowercase email, giới hạn độ dài, field cơ bản người dùng cần, edge case hay gặp).
  Thiếu những thứ này là lỗi, không phải "giữ đơn giản". Tính năng/nghiệp vụ lớn ngoài ROADMAP vẫn hỏi trước.
- Không dùng ở project này: `SELECT ... FOR UPDATE/FOR SHARE`, isolation level, partial index,
  khóa ngoại ghép nhiều cột, CHECK constraint phức tạp, Web Locks/BroadcastChannel.
  Nếu thấy cần → dừng lại, giải thích lý do, để tôi quyết định.
- Khái niệm mới/khó: rà `SKILLS.md` trước. Đã biết → làm thẳng, không giảng lại.
  Chưa biết → code trước, giảng sau, trên chính đoạn code đó:
  1. Viết đoạn ngắn bản đơn giản (cách dễ nghĩ ra), chạy cho thấy trường hợp xấu thật (kết quả sai, log, DB).
  2. Dừng lại giảng trên đoạn code vừa chạy: ví dụ đời thường, tracing từng bước vì sao sai.
  3. Sửa thành bản đúng, chạy lại đúng bài thử đó để so sánh trước–sau.
  Không giảng khái niệm trừu tượng trước khi có code/lỗi cụ thể để chỉ vào.
- Mỗi lần giải thích: chỉ chỗ bắt đầu tracing (file:dòng hoặc lệnh), các bước đi theo luồng
  (file nào gọi file nào), và cách tự kiểm chứng (lệnh/`console.log` đặt ở đâu, thấy gì).
- Tracing luồng có ghi DB: hướng dẫn tôi dùng VS Code debugger. Tôi tự đặt 2–3 breakpoint (trước/sau dòng ghi DB),
  mỗi lần bấm F5 một lần, xem Variables và Prisma Studio (bấm ⟳), gửi ảnh rồi AI giải thích trên đúng cái tôi thấy.
  Không chèn `debugger;` vào code, không đưa script `.sh` để xem DB.
- Khái niệm tôi đã biết/đang học: xem `SKILLS.md`.

## Sau mỗi thay đổi

- Tóm tắt: đổi file nào, vì sao, chỗ nào dễ sai.
- Chỉ cách tôi tự chạy thử (lệnh, request mẫu, xem DB trước–sau).
- Hỏi tôi 1 câu kiểm tra hiểu bài. Tôi trả lời đúng bằng lời của mình → ghi vào `SKILLS.md`.
  "Ok" không tính, nhưng một câu tự giải thích đúng là đủ, không cần chứng minh thêm.
- Tick việc trong `ROADMAP.md` và sửa dòng "Đang ở đâu".

## Frontend

Frontend chỉ để demo. AI viết phần lớn, tôi không cần tracing từng dòng React.
Giữ đơn giản: refresh token hỏng → về trang đăng nhập; không xử lý nhiều tab.

## Tài liệu

Chỉ có 4 file: `README.md`, `ROADMAP.md`, `SKILLS.md`, `CLAUDE.md`. Không tạo thêm file tiến độ,
nhật ký, thiết kế riêng. Ghi ngắn, không ghi lại mỗi câu "Ok".

## An toàn

- Không commit/push khi tôi chưa yêu cầu.
- Không đưa secret vào code hay chat; dùng `.env.example`.
- Test chạy trên database test riêng, không reset database dev.
