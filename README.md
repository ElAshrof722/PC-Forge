<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# PC Forge

A small inventory + orders app backed by a custom Express + MongoDB backend (no Firebase).

## Run Locally

**Prerequisites:** Node.js 18+ and a running MongoDB instance (local or Atlas).

1. Install dependencies:
   ```sh
   npm install
   ```
2. Create a `.env` file (copy `.env.example`) and fill in:
   - `MONGODB_URI` — your MongoDB connection string (default: `mongodb://127.0.0.1:27017/pcforge`)
   - `PORT` — optional, defaults to `3000`
   - `GEMINI_API_KEY` — only needed if you use Gemini features
3. Seed the database with the sample catalog (~38 PC parts + 7 sample orders):
   ```sh
   npm run seed             # insert only if BOTH products and orders are empty
   npm run seed:reset       # wipe both collections, then re-seed (good for resetting demo state)
   ```
   `npm run seed` aborts if either collection has any documents — use `seed:reset` once you've started experimenting.
4. Start the dev server (Express + Vite middleware):
   ```sh
   npm run dev
   ```

If the `products` collection is empty when the server boots, you'll see a warning pointing at `npm run seed`.

## API

| Method | Path                  | Body                                                       | Notes                                                  |
|--------|-----------------------|------------------------------------------------------------|--------------------------------------------------------|
| GET    | `/api/products`       | —                                                          | List all products                                      |
| POST   | `/api/products`       | `{ name, category, price, quantity }`                      | Create a product                                       |
| PUT    | `/api/products/:id`   | partial product fields                                     | Update a product                                       |
| DELETE | `/api/products/:id`   | —                                                          | Delete a product (returns 204)                         |
| GET    | `/api/orders`         | —                                                          | List orders, newest first                              |
| POST   | `/api/orders`         | `{ items: [{ productId, quantity }], userId? }`            | Atomically decrements stock; rolls back on any failure |

`:id` values are MongoDB ObjectIds. Errors come back as `{ "error": "..." }` with a 4xx/5xx status.

## Project layout

```
server.ts                # Express entrypoint (also hosts Vite in dev)
server/
  db.ts                  # Mongoose connection helper
  models/
    Product.ts           # Product schema + model
    Order.ts             # Order schema + model
scripts/
  seed.ts                # Catalog + sample-orders seeder (npm run seed[:reset])
src/
  components/Auth.tsx    # Local auth context (no Firebase)
  lib/data.ts            # React hooks calling /api/*
  pages/                 # Dashboard, Products, Orders pages
```

## Seed details

`scripts/seed.ts` populates:

- **Products** — a realistic mid-2024 catalog across CPU, GPU, Motherboard, RAM, Storage, PSU, Case, Cooler, Monitor, Keyboard, Mouse, Headset, and prebuilt Desktop categories (~38 SKUs with USD prices).
- **Orders** — 7 sample orders from `demo-customer-001..007` placed across the last 14 days. Each order's items are deducted from product stock so inventory stays consistent.

Flags:

| Flag           | Effect                                                    |
|----------------|-----------------------------------------------------------|
| `--reset`/`-r` | Wipe `products` and `orders` collections before inserting |
| `--no-orders`  | Seed products only, skip the sample orders                |
