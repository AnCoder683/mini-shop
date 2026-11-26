import { prisma } from "../../db";
import { Prisma } from "../../generated/prisma/client";
import { HttpError } from "../../lib/http-error";
import type { CreateProductInput, ListProductsQuery, UpdateProductInput } from "./products.schema";

// P2002 = vi phạm unique. Ở bảng Product chỉ có sku là unique → sku đã có sản phẩm khác dùng
function isSkuTaken(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// Field khách được thấy. isActive, createdAt, updatedAt là thông tin nội bộ của admin
const publicProductSelect = {
  id: true,
  name: true,
  sku: true,
  price: true,
  stock: true,
  imageUrl: true,
} satisfies Prisma.ProductSelect;

function productNotFoundError() {
  return new HttpError(404, "PRODUCT_NOT_FOUND", "Product not found");
}

function skuTakenError() {
  return new HttpError(409, "SKU_TAKEN", "SKU already exists");
}

export async function createProduct(input: CreateProductInput) {
  try {
    return await prisma.product.create({ data: input });
  } catch (error) {
    if (isSkuTaken(error)) {
      throw skuTakenError();
    }
    throw error;
  }
}

export async function updateProduct(id: number, input: UpdateProductInput) {
  // Tìm trước để trả 404 rõ ràng. Không có route xoá sản phẩm, nên không lo nó biến mất giữa 2 bước
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw productNotFoundError();
  }

  try {
    // Field không gửi = undefined → Prisma giữ nguyên cột đó. imageUrl: null → xoá ảnh
    return await prisma.product.update({ where: { id }, data: input });
  } catch (error) {
    // Đổi sku sang sku của sản phẩm khác
    if (isSkuTaken(error)) {
      throw skuTakenError();
    }
    throw error;
  }
}

// Dùng chung cho 2 route:
// - GET /products        → onlyActive: true  (chỉ SP đang bán, chỉ field public)
// - GET /admin/products  → onlyActive: false (cả SP đã ẩn, đủ mọi field)
export async function listProducts(query: ListProductsQuery, options: { onlyActive: boolean }) {
  // 1) Điều kiện lọc (WHERE). Bắt đầu rỗng = lấy tất cả, rồi thêm dần
  const where: Prisma.ProductWhereInput = {};
  if (options.onlyActive) {
    where.isActive = true;
  }
  // q đã được trim ở Zod; "" thì bỏ qua (không lọc)
  if (query.q) {
    // contains + insensitive → SQL: name ILIKE '%trà%' (không phân biệt hoa thường)
    // Trong ILIKE, % = "bất kỳ chuỗi nào", _ = "bất kỳ 1 ký tự". Prisma KHÔNG tự escape,
    // nên tìm "%" sẽ khớp mọi SP. Thêm \ phía trước để chúng là ký tự thường
    const keyword = query.q.replace(/[\\%_]/g, "\\$&");
    where.name = { contains: keyword, mode: "insensitive" };
  }

  // 2) Thứ tự (ORDER BY). Luôn có id ở cuối làm khoá phụ: nhiều SP cùng giá thì thứ tự giữa chúng
  // vẫn cố định → sang trang 2 không gặp lại SP đã thấy ở trang 1
  let orderBy: Prisma.ProductOrderByWithRelationInput[];
  if (query.sort === "price_asc") {
    orderBy = [{ price: "asc" }, { id: "desc" }];
  } else if (query.sort === "price_desc") {
    orderBy = [{ price: "desc" }, { id: "desc" }];
  } else {
    orderBy = [{ id: "desc" }]; // mặc định: mới nhất trước
  }

  // 3) Phân trang (OFFSET/LIMIT). Trang 1 bỏ qua 0 dòng, trang 3 (pageSize 20) bỏ qua 40 dòng
  const skip = (query.page - 1) * query.pageSize;
  const take = query.pageSize;

  // 4) Hai câu SQL chạy song song: đếm tổng (cho meta.total) và lấy đúng 1 trang.
  // count dùng CÙNG where nhưng KHÔNG skip/take: total là tổng số SP khớp điều kiện, không phải số dòng trang này
  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take,
      // undefined = lấy mọi cột (admin)
      select: options.onlyActive ? publicProductSelect : undefined,
    }),
  ]);

  return { items, total };
}

// GET /products/:id. Không có hay đã ẩn đều trả CÙNG 404: khách không cần biết SP từng tồn tại
export async function getActiveProduct(id: number) {
  const product = await prisma.product.findFirst({
    where: { id, isActive: true },
    select: publicProductSelect,
  });
  if (!product) {
    throw productNotFoundError();
  }
  return product;
}
