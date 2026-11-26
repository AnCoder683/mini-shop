import { prisma } from "../../db";
import { Prisma } from "../../generated/prisma/client";
import { HttpError } from "../../lib/http-error";
import type { CreateProductInput, UpdateProductInput } from "./products.schema";

// P2002 = vi phạm unique. Ở bảng Product chỉ có sku là unique → sku đã có sản phẩm khác dùng
function isSkuTaken(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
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
    throw new HttpError(404, "PRODUCT_NOT_FOUND", "Product not found");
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
