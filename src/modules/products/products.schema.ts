import { z } from "zod";

// Cột Int của Postgres tối đa 2.147.483.647. Không chặn trước thì số lớn hơn làm DB báo lỗi → 500 thay vì 400
const MAX_PRICE = 1_000_000_000;
const MAX_STOCK = 1_000_000;

// Giá trị trên URL (params, query) luôn là CHUỖI: "?page=2" cho ra "2", không phải 2.
// Chỉ nhận số nguyên dương viết thường ("12"), không nhận "abc", "0", "-1", "1.5", "1e3", " 2".
// Gửi lặp "?page=1&page=2" thì Express cho ra mảng → không phải chuỗi → cũng 400
export function positiveIntString(max: number) {
  return z
    .string()
    .regex(/^[1-9][0-9]*$/, "Must be a positive integer")
    .transform(Number)
    .pipe(z.int().max(max));
}

const name = z.string().trim().min(1).max(200);
// trim + viết hoa TRƯỚC khi kiểm tra/lưu: "abc-1" và "ABC-1" thành cùng một giá trị → unique chặn được.
const sku = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(50)
  .regex(/^[A-Z0-9-]+$/, "Only letters, digits and '-'");
// z.int(): "1000" (chuỗi) hoặc 1.5 đều bị từ chối, không tự đổi kiểu
const price = z.int().min(0).max(MAX_PRICE);
const stock = z.int().min(0).max(MAX_STOCK);
// null = xoá ảnh; chỉ nhận http/https (không nhận "javascript:..." hay "ftp://...")
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .pipe(z.url({ protocol: /^https?$/ }))
  .nullable();

export const createProductSchema = z.object({
  name,
  sku,
  price,
  stock,
  imageUrl: imageUrl.optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

// PATCH: field nào gửi thì sửa field đó. isActive = false là ẩn, true là hiện lại.
// Field lạ bị Zod bỏ đi, nên { "foo": 1 } thành {} → cũng bị chặn ở refine
export const updateProductSchema = z
  .object({
    name: name.optional(),
    sku: sku.optional(),
    price: price.optional(),
    stock: stock.optional(),
    imageUrl: imageUrl.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Provide at least one field to update" });

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

// Giới hạn 2.147.483.647 vì id là cột Int: "/products/99999999999" phải là 400, không phải 500
export const productIdParamsSchema = z.object({
  id: positiveIntString(2_147_483_647),
});

// Query danh sách. Không gửi thì dùng mặc định; gửi SAI thì 400 (không tự sửa thành mặc định)
export const listProductsQuerySchema = z.object({
  page: positiveIntString(1_000_000).default(1),
  pageSize: positiveIntString(100).default(20),
  // "?q=" hoặc "?q=  " → sau trim là "" → service coi như không lọc
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["price_asc", "price_desc"]).optional(),
});

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
