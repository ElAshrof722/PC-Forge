import "dotenv/config";
import express, { type Request, type Response } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { connectToDatabase } from "./server/db.js";
import { ProductModel } from "./server/models/Product.js";
import { OrderModel } from "./server/models/Order.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface IncomingOrderItem {
  productId: string;
  quantity: number;
}

interface ProductInput {
  name: string;
  category: string;
  price: number;
  quantity: number;
}

const NAME_MAX = 100;
const CATEGORY_MAX = 50;
const USER_ID_MAX = 100;

function serializeProduct(p: any) {
  return {
    id: String(p._id),
    name: p.name,
    category: p.category,
    price: p.price,
    quantity: p.quantity,
  };
}

function serializeOrder(o: any) {
  return {
    id: String(o._id),
    date: o.date,
    timestamp: o.timestamp,
    totalPrice: o.totalPrice,
    items: (o.items ?? []).map((it: any) => ({
      productId: it.productId,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
    })),
    userId: o.userId,
  };
}

type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function validateProductInput(
  body: any,
  partial: boolean
): ValidationResult<Partial<ProductInput>> {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "request body must be a JSON object" };
  }

  const out: Partial<ProductInput> = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);

  if (has("name") || !partial) {
    if (typeof body.name !== "string" || body.name.trim().length === 0 || body.name.length > NAME_MAX) {
      return { ok: false, error: `name must be a non-empty string up to ${NAME_MAX} chars` };
    }
    out.name = body.name.trim();
  }
  if (has("category") || !partial) {
    if (typeof body.category !== "string" || body.category.trim().length === 0 || body.category.length > CATEGORY_MAX) {
      return { ok: false, error: `category must be a non-empty string up to ${CATEGORY_MAX} chars` };
    }
    out.category = body.category.trim();
  }
  if (has("price") || !partial) {
    if (typeof body.price !== "number" || !Number.isFinite(body.price) || body.price < 0) {
      return { ok: false, error: "price must be a finite non-negative number" };
    }
    out.price = body.price;
  }
  if (has("quantity") || !partial) {
    if (typeof body.quantity !== "number" || !Number.isFinite(body.quantity) || body.quantity < 0) {
      return { ok: false, error: "quantity must be a finite non-negative number" };
    }
    out.quantity = body.quantity;
  }

  if (partial && Object.keys(out).length === 0) {
    return { ok: false, error: "no updatable fields supplied" };
  }
  return { ok: true, value: out };
}

async function warnIfEmpty() {
  const count = await ProductModel.estimatedDocumentCount();
  if (count === 0) {
    console.warn(
      "[server] products collection is empty. Run `npm run seed` (or `npm run seed:reset`) to load the catalog."
    );
  }
}

async function startServer() {
  await connectToDatabase();
  await warnIfEmpty();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "256kb" }));

  // --- API Routes ---

  // Products
  app.get("/api/products", async (_req: Request, res: Response) => {
    try {
      const products = await ProductModel.find().sort({ createdAt: -1 }).lean();
      res.json(products.map(serializeProduct));
    } catch (err) {
      console.error("GET /api/products failed:", err);
      res.status(500).json({ error: "Failed to load products" });
    }
  });

  app.post("/api/products", async (req: Request, res: Response) => {
    const parsed = validateProductInput(req.body, false);
    if (parsed.ok === false) return res.status(400).json({ error: parsed.error });
    try {
      const created = await ProductModel.create(parsed.value);
      res.status(201).json(serializeProduct(created.toObject()));
    } catch (err) {
      console.error("POST /api/products failed:", err);
      res.status(500).json({ error: "Failed to create product" });
    }
  });

  app.put("/api/products/:id", async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: "Product not found" });
    }
    const parsed = validateProductInput(req.body, true);
    if (parsed.ok === false) return res.status(400).json({ error: parsed.error });
    try {
      const updated = await ProductModel.findByIdAndUpdate(
        id,
        { $set: parsed.value },
        { new: true, runValidators: true }
      );
      if (!updated) return res.status(404).json({ error: "Product not found" });
      res.json(serializeProduct(updated.toObject()));
    } catch (err) {
      console.error(`PUT /api/products/${id} failed:`, err);
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: "Product not found" });
    }
    try {
      const result = await ProductModel.findByIdAndDelete(id);
      if (!result) return res.status(404).json({ error: "Product not found" });
      res.status(204).send();
    } catch (err) {
      console.error(`DELETE /api/products/${id} failed:`, err);
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // Orders
  app.get("/api/orders", async (_req: Request, res: Response) => {
    try {
      const orders = await OrderModel.find().sort({ timestamp: -1 }).lean();
      res.json(orders.map(serializeOrder));
    } catch (err) {
      console.error("GET /api/orders failed:", err);
      res.status(500).json({ error: "Failed to load orders" });
    }
  });

  app.post("/api/orders", async (req: Request, res: Response) => {
    const { items, userId } = (req.body ?? {}) as {
      items?: IncomingOrderItem[];
      userId?: string;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "items must be a non-empty array" });
    }
    if (items.length > 50) {
      return res.status(400).json({ error: "orders are limited to 50 items" });
    }
    for (const item of items) {
      if (!item || typeof item.productId !== "string") {
        return res.status(400).json({ error: "each item requires a productId string" });
      }
      if (typeof item.quantity !== "number" || !Number.isFinite(item.quantity) || item.quantity <= 0) {
        return res.status(400).json({ error: "each item requires a positive numeric quantity" });
      }
      if (!mongoose.isValidObjectId(item.productId)) {
        return res.status(404).json({ error: `Product ${item.productId} not found` });
      }
    }

    let safeUserId = "guest";
    if (userId !== undefined && userId !== null) {
      if (typeof userId !== "string") {
        return res.status(400).json({ error: "userId must be a string" });
      }
      if (userId.length > USER_ID_MAX) {
        return res.status(400).json({ error: `userId exceeds ${USER_ID_MAX} chars` });
      }
      if (userId.trim().length > 0) safeUserId = userId.trim();
    }

    try {
      const order = await placeOrder(items, safeUserId);
      res.status(201).json(serializeOrder(order));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to place order";
      const status = /not found/i.test(message) ? 404 : /insufficient/i.test(message) ? 400 : 500;
      if (status === 500) console.error("POST /api/orders failed:", err);
      res.status(status).json({ error: message });
    }
  });

  // 404 for any unmatched /api/* route — must run before the SPA catch-all in production.
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "Not found" });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`API available at /api/products and /api/orders`);
  });
}

/**
 * Place an order with stock decrement.
 *
 * Tries a multi-document transaction first (replica sets / Atlas). If the deployment
 * is standalone Mongo (no transactions), falls back to per-item atomic decrements
 * with best-effort compensating rollback. Any failed compensations are logged with
 * enough context to reconcile manually.
 */
async function placeOrder(items: IncomingOrderItem[], userId: string) {
  // Attempt transactional path.
  const session = await mongoose.startSession();
  try {
    let createdId: unknown = null;
    await session.withTransaction(async () => {
      const enriched: { productId: string; name: string; price: number; quantity: number }[] = [];
      let totalPrice = 0;

      for (const item of items) {
        const updated = await ProductModel.findOneAndUpdate(
          { _id: item.productId, quantity: { $gte: item.quantity } },
          { $inc: { quantity: -item.quantity } },
          { new: true, session }
        );
        if (!updated) {
          const exists = await ProductModel.findById(item.productId).session(session).lean();
          throw exists
            ? new Error(`Insufficient stock for ${(exists as any).name}`)
            : new Error(`Product ${item.productId} not found`);
        }
        const u = updated as unknown as { _id: unknown; name: string; price: number };
        enriched.push({
          productId: String(u._id),
          name: u.name,
          price: u.price,
          quantity: item.quantity,
        });
        totalPrice += u.price * item.quantity;
      }

      const docs = await OrderModel.create(
        [
          {
            date: new Date().toISOString(),
            timestamp: Date.now(),
            totalPrice,
            items: enriched,
            userId,
          },
        ],
        { session }
      );
      createdId = docs[0]._id;
    });

    return await OrderModel.findById(createdId).lean();
  } catch (err: any) {
    // Standalone MongoDB throws when a transaction is started — fall back to compensating writes.
    const looksLikeNoTxnSupport =
      err?.code === 20 ||
      err?.codeName === "IllegalOperation" ||
      /Transaction numbers are only allowed on a replica set member or mongos/i.test(err?.message ?? "") ||
      /transactions are not supported/i.test(err?.message ?? "");

    if (!looksLikeNoTxnSupport) throw err;

    return await placeOrderBestEffort(items, userId);
  } finally {
    await session.endSession();
  }
}

async function placeOrderBestEffort(items: IncomingOrderItem[], userId: string) {
  const applied: { productId: string; quantity: number }[] = [];
  const enriched: { productId: string; name: string; price: number; quantity: number }[] = [];
  let totalPrice = 0;

  try {
    for (const item of items) {
      const updated = await ProductModel.findOneAndUpdate(
        { _id: item.productId, quantity: { $gte: item.quantity } },
        { $inc: { quantity: -item.quantity } },
        { new: true }
      );
      if (!updated) {
        const exists = await ProductModel.findById(item.productId).lean();
        throw exists
          ? new Error(`Insufficient stock for ${(exists as any).name}`)
          : new Error(`Product ${item.productId} not found`);
      }
      const u = updated as unknown as { _id: unknown; name: string; price: number };
      applied.push({ productId: item.productId, quantity: item.quantity });
      enriched.push({
        productId: String(u._id),
        name: u.name,
        price: u.price,
        quantity: item.quantity,
      });
      totalPrice += u.price * item.quantity;
    }

    const created = await OrderModel.create({
      date: new Date().toISOString(),
      timestamp: Date.now(),
      totalPrice,
      items: enriched,
      userId,
    });
    return created.toObject();
  } catch (err) {
    // Compensating rollback: re-credit any stock we decremented before the failure.
    const results = await Promise.allSettled(
      applied.map((a) =>
        ProductModel.updateOne({ _id: a.productId }, { $inc: { quantity: a.quantity } })
      )
    );
    results.forEach((r, i) => {
      if (r.status === "rejected") {
        console.error(
          `[order-rollback] FAILED to restore stock for product=${applied[i].productId} qty=${applied[i].quantity}. Manual reconciliation required.`,
          r.reason
        );
      }
    });
    throw err;
  }
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
