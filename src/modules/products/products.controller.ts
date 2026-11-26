import type { Request, Response } from "express";
import type { CreateProductInput, UpdateProductInput } from "./products.schema";
import { productIdParamsSchema } from "./products.schema";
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
