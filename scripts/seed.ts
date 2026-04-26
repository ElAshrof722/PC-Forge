/**
 * Seed script for PC Forge.
 *
 * Usage:
 *   npm run seed             # insert seed data only if collections are empty
 *   npm run seed:reset       # wipe products + orders, then insert
 *
 * The catalog is a realistic mid-2024 snapshot of common PC parts (USD).
 * Sample orders are generated against the seeded products so the Dashboard
 * shows non-zero revenue/order counts immediately.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectToDatabase, disconnectFromDatabase } from "../server/db.js";
import { ProductModel } from "../server/models/Product.js";
import { OrderModel } from "../server/models/Order.js";

interface SeedProduct {
  name: string;
  category: string;
  price: number;
  quantity: number;
}

const SEED_PRODUCTS: SeedProduct[] = [
  // CPUs
  { name: "AMD Ryzen 9 7950X3D",            category: "CPU",         price: 599.00, quantity: 18 },
  { name: "AMD Ryzen 7 7800X3D",            category: "CPU",         price: 399.00, quantity: 32 },
  { name: "AMD Ryzen 5 7600",               category: "CPU",         price: 219.00, quantity: 45 },
  { name: "Intel Core i9-14900K",           category: "CPU",         price: 549.00, quantity: 22 },
  { name: "Intel Core i7-14700K",           category: "CPU",         price: 389.00, quantity: 28 },
  { name: "Intel Core i5-14600K",           category: "CPU",         price: 289.00, quantity: 36 },

  // GPUs
  { name: "NVIDIA GeForce RTX 4090 Founders",     category: "GPU",   price: 1799.00, quantity: 4  },
  { name: "ASUS ROG Strix RTX 4080 Super OC",     category: "GPU",   price: 1199.00, quantity: 9  },
  { name: "MSI Gaming Trio RTX 4070 Ti Super",    category: "GPU",   price: 829.00,  quantity: 14 },
  { name: "Gigabyte Eagle RTX 4070 Super",        category: "GPU",   price: 619.00,  quantity: 20 },
  { name: "AMD Radeon RX 7900 XTX Reference",     category: "GPU",   price: 949.00,  quantity: 7  },
  { name: "PowerColor Hellhound RX 7800 XT",      category: "GPU",   price: 519.00,  quantity: 16 },

  // Motherboards
  { name: "ASUS ROG Strix X670E-E Gaming WiFi",   category: "Motherboard", price: 489.00, quantity: 11 },
  { name: "MSI MAG B650 Tomahawk WiFi",           category: "Motherboard", price: 239.00, quantity: 24 },
  { name: "ASUS ROG Maximus Z790 Hero",           category: "Motherboard", price: 629.00, quantity: 8  },
  { name: "Gigabyte Z790 Aorus Elite AX",         category: "Motherboard", price: 289.00, quantity: 19 },

  // RAM
  { name: "Corsair Vengeance 32GB DDR5-6000 (2x16)",   category: "RAM", price: 119.00, quantity: 60 },
  { name: "G.Skill Trident Z5 RGB 64GB DDR5-6400",     category: "RAM", price: 259.00, quantity: 22 },
  { name: "Kingston Fury Beast 16GB DDR5-5200",        category: "RAM", price: 64.00,  quantity: 80 },

  // Storage
  { name: "Samsung 990 Pro 2TB NVMe SSD",         category: "Storage", price: 169.00, quantity: 40 },
  { name: "WD Black SN850X 1TB NVMe SSD",         category: "Storage", price: 89.00,  quantity: 55 },
  { name: "Crucial T700 4TB Gen5 NVMe SSD",       category: "Storage", price: 549.00, quantity: 9  },
  { name: "Seagate IronWolf 8TB HDD",             category: "Storage", price: 189.00, quantity: 26 },

  // Power supplies
  { name: "Corsair RM1000x SHIFT 1000W 80+ Gold",       category: "PSU", price: 219.00, quantity: 17 },
  { name: "Seasonic Focus GX-850 850W 80+ Gold",        category: "PSU", price: 149.00, quantity: 30 },
  { name: "be quiet! Pure Power 12 M 750W 80+ Gold",    category: "PSU", price: 109.00, quantity: 38 },

  // Cases
  { name: "Lian Li O11 Dynamic EVO XL",          category: "Case", price: 229.00, quantity: 14 },
  { name: "Fractal Design North",                category: "Case", price: 139.00, quantity: 27 },
  { name: "NZXT H7 Flow",                        category: "Case", price: 129.00, quantity: 33 },

  // Cooling
  { name: "Noctua NH-D15 Chromax Black",         category: "Cooler", price: 119.00, quantity: 25 },
  { name: "Arctic Liquid Freezer III 360mm",     category: "Cooler", price: 109.00, quantity: 31 },
  { name: "Corsair iCUE H150i Elite Capellix XT",category: "Cooler", price: 199.00, quantity: 18 },

  // Peripherals
  { name: "LG UltraGear 27GR95QE 27\" QHD OLED 240Hz",  category: "Monitor",  price: 749.00, quantity: 12 },
  { name: "Dell Alienware AW3423DWF 34\" QD-OLED",      category: "Monitor",  price: 899.00, quantity: 8  },
  { name: "Keychron Q3 Mechanical Keyboard",            category: "Keyboard", price: 199.00, quantity: 22 },
  { name: "Logitech G Pro X Superlight 2",              category: "Mouse",    price: 159.00, quantity: 41 },
  { name: "SteelSeries Arctis Nova Pro Wireless",       category: "Headset",  price: 349.00, quantity: 15 },

  // Prebuilt desktops
  { name: "PC Forge Apex 7800X3D / RTX 4070 Super",     category: "Desktop", price: 1899.00, quantity: 6 },
  { name: "PC Forge Titan 14900K / RTX 4090",           category: "Desktop", price: 3899.00, quantity: 3 },
];

interface SeedOrderSpec {
  userId: string;
  daysAgo: number;
  items: { productName: string; quantity: number }[];
}

const SEED_ORDERS: SeedOrderSpec[] = [
  {
    userId: "demo-customer-001",
    daysAgo: 14,
    items: [
      { productName: "PC Forge Apex 7800X3D / RTX 4070 Super", quantity: 1 },
      { productName: "LG UltraGear 27GR95QE 27\" QHD OLED 240Hz", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-002",
    daysAgo: 9,
    items: [
      { productName: "AMD Ryzen 7 7800X3D", quantity: 1 },
      { productName: "MSI MAG B650 Tomahawk WiFi", quantity: 1 },
      { productName: "Corsair Vengeance 32GB DDR5-6000 (2x16)", quantity: 1 },
      { productName: "Samsung 990 Pro 2TB NVMe SSD", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-003",
    daysAgo: 6,
    items: [
      { productName: "NVIDIA GeForce RTX 4090 Founders", quantity: 1 },
      { productName: "Corsair RM1000x SHIFT 1000W 80+ Gold", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-004",
    daysAgo: 4,
    items: [
      { productName: "Logitech G Pro X Superlight 2", quantity: 2 },
      { productName: "Keychron Q3 Mechanical Keyboard", quantity: 1 },
      { productName: "SteelSeries Arctis Nova Pro Wireless", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-005",
    daysAgo: 3,
    items: [
      { productName: "Intel Core i5-14600K", quantity: 1 },
      { productName: "Gigabyte Z790 Aorus Elite AX", quantity: 1 },
      { productName: "Kingston Fury Beast 16GB DDR5-5200", quantity: 2 },
      { productName: "WD Black SN850X 1TB NVMe SSD", quantity: 1 },
      { productName: "NZXT H7 Flow", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-006",
    daysAgo: 2,
    items: [
      { productName: "PowerColor Hellhound RX 7800 XT", quantity: 1 },
      { productName: "Arctic Liquid Freezer III 360mm", quantity: 1 },
    ],
  },
  {
    userId: "demo-customer-007",
    daysAgo: 1,
    items: [
      { productName: "Dell Alienware AW3423DWF 34\" QD-OLED", quantity: 1 },
    ],
  },
];

function parseFlags(argv: string[]) {
  return {
    reset: argv.includes("--reset") || argv.includes("-r"),
    skipOrders: argv.includes("--no-orders"),
  };
}

interface SeededProduct {
  _id: unknown;
  name: string;
  category: string;
  price: number;
  quantity: number;
}

async function seedProducts(): Promise<SeededProduct[]> {
  const inserted = await ProductModel.insertMany(SEED_PRODUCTS, { ordered: true });
  console.log(`[seed] inserted ${inserted.length} products`);
  return inserted.map((d) => d.toObject() as SeededProduct);
}

/**
 * Insert sample orders, atomically decrementing stock per item.
 * If any item lacks stock, that whole order is skipped and any partial decrements are rolled back.
 * If the OrderModel.insertMany throws after stock was decremented, all decrements are rolled back.
 */
async function seedOrders(products: SeededProduct[]): Promise<void> {
  const productByName = new Map<string, SeededProduct>(products.map((p) => [p.name, p]));
  const acceptedOrders: any[] = [];
  const allDecrements: { productId: unknown; quantity: number }[] = [];

  for (const spec of SEED_ORDERS) {
    const perOrderDecrements: { productId: unknown; quantity: number }[] = [];
    const enriched: { productId: string; name: string; price: number; quantity: number }[] = [];
    let totalPrice = 0;
    let skip = false;
    let skipReason = "";

    for (const item of spec.items) {
      const product = productByName.get(item.productName);
      if (!product) {
        skipReason = `product "${item.productName}" not in seed catalog`;
        skip = true;
        break;
      }

      const updated = await ProductModel.findOneAndUpdate(
        { _id: product._id, quantity: { $gte: item.quantity } },
        { $inc: { quantity: -item.quantity } },
        { new: true }
      );

      if (!updated) {
        skipReason = `insufficient stock for "${product.name}" (need ${item.quantity})`;
        skip = true;
        break;
      }

      perOrderDecrements.push({ productId: product._id, quantity: item.quantity });
      enriched.push({
        productId: String(product._id),
        name: product.name,
        price: product.price,
        quantity: item.quantity,
      });
      totalPrice += product.price * item.quantity;
    }

    if (skip) {
      // Roll back any decrements applied for this order before bailing.
      for (const d of perOrderDecrements) {
        await ProductModel.updateOne({ _id: d.productId }, { $inc: { quantity: d.quantity } });
      }
      console.warn(`[seed] order for ${spec.userId} skipped: ${skipReason}`);
      continue;
    }

    allDecrements.push(...perOrderDecrements);
    const placedAt = new Date(Date.now() - spec.daysAgo * 24 * 60 * 60 * 1000);
    acceptedOrders.push({
      date: placedAt.toISOString(),
      timestamp: placedAt.getTime(),
      totalPrice,
      items: enriched,
      userId: spec.userId,
    });
  }

  if (acceptedOrders.length === 0) {
    console.log("[seed] no orders to insert");
    return;
  }

  try {
    const inserted = await OrderModel.insertMany(acceptedOrders, { ordered: true });
    console.log(`[seed] inserted ${inserted.length} orders (stock decremented accordingly)`);
  } catch (err) {
    // Insert failed — undo every decrement so inventory matches the (now empty) orders set.
    console.error("[seed] order insert failed, rolling back stock decrements:", err);
    for (const d of allDecrements) {
      await ProductModel.updateOne({ _id: d.productId }, { $inc: { quantity: d.quantity } });
    }
    throw err;
  }
}

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  console.log(`[seed] starting (reset=${flags.reset}, skipOrders=${flags.skipOrders})`);

  await connectToDatabase();

  try {
    const productCount = await ProductModel.estimatedDocumentCount();
    const orderCount = await OrderModel.estimatedDocumentCount();

    if (flags.reset) {
      const p = await ProductModel.deleteMany({});
      const o = await OrderModel.deleteMany({});
      console.log(`[seed] reset: removed ${p.deletedCount} products and ${o.deletedCount} orders`);
    } else if (productCount > 0 || orderCount > 0) {
      console.log(
        `[seed] aborting: database is not empty (products=${productCount}, orders=${orderCount}). ` +
          `Run with --reset to wipe and re-seed.`
      );
      return;
    }

    const products = await seedProducts();
    if (!flags.skipOrders) {
      await seedOrders(products);
    }
    console.log("[seed] done");
  } catch (err) {
    console.error("[seed] FAILED:", err);
    process.exitCode = 1;
  } finally {
    await disconnectFromDatabase();
    // Mongoose may keep an idle handle briefly — schedule a hard exit as a fallback.
    setTimeout(() => process.exit(process.exitCode ?? 0), 250).unref();
  }
}

main().catch((err) => {
  console.error("[seed] uncaught error:", err);
  mongoose.disconnect().finally(() => process.exit(1));
});
