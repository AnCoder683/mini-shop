-- Sửa tay: thêm cột NOT NULL thẳng sẽ lỗi vì bảng đã có user (admin).
-- 1) Thêm cột cho phép NULL
ALTER TABLE "User" ADD COLUMN "name" TEXT;

-- 2) Điền tên cho các user cũ: lấy phần trước @ của email
UPDATE "User" SET "name" = split_part("email", '@', 1) WHERE "name" IS NULL;

-- 3) Giờ mọi dòng đã có tên → mới bật NOT NULL
ALTER TABLE "User" ALTER COLUMN "name" SET NOT NULL;
