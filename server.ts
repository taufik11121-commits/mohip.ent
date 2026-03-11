import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import multer from "multer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({ dest: 'uploads/' });

let db = new Database("ledger.db");

function initializeDb(database: any) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT,
      role TEXT CHECK(role IN ('admin', 'user')),
      full_name TEXT,
      designation TEXT,
      company TEXT,
      permissions TEXT DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      type TEXT,
      cost_price REAL,
      is_deleted INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      quantity_drums REAL,
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      phone TEXT,
      address TEXT,
      created_by INTEGER,
      is_deleted INTEGER DEFAULT 0,
      FOREIGN KEY(created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      product_id INTEGER,
      quantity_drums REAL,
      sale_price REAL,
      paid_amount REAL,
      is_special_discount INTEGER DEFAULT 0,
      sale_date DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      is_deleted INTEGER DEFAULT 0,
      FOREIGN KEY(client_id) REFERENCES clients(id),
      FOREIGN KEY(product_id) REFERENCES products(id),
      FOREIGN KEY(created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER,
      amount REAL,
      payment_method TEXT CHECK(payment_method IN ('cash', 'bank', 'bkash', 'digital')),
      payment_date DATETIME,
      reference_no TEXT,
      provider_name TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sale_id) REFERENCES sales(id),
      FOREIGN KEY(created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  // Migration for existing users table
  try { database.exec("ALTER TABLE users ADD COLUMN full_name TEXT"); } catch(e) {}
  try { database.exec("ALTER TABLE users ADD COLUMN designation TEXT"); } catch(e) {}
  try { database.exec("ALTER TABLE users ADD COLUMN company TEXT"); } catch(e) {}
  try { database.exec("ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT '[]'"); } catch(e) {}
  try { database.exec("ALTER TABLE sales ADD COLUMN sale_date DATETIME"); } catch(e) {}

  // Remove old admin accounts if they exist
  database.prepare("DELETE FROM users WHERE username IN (?, ?)").run("Admin", "Admin123");

  // Seed Admin User if not exists
  const adminExists = database.prepare("SELECT * FROM users WHERE username = ?").get("ME02");
  const allPermissions = JSON.stringify(['dashboard', 'inventory', 'sales', 'clients', 'reports', 'users', 'history']);
  const defaultPermissions = JSON.stringify(['dashboard', 'inventory', 'sales', 'clients', 'reports']);
  
  if (!adminExists) {
    database.prepare("INSERT INTO users (username, password, role, full_name, designation, company, permissions) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run("ME02", "436253191", "admin", "Md Taufikur Rahman", "Commercial Manager", "Mohip Enterprise", allPermissions);
  } else {
    database.prepare("UPDATE users SET permissions = ? WHERE username = ?")
      .run(allPermissions, "ME02");
  }

  // Seed other default users
  const defaultUsers = [
    { username: 'ME01', name: 'User One', desig: 'Sales Executive' },
    { username: 'ME03', name: 'User Three', desig: 'Sales Executive' },
    { username: 'ME04', name: 'User Four', desig: 'Sales Executive' },
    { username: 'ME05', name: 'User Five', desig: 'Sales Executive' },
    { username: 'MEowner', name: 'Owner', desig: 'Proprietor', role: 'admin' }
  ];

  for (const u of defaultUsers) {
    const exists = database.prepare("SELECT * FROM users WHERE username = ?").get(u.username);
    if (!exists) {
      database.prepare("INSERT INTO users (username, password, role, full_name, designation, company, permissions) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(u.username, "mohipent1984", u.role || "user", u.name, u.desig, "Mohip Enterprise", defaultPermissions);
    }
  }
}

initializeDb(db);

async function startServer() {
  const app = express();
  app.use(express.json());

  // Auth Middleware (Simplified for demo)
  const auth = (req: any, res: any, next: any) => {
    const userId = req.headers["x-user-id"];
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    req.user = user;
    next();
  };

  // API Routes
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password);
    if (user) {
      res.json(user);
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Profile Update (Self)
  app.post("/api/user/profile", auth, (req: any, res) => {
    const { full_name, designation, password } = req.body;
    try {
      if (password) {
        db.prepare("UPDATE users SET full_name = ?, designation = ?, password = ? WHERE id = ?")
          .run(full_name, designation, password, req.user.id);
      } else {
        db.prepare("UPDATE users SET full_name = ?, designation = ? WHERE id = ?")
          .run(full_name, designation, req.user.id);
      }
      
      const updatedUser = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
      res.json(updatedUser);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Products
  app.get("/api/products", auth, (req: any, res) => {
    const products = db.prepare("SELECT p.*, s.quantity_drums FROM products p LEFT JOIN stock s ON p.id = s.product_id WHERE p.is_deleted = 0").all();
    res.json(products);
  });

  app.post("/api/products", auth, (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
    const { name, type, cost_price, initial_stock } = req.body;
    const info = db.prepare("INSERT INTO products (name, type, cost_price) VALUES (?, ?, ?)").run(name, type, cost_price);
    db.prepare("INSERT INTO stock (product_id, quantity_drums) VALUES (?, ?)").run(info.lastInsertRowid, initial_stock || 0);
    
    db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)").run(req.user.id, "ADD_PRODUCT", `Added product ${name}`);
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/products/:id", auth, (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
    db.prepare("UPDATE products SET is_deleted = 1 WHERE id = ?").run(req.params.id);
    db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)").run(req.user.id, "DELETE_PRODUCT", `Deleted product ID ${req.params.id}`);
    res.json({ success: true });
  });

  // Stock Update
  app.post("/api/stock/update", auth, (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
    const { product_id, quantity_drums } = req.body;
    db.prepare("UPDATE stock SET quantity_drums = quantity_drums + ? WHERE product_id = ?").run(quantity_drums, product_id);
    db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)").run(req.user.id, "UPDATE_STOCK", `Updated stock for product ${product_id} by ${quantity_drums} drums`);
    res.json({ success: true });
  });

  // Clients
  app.get("/api/clients", auth, (req: any, res) => {
    let clients;
    if (req.user.role === "admin") {
      clients = db.prepare("SELECT * FROM clients WHERE is_deleted = 0").all();
    } else {
      clients = db.prepare("SELECT * FROM clients WHERE is_deleted = 0 AND created_by = ?").all(req.user.id);
    }
    res.json(clients);
  });

  app.post("/api/clients", auth, (req: any, res) => {
    const { name, phone, address } = req.body;
    const info = db.prepare("INSERT INTO clients (name, phone, address, created_by) VALUES (?, ?, ?, ?)").run(name, phone, address, req.user.id);
    res.json({ id: info.lastInsertRowid });
  });

  // Sales
  app.get("/api/sales", auth, (req: any, res) => {
    let sales;
    const query = `
      SELECT s.*, c.name as client_name, p.name as product_name, u.username as creator_name
      FROM sales s
      JOIN clients c ON s.client_id = c.id
      JOIN products p ON s.product_id = p.id
      JOIN users u ON s.created_by = u.id
      WHERE s.is_deleted = 0
    `;
    if (req.user.role === "admin") {
      sales = db.prepare(query).all();
    } else {
      sales = db.prepare(query + " AND s.created_by = ?").all(req.user.id);
    }
    res.json(sales);
  });

  app.post("/api/sales", auth, (req: any, res) => {
    const { client_id, product_id, quantity_drums, sale_price, paid_amount, is_special_discount, sale_date, payment_method, reference_no, provider_name } = req.body;
    
    // Check stock
    const stock = db.prepare("SELECT quantity_drums FROM stock WHERE product_id = ?").get(product_id) as any;
    if (!stock || stock.quantity_drums < quantity_drums) {
      return res.status(400).json({ error: "Insufficient stock" });
    }

    const transaction = db.transaction(() => {
      const info = db.prepare("INSERT INTO sales (client_id, product_id, quantity_drums, sale_price, paid_amount, is_special_discount, sale_date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(client_id, product_id, quantity_drums, sale_price, paid_amount, is_special_discount ? 1 : 0, sale_date || new Date().toISOString(), req.user.id);
      
      const saleId = info.lastInsertRowid;

      // Also record initial payment if any
      if (paid_amount > 0) {
        db.prepare("INSERT INTO payments (sale_id, amount, payment_method, payment_date, reference_no, provider_name, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(saleId, paid_amount, payment_method || 'cash', sale_date || new Date().toISOString(), reference_no || '', provider_name || '', req.user.id);
      }

      db.prepare("UPDATE stock SET quantity_drums = quantity_drums - ? WHERE product_id = ?")
        .run(quantity_drums, product_id);
      
      db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
        .run(req.user.id, "SALE_ENTRY", `Sold ${quantity_drums} drums of product ${product_id} to client ${client_id}`);
    });

    transaction();
    res.json({ success: true });
  });

  // Payments
  app.get("/api/payments/:saleId", auth, (req: any, res) => {
    const payments = db.prepare("SELECT * FROM payments WHERE sale_id = ? ORDER BY payment_date DESC").all(req.params.saleId);
    res.json(payments);
  });

  app.post("/api/payments", auth, (req: any, res) => {
    const { sale_id, amount, payment_method, payment_date, reference_no, provider_name } = req.body;
    
    const transaction = db.transaction(() => {
      db.prepare("INSERT INTO payments (sale_id, amount, payment_method, payment_date, reference_no, provider_name, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(sale_id, amount, payment_method, payment_date || new Date().toISOString(), reference_no || '', provider_name || '', req.user.id);
      
      db.prepare("UPDATE sales SET paid_amount = paid_amount + ? WHERE id = ?").run(amount, sale_id);
      
      db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
        .run(req.user.id, "ADD_PAYMENT", `Added payment of ${amount} for sale ID ${sale_id}`);
    });

    transaction();
    res.json({ success: true });
  });

  // User Management (Superadmin ME02 only)
  app.get("/api/admin/users", auth, (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    const users = db.prepare("SELECT id, username, role, full_name, designation, company, permissions FROM users").all();
    res.json(users);
  });

  app.post("/api/admin/users", auth, (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    const { username, password, role, full_name, designation, company, permissions } = req.body;
    try {
      const info = db.prepare("INSERT INTO users (username, password, role, full_name, designation, company, permissions) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(username, password, role, full_name, designation, company, JSON.stringify(permissions || []));
      
      db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
        .run(req.user.id, "CREATE_USER", `Created user ${username} (${full_name})`);
        
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/admin/users/:id", auth, (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    if (parseInt(req.params.id) === req.user.id) return res.status(400).json({ error: "Cannot delete yourself" });
    
    const targetUser = db.prepare("SELECT username FROM users WHERE id = ?").get(req.params.id) as any;
    db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
    
    db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
      .run(req.user.id, "DELETE_USER", `Deleted user ${targetUser?.username || req.params.id}`);
      
    res.json({ success: true });
  });

  app.put("/api/admin/users/:id", auth, (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    const { username, role, full_name, designation, company, permissions, password } = req.body;
    
    try {
      if (password) {
        db.prepare("UPDATE users SET username = ?, role = ?, full_name = ?, designation = ?, company = ?, permissions = ?, password = ? WHERE id = ?")
          .run(username, role, full_name, designation, company, JSON.stringify(permissions || []), password, req.params.id);
      } else {
        db.prepare("UPDATE users SET username = ?, role = ?, full_name = ?, designation = ?, company = ?, permissions = ? WHERE id = ?")
          .run(username, role, full_name, designation, company, JSON.stringify(permissions || []), req.params.id);
      }
      
      db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
        .run(req.user.id, "UPDATE_USER", `Updated user ${username} (${full_name})`);
        
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Deleted History (Superadmin ME02 only)
  app.get("/api/admin/history", auth, (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    const deletedProducts = db.prepare("SELECT * FROM products WHERE is_deleted = 1").all();
    const deletedSales = db.prepare("SELECT s.*, c.name as client_name, p.name as product_name FROM sales s JOIN clients c ON s.client_id = c.id JOIN products p ON s.product_id = p.id WHERE s.is_deleted = 1").all();
    const auditLogs = db.prepare("SELECT a.*, u.username FROM audit_log a JOIN users u ON a.user_id = u.id ORDER BY timestamp DESC").all();
    res.json({ deletedProducts, deletedSales, auditLogs });
  });

  // Backup (Superadmin ME02 only)
  app.get("/api/admin/backup", (req: any, res) => {
    const userId = req.headers["x-user-id"] || req.query.token;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any;
    if (!user || user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    
    const dbPath = path.join(__dirname, "ledger.db");
    res.download(dbPath, `backup_${new Date().toISOString().split('T')[0]}.db`);
  });

  // Import (Superadmin ME02 only)
  app.post("/api/admin/import", auth, upload.single('database'), (req: any, res) => {
    if (req.user.username !== "ME02") return res.status(403).json({ error: "Forbidden: Superadmin access required" });
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    try {
      const tempPath = req.file.path;
      const dbPath = path.join(__dirname, "ledger.db");

      // Close current DB
      db.close();

      // Replace file
      fs.copyFileSync(tempPath, dbPath);
      fs.unlinkSync(tempPath);

      // Re-open DB
      db = new Database("ledger.db");
      initializeDb(db);

      db.prepare("INSERT INTO audit_log (user_id, action, details) VALUES (?, ?, ?)")
        .run(req.user.id, "IMPORT_DATABASE", "Imported database from backup file");

      res.json({ success: true });
    } catch (err: any) {
      console.error(err);
      // Try to recover
      try { db = new Database("ledger.db"); initializeDb(db); } catch(e) {}
      res.status(500).json({ error: "Failed to import database: " + err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
