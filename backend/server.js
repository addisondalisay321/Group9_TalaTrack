const express = require("express");       
const mysql = require("mysql2/promise");  
const fs = require("fs");                 
const path = require("path");             
const crypto = require("crypto");         

const PORT = process.env.PORT || 3000;
const FRONTEND_FOLDER = path.join(__dirname, ".."); 
const SQL_FILE = path.join(__dirname, "database.sql");

const DB_CONFIG = {
  host: "localhost",
  port: 3306,
  user: "root",
  password: "", 
};
const DATABASE_NAME = "talatrack"; 

let pool; 

const app = express();
app.use(express.json({ limit: "10mb" })); 

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return salt + ":" + hash;
}
function passwordMatches(password, savedHash) {
  const [salt, hash] = savedHash.split(":");
  const attempt = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, "hex"));
}

function toSqlDateTime(isoText) {
  return new Date(isoText).toISOString().slice(0, 19).replace("T", " ");
}
function fromSqlDateTime(sqlText) {
  return new Date(String(sqlText).replace(" ", "T") + "Z").toISOString();
}

function asList(value) {
  return Array.isArray(value) ? value : [];
}


function route(handler) {
  return (req, res) => {
    handler(req, res).catch((error) => {
      console.error(error);
      if (error.code === "ER_DATA_TOO_LONG") {
        return res.status(400).json({ error: "One of the values is too long to save." });
      }
      res.status(500).json({ error: "Database error. Is MySQL running?" });
    });
  };
}

const loggedInTokens = new Set(); 

function requireLogin(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!loggedInTokens.has(token)) {
    return res.status(401).json({ error: "Please log in first." });
  }
  next(); 
}

async function getOwner() {
  const [rows] = await pool.query("SELECT id, username, password_hash FROM users ORDER BY id LIMIT 1");
  return rows[0];
}

app.post("/api/login", route(async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "").trim();
  const owner = await getOwner();

  if (!owner || username !== owner.username || !passwordMatches(password, owner.password_hash)) {
    return res.status(401).json({ error: "Incorrect username or password." });
  }
  const token = crypto.randomBytes(24).toString("hex");
  loggedInTokens.add(token);
  res.json({ token, username: owner.username });
}));

app.post("/api/logout", requireLogin, (req, res) => {
  loggedInTokens.delete((req.headers.authorization || "").replace("Bearer ", ""));
  res.json({ ok: true });
});

app.get("/api/user", requireLogin, route(async (req, res) => {
  const owner = await getOwner();
  res.json({ username: owner.username });
}));

app.put("/api/user", requireLogin, route(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "").trim();
  const newUsername = String(req.body.newUsername || "").trim();
  const newPassword = String(req.body.newPassword || "").trim();
  const owner = await getOwner();

  if (!passwordMatches(currentPassword, owner.password_hash)) {
    return res.status(400).json({ error: "Current password is incorrect." });
  }
  if (!newUsername || newPassword.length < 6) {
    return res.status(400).json({
      error: "Username is required and the new password must be at least 6 characters.",
    });
  }
  await pool.query("UPDATE users SET username = ?, password_hash = ? WHERE id = ?", [
    newUsername,
    hashPassword(newPassword),
    owner.id,
  ]);
  res.json({ username: newUsername });
}));

const REPAIR_STATUSES = ["Pending", "In Progress", "Completed", "Released"];

function isBadNumber(value) {
  return value !== undefined && !(Number(value) >= 0);
}
function isBadDate(value) {
  return Number.isNaN(new Date(value).getTime());
}

function findDuplicate(list, field) {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[field])) return item[field];
    seen.add(item[field]);
  }
  return null;
}

function checkData(data) {
  if (!data || typeof data !== "object") return "No data received.";

  for (const listName of ["products", "movements", "sales", "repairs"]) {
    if (!Array.isArray(data[listName])) return `"${listName}" must be a list.`;
  }
  if (data.serviceCatalog !== undefined && !Array.isArray(data.serviceCatalog)) {
    return '"serviceCatalog" must be a list.';
  }
  const serviceCatalog = asList(data.serviceCatalog);

  for (const product of data.products) {
    if (!product.id || !String(product.name || "").trim()) {
      return "Every product needs an id and a name.";
    }
    for (const field of ["price", "stock", "minimum", "maximum"]) {
      if (isBadNumber(product[field])) return `Product "${product.name}" has an invalid ${field}.`;
    }
  }
  for (const service of serviceCatalog) {
    if (!service.id || !String(service.name || "").trim()) return "Every service needs an id and a name.";
    if (isBadNumber(service.price)) return `Service "${service.name}" has an invalid price.`;
  }
  for (const movement of data.movements) {
    if (!(Number(movement.quantity) > 0)) return "Stock quantity must be at least 1.";
    if (isBadDate(movement.date)) return "A stock movement has an invalid date.";
  }
  for (const sale of data.sales) {
    if (!sale.id) return "Every sale needs an id.";
    if (isBadNumber(sale.total)) return "A sale has an invalid total.";
    if (isBadDate(sale.date)) return "A sale has an invalid date.";
  }
  for (const repair of data.repairs) {
    if (!repair.id || !repair.number) return "Every repair needs an id and a repair number.";
    if (repair.status && !REPAIR_STATUSES.includes(repair.status)) {
      return `"${repair.status}" is not a valid repair status.`;
    }
    if (isBadNumber(repair.total)) return "A repair has an invalid total.";
    if (repair.date && !/^\d{4}-\d{2}-\d{2}$/.test(repair.date)) return "A repair has an invalid date.";
    if (repair.claimDate && !/^\d{4}-\d{2}-\d{2}$/.test(repair.claimDate)) return "A repair has an invalid claim date.";
    for (const note of asList(repair.notes)) {
      if (isBadDate(note.date) || !String(note.text || "").trim()) return "A repair note is invalid.";
    }
    for (const change of asList(repair.statusHistory)) {
      if (isBadDate(change.date) || !change.to) return "A repair status change is invalid.";
    }
  }
  for (const [list, field, label] of [
    [data.products, "id", "product id"],
    [serviceCatalog, "id", "service id"],
    [data.sales, "id", "sale id"],
    [data.repairs, "id", "repair id"],
    [data.repairs, "number", "repair number"],
  ]) {
    const duplicate = findDuplicate(list, field);
    if (duplicate !== null) return `The ${label} "${duplicate}" is used twice.`;
  }
  return "";
}

function groupByRepair(rows) {
  const groups = {};
  for (const row of rows) {
    if (!groups[row.repair_id]) groups[row.repair_id] = [];
    groups[row.repair_id].push(row);
  }
  return groups;
}

async function loadShopData() {
  const [products] = await pool.query("SELECT * FROM products ORDER BY id");
  const [serviceCatalog] = await pool.query("SELECT * FROM service_catalog ORDER BY id");
  const [movements] = await pool.query("SELECT * FROM stock_movements ORDER BY id");
  const [sales] = await pool.query("SELECT * FROM sales ORDER BY id");
  const [repairs] = await pool.query("SELECT * FROM repairs ORDER BY id");
  const [services] = await pool.query("SELECT * FROM repair_services ORDER BY id");
  const [parts] = await pool.query("SELECT * FROM repair_parts ORDER BY id");
  const [notes] = await pool.query("SELECT * FROM repair_notes ORDER BY id");
  const [history] = await pool.query("SELECT * FROM repair_status_history ORDER BY id");

  const servicesByRepair = groupByRepair(services);
  const partsByRepair = groupByRepair(parts);
  const notesByRepair = groupByRepair(notes);
  const historyByRepair = groupByRepair(history);

  return {
    products: products.map((p) => ({
      id: p.code,
      name: p.name,
      category: p.category,
      price: Number(p.price),
      stock: p.stock,
      minimum: p.minimum_stock,
      maximum: p.maximum_stock,
    })),
    serviceCatalog: serviceCatalog.map((s) => ({
      id: s.code,
      name: s.name,
      price: Number(s.price),
    })),
    movements: movements.map((m) => ({
      date: fromSqlDateTime(m.moved_at),
      product: m.product_name,
      ...(m.product_code ? { productId: m.product_code } : {}),
      type: m.movement_type,
      quantity: m.quantity,
      customer: m.customer || "",
      reason: m.reason || "",
    })),
    sales: sales.map((s) => ({
      id: s.code,
      date: fromSqlDateTime(s.sold_at),
      type: s.sale_type,
      description: s.description,
      ...(s.product_code ? { productId: s.product_code } : {}),
      quantity: s.quantity,
      price: Number(s.price),
      total: Number(s.total),
      customer: s.customer || "",
    })),
    repairs: repairs.map((r) => {
      const repairServices = (servicesByRepair[r.id] || []).map((s) => ({
        name: s.name,
        price: Number(s.price),
      }));
      return {
        id: r.code,
        number: r.repair_number,
        date: r.repair_date || "",
        claimDate: r.claim_date || "",
        customer: r.customer,
        contact: r.contact,
        brand: r.brand,
        model: r.model,
        complaint: r.complaint || "",
        services: repairServices,
        service: repairServices.map((s) => s.name).join(", "),
        serviceFee: Number(r.service_fee),
        discount: Number(r.discount),
        parts: (partsByRepair[r.id] || []).map((p) => ({
          ...(p.product_code ? { productId: p.product_code } : {}),
          name: p.name,
          quantity: p.quantity,
          price: Number(p.price),
          total: Number(p.total),
        })),
        total: Number(r.total),
        status: r.status,
        paymentMethod: r.payment_method,
        removedFromQueue: Boolean(r.removed_from_queue),
        notes: (notesByRepair[r.id] || []).map((n) => ({
          date: fromSqlDateTime(n.noted_at),
          text: n.note,
        })),
        statusHistory: (historyByRepair[r.id] || []).map((h) => ({
          from: h.from_status || "",
          to: h.to_status,
          date: fromSqlDateTime(h.changed_at),
        })),
      };
    }),
  };
}

async function clearShopTables(connection) {
  const tables = [
    "repair_status_history", "repair_notes", "repair_parts", "repair_services",
    "repairs", "sales", "stock_movements", "service_catalog", "products",
  ];
  for (const table of tables) {
    await connection.query(`DELETE FROM ${table}`);
  }
}

async function insertMany(connection, table, columns, rows) {
  if (rows.length === 0) return;
  await connection.query(`INSERT INTO ${table} (${columns.join(", ")}) VALUES ?`, [rows]);
}

async function saveShopData(data) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await clearShopTables(connection);

    await insertMany(connection, "products",
      ["code", "name", "category", "price", "stock", "minimum_stock", "maximum_stock"],
      data.products.map((p) => [
        p.id, p.name, p.category || "", Number(p.price) || 0, Number(p.stock) || 0,
        Number(p.minimum) || 0, Number(p.maximum) || 0,
      ]));

    await insertMany(connection, "service_catalog",
      ["code", "name", "price"],
      asList(data.serviceCatalog).map((s) => [s.id, s.name, Number(s.price) || 0]));

    await insertMany(connection, "stock_movements",
      ["moved_at", "product_code", "product_name", "movement_type", "quantity", "customer", "reason"],
      data.movements.map((m) => [
        toSqlDateTime(m.date), m.productId || null, m.product || "", m.type || "",
        Number(m.quantity), m.customer || "", m.reason || "",
      ]));

    await insertMany(connection, "sales",
      ["code", "sold_at", "sale_type", "description", "product_code", "quantity", "price", "total", "customer"],
      data.sales.map((s) => [
        s.id, toSqlDateTime(s.date), s.type || "Product", s.description || "", s.productId || null,
        Number(s.quantity) || 0, Number(s.price) || 0, Number(s.total) || 0, s.customer || "",
      ]));

    await insertMany(connection, "repairs",
      ["code", "repair_number", "repair_date", "claim_date", "customer", "contact", "brand", "model", "complaint",
       "service_fee", "discount", "total", "status", "payment_method", "removed_from_queue"],
      data.repairs.map((r) => [
        r.id, r.number, r.date || null, r.claimDate || null, r.customer || "", r.contact || "", r.brand || "", r.model || "",
        r.complaint || "", Number(r.serviceFee) || 0, Number(r.discount) || 0, Number(r.total) || 0,
        r.status || "Pending", r.paymentMethod || "Cash", r.removedFromQueue ? 1 : 0,
      ]));

    const [savedRepairs] = await connection.query("SELECT id, code FROM repairs");
    const repairIds = {};
    for (const row of savedRepairs) repairIds[row.code] = row.id;

    const serviceRows = [], partRows = [], noteRows = [], historyRows = [];
    for (const r of data.repairs) {
      const repairId = repairIds[r.id];
      for (const s of asList(r.services)) {
        serviceRows.push([repairId, s.name || "", Number(s.price) || 0]);
      }
      for (const p of asList(r.parts)) {
        partRows.push([repairId, p.productId || null, p.name || "", Number(p.quantity) || 0,
          Number(p.price) || 0, Number(p.total) || 0]);
      }
      for (const n of asList(r.notes)) {
        noteRows.push([repairId, toSqlDateTime(n.date), n.text]);
      }
      for (const h of asList(r.statusHistory)) {
        historyRows.push([repairId, h.from || null, h.to, toSqlDateTime(h.date)]);
      }
    }
    await insertMany(connection, "repair_services", ["repair_id", "name", "price"], serviceRows);
    await insertMany(connection, "repair_parts",
      ["repair_id", "product_code", "name", "quantity", "price", "total"], partRows);
    await insertMany(connection, "repair_notes", ["repair_id", "noted_at", "note"], noteRows);
    await insertMany(connection, "repair_status_history",
      ["repair_id", "from_status", "to_status", "changed_at"], historyRows);

    await connection.commit();  
  } catch (error) {
    await connection.rollback(); 
    throw error;
  } finally {
    connection.release();
  }
}

app.get("/api/data", requireLogin, route(async (req, res) => {
  res.json(await loadShopData());
}));

app.put("/api/data", requireLogin, route(async (req, res) => {
  const problem = checkData(req.body);
  if (problem) return res.status(400).json({ error: problem });

  await saveShopData(req.body);
  res.json({ ok: true });
}));

app.post("/api/reset", requireLogin, route(async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await clearShopTables(connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ ok: true });
}));

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use("/backend", (req, res) => res.status(404).send("Not found."));

app.use(express.static(FRONTEND_FOLDER));

async function startServer() {
  const setupConnection = await mysql.createConnection({ ...DB_CONFIG, multipleStatements: true });
  await setupConnection.query(fs.readFileSync(SQL_FILE, "utf8"));
  await setupConnection.end();

  pool = mysql.createPool({ ...DB_CONFIG, database: DATABASE_NAME, dateStrings: true, connectionLimit: 5 });

  const newColumns = [
    ["products", "maximum_stock", "INT NOT NULL DEFAULT 0"],
    ["repairs", "claim_date", "DATE NULL"],
  ];
  for (const [table, column, definition] of newColumns) {
    const [found] = await pool.query(`SHOW COLUMNS FROM ${table} LIKE '${column}'`);
    if (found.length === 0) {
      await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      console.log(`Updated the ${table} table: added the ${column} column.`);
    }
  }

  const [users] = await pool.query("SELECT id FROM users LIMIT 1");
  if (users.length === 0) {
    await pool.query("INSERT INTO users (username, password_hash) VALUES (?, ?)", [
      "TalaTech",
      hashPassword("talatech123"),
    ]);
    console.log("Created the default login -> username: TalaTech   password: talatech123");
  }

  app.listen(PORT, () => {
    console.log(`TalaTrack is running. Open http://localhost:${PORT} in your browser.`);
  });
}

startServer().catch((error) => {
  console.error("\nTalaTrack could not start.");
  if (error.code === "ECONNREFUSED") {
    console.error("MySQL is not running. Open the XAMPP Control Panel and click Start next to MySQL.");
  } else if (error.code === "ER_ACCESS_DENIED_ERROR") {
    console.error("MySQL refused the username or password. Check DB_CONFIG at the top of server.js.");
  } else {
    console.error(error.message);
  }
  process.exit(1);
});
