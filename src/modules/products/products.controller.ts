import type { Request, Response } from "express";
import type { CreateProductInput, UpdateProductInput } from "./products.schema";
import { listProductsQuerySchema, productIdParamsSchema } from "./products.schema";
import * as productsService from "./products.service";

export async function createProduct(req: Request, res: Response) {
  const product = await productsService.createProduct(req.body as CreateProductInput);
  return res.status(201).json({ success: true, data: product });
}

export async function updateProduct(req: Request, res: Response) {
  // :id sai ("abc", "0") → parse ném ZodError → errorHandler trả 400
  const { id } = productIdParamsSchema.parse(req.params);
  const product = await productsService.updateProduct(id, req.body as UpdateProductInput);
  return res.status(200).json({ success: true, data: product });
}

// Express 5: req.query chỉ đọc (không gán lại được như req.body) → parse ngay trong controller.
// Query sai → ZodError → errorHandler trả 400
export async function listProducts(req: Request, res: Response) {
  const query = listProductsQuerySchema.parse(req.query);
  const result = await productsService.listProducts(query, { onlyActive: true });
  return res.status(200).json({
    success: true,
    data: result.items,
    meta: { total: result.total, page: query.page, pageSize: query.pageSize },
  });
}

export async function listAdminProducts(req: Request, res: Response) {
  const query = listProductsQuerySchema.parse(req.query);
  const result = await productsService.listProducts(query, { onlyActive: false });
  return res.status(200).json({
    success: true,
    data: result.items,
    meta: { total: result.total, page: query.page, pageSize: query.pageSize },
  });
}

export async function getProduct(req: Request, res: Response) {
  const { id } = productIdParamsSchema.parse(req.params);
  const product = await productsService.getActiveProduct(id);
  return res.status(200).json({ success: true, data: product });
}
