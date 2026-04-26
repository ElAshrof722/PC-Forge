import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
}

interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface Order {
  id: string;
  date: string;
  timestamp?: number;
  totalPrice: number;
  items: OrderItem[];
  userId: string;
}

// In-memory "Database"
let products: Product[] = [
  { id: "1", name: "Gaming PC Alpha", category: "Desktop", price: 1200, quantity: 10 },
  { id: "2", name: "Ryzen 9 5900X", category: "CPU", price: 450, quantity: 25 },
  { id: "3", name: "RTX 3080", category: "GPU", price: 800, quantity: 5 }
];

let orders: Order[] = [];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Products
  app.get("/api/products", (req, res) => {
    res.json(products);
  });

  app.post("/api/products", (req, res) => {
    const newProduct = { ...req.body, id: Math.random().toString(36).substr(2, 9) };
    products.push(newProduct);
    res.status(201).json(newProduct);
  });

  app.put("/api/products/:id", (req, res) => {
    const { id } = req.params;
    const index = products.findIndex(p => p.id === id);
    if (index !== -1) {
      products[index] = { ...products[index], ...req.body, id };
      res.json(products[index]);
    } else {
      res.status(404).json({ error: "Product not found" });
    }
  });

  app.delete("/api/products/:id", (req, res) => {
    const { id } = req.params;
    products = products.filter(p => p.id !== id);
    res.status(204).send();
  });

  // Orders
  app.get("/api/orders", (req, res) => {
    res.json(orders);
  });

  app.post("/api/orders", (req, res) => {
    const { items, userId } = req.body;
    
    // Validate stock and calculate total
    let totalPrice = 0;
    const enrichedItems: OrderItem[] = [];

    for (const item of items) {
      const product = products.find(p => p.id === item.productId);
      if (!product) return res.status(404).json({ error: `Product ${item.productId} not found` });
      if (product.quantity < item.quantity) return res.status(400).json({ error: `Insufficient stock for ${product.name}` });
      
      enrichedItems.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: item.quantity
      });
      totalPrice += product.price * item.quantity;
      
      // Update stock
      product.quantity -= item.quantity;
    }

    const newOrder: Order = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString(),
      timestamp: Date.now(),
      totalPrice,
      items: enrichedItems,
      userId: userId || "guest"
    };

    orders.unshift(newOrder);
    res.status(201).json(newOrder);
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`API available at /api/products and /api/orders`);
  });
}

startServer();
