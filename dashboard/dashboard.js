setupShell("dashboard", "Dashboard");

const dashboardData = getData();
const lowStockProducts = dashboardData.products.filter(
  (product) => product.stock <= product.minimum,
);
const pendingRepairs = dashboardData.repairs.filter(
  (repair) => repair.status === "Pending",
).length;
const ongoingRepairs = dashboardData.repairs.filter(
  (repair) => repair.status === "In Progress",
).length;
const completedRepairs = dashboardData.repairs.filter(
  (repair) => repair.status === "Completed",
).length;
const inventoryValue = dashboardData.products.reduce(
  (total, product) => total + Number(product.price) * Number(product.stock),
  0,
);

const dateKey = (value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const today = dateKey(new Date());
const currentMonth = today.slice(0, 7);
const lastMonthDate = new Date();
lastMonthDate.setDate(1);
lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
const lastMonth = dateKey(lastMonthDate).slice(0, 7);
const lastMonthLabel = lastMonthDate.toLocaleString("en-US", { month: "long", year: "numeric" });
document.getElementById("product-sales-date").value = today;
document.getElementById("repair-sales-date").value = today;
document.getElementById("product-sales-month").value = currentMonth;
document.getElementById("repair-sales-month").value = currentMonth;
const totalAmount = (records) =>
  records.reduce((total, record) => total + Number(record.total || 0), 0);
const releasedRepairs = (records) =>
  records.filter((repair) => repair.status === "Released");
const productSales = (records) =>
  (records.sales || []).filter(
    (sale) => sale.type === "Product" && !sale.repairNumber,
  );

// Main dashboard layout: shop overview first, then the complete sales and repair report.

// Shop overview cards and alerts.
document.getElementById("overview-stats").innerHTML = [
  ["Products", dashboardData.products.length, "Registered products"],
  ["Inventory Value", money(inventoryValue), "Estimated stock value"],
  ["Pending Repairs", pendingRepairs, "Waiting for service"],
  ["Ongoing Repairs", ongoingRepairs, "Currently being serviced"],
  ["Completed Repairs", completedRepairs, "Ready for customer pickup"],
]
  .map(
    ([label, value, note]) =>
      `<div class="card stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`,
  )
  .join("") + lastMonthSalesCard() + topProductsCard();

document.getElementById("recent-repairs").innerHTML =
  dashboardData.repairs
    .slice()
    .reverse()
    .slice(0, 5)
    .map(
      (repair) => `
  <tr><td>${escapeHTML(repair.number || "—")}</td><td>${escapeHTML(repair.customer || "—")}</td><td>${escapeHTML(`${repair.brand || ""} ${repair.model || ""}`.trim() || "—")}</td>
  <td><span class="badge ${repair.status === "Completed" || repair.status === "Released" ? "green" : repair.status === "In Progress" ? "amber" : "red"}">${escapeHTML(repair.status || "Pending")}</span></td><td>${escapeHTML(repair.paymentMethod || "Cash")}</td></tr>
`,
    )
    .join("") ||
  `<tr><td colspan="5" class="empty">No repairs recorded yet.</td></tr>`;

// "Last Month Sales" card: product sales plus released repairs of the previous month.
function lastMonthSalesCard() {
  const data = getData();
  const sales = productSales(data).filter((sale) => dateKey(sale.date).slice(0, 7) === lastMonth);
  const repairs = releasedRepairs(data.repairs || []).filter(
    (repair) => dateKey(repair.date).slice(0, 7) === lastMonth,
  );
  const productTotal = totalAmount(sales);
  const repairTotal = totalAmount(repairs);
  return `<div class="card stat-card"><div class="stat-label">Last Month Sales</div><div class="stat-value">${money(productTotal + repairTotal)}</div><div class="stat-note">${lastMonthLabel}</div>
    <div class="stat-split">
      <div><span>Products sold (${sales.length})</span><strong>${money(productTotal)}</strong></div>
      <div><span>Repairs (${repairs.length})</span><strong>${money(repairTotal)}</strong></div>
    </div></div>`;
}

// "Top 5 Products" card: the products with the most units sold this month.
function topProductsCard() {
  const totals = {};
  productSales(getData())
    .filter((sale) => dateKey(sale.date).slice(0, 7) === currentMonth)
    .forEach((sale) => {
      const key = sale.productId || sale.description;
      if (!totals[key]) totals[key] = { name: sale.description, quantity: 0, amount: 0 };
      totals[key].name = sale.description || totals[key].name;
      totals[key].quantity += Number(sale.quantity || 0);
      totals[key].amount += Number(sale.total || 0);
    });
  const top = Object.values(totals)
    .sort((a, b) => b.quantity - a.quantity || b.amount - a.amount || a.name.localeCompare(b.name))
    .slice(0, 5);
  const rows = top
    .map(
      (item, index) =>
        `<li><span class="rank">${index + 1}</span><span class="name">${escapeHTML(item.name || "—")}</span><span class="sold">${item.quantity} sold</span></li>`,
    )
    .join("");
  return `<div class="card stat-card stat-wide"><div class="stat-label">Top 5 Products Sold This Month</div>${
    rows ? `<ol class="top-products">${rows}</ol>` : `<div class="stat-note" style="margin-top:14px">No product sales this month yet.</div>`
  }</div>`;
}

document.getElementById("low-stock-list").innerHTML =
  lowStockProducts
    .map(
      (product) => `
  <div class="row-between dashboard-low-stock-row"><span>${escapeHTML(product.name)}</span><span class="badge red">${Number(product.stock)} left</span></div>
`,
    )
    .join("") ||
  `<p class="muted">All products are above their minimum stock.</p>`;

document.getElementById("overstock-list").innerHTML =
  dashboardData.products
    .filter(isOverstock)
    .map(
      (product) => `
  <div class="row-between dashboard-low-stock-row"><span>${escapeHTML(product.name)}</span><span class="badge blue">${Number(product.stock)} in stock (limit ${Number(product.maximum)})</span></div>
`,
    )
    .join("") ||
  `<p class="muted">No products are over their stock limit.</p>`;

function renderSalesSummary() {
  const sales = productSales(getData());
  const repairs = releasedRepairs(getData().repairs || []);
  const todaySales = sales.filter((sale) => dateKey(sale.date) === today);
  const monthSales = sales.filter(
    (sale) => dateKey(sale.date).slice(0, 7) === currentMonth,
  );
  const todayRepairs = repairs.filter(
    (repair) => dateKey(repair.date) === today,
  );
  const monthRepairs = repairs.filter(
    (repair) => dateKey(repair.date).slice(0, 7) === currentMonth,
  );

  document.getElementById("sales-summary-stats").innerHTML = [
    [
      "Products Sold Today",
      money(totalAmount(todaySales)),
      `${todaySales.length} sale(s)`,
    ],
    [
      "Product Sales This Month",
      money(totalAmount(monthSales)),
      `${monthSales.length} sale(s)`,
    ],
    [
      "Repairs Made Today",
      money(totalAmount(todayRepairs)),
      `${todayRepairs.length} repair(s)`,
    ],
    [
      "Repairs This Month",
      money(totalAmount(monthRepairs)),
      `${monthRepairs.length} repair(s)`,
    ],
  ]
    .map(
      ([label, value, note]) =>
        `<div class="card stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`,
    )
    .join("");
}

let productReportMode = "date";
let repairReportMode = "date";

function renderProductSales() {
  const data = getData();
  const selectedDate = document.getElementById("product-sales-date").value;
  const selectedMonth = document.getElementById("product-sales-month").value;
  const filterValue = productReportMode === "month" ? selectedMonth : selectedDate;
  const selectedSales = productSales(data)
    .filter((sale) => productReportMode === "month"
      ? dateKey(sale.date).slice(0, 7) === filterValue
      : dateKey(sale.date) === filterValue)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  document.getElementById("product-sales-day-list").innerHTML = selectedSales.map((sale) => `
    <tr><td>${formatDate(sale.date)}</td><td>${escapeHTML(sale.description || "—")}</td><td>${Number(sale.quantity || 1)}</td><td>${money(sale.price)}</td><td>${money(sale.total)}</td><td>${escapeHTML(sale.customer || "—")}</td></tr>
  `).join("") || `<tr><td colspan="6" class="empty">${productReportMode === "month" ? "No products sold in this month." : "No products sold on this date."}</td></tr>`;
  document.getElementById("product-sales-day-total").textContent = money(totalAmount(selectedSales));
  document.getElementById("product-sales-total-label").textContent = productReportMode === "month" ? "Month Product Sales Total" : "Product Sales Total";
}

function renderRepairSales() {
  const repairs = getData().repairs || [];
  const selectedDate = document.getElementById("repair-sales-date").value;
  const selectedMonth = document.getElementById("repair-sales-month").value;
  const filterValue = repairReportMode === "month" ? selectedMonth : selectedDate;
  const selectedRepairs = releasedRepairs(repairs)
    .filter((repair) => repairReportMode === "month"
      ? dateKey(repair.date).slice(0, 7) === filterValue
      : dateKey(repair.date) === filterValue)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  document.getElementById("released-repairs-day-list").innerHTML = selectedRepairs.map((repair) => `
    <tr><td>${formatDate(repair.date)}</td><td>${escapeHTML(repair.number || "—")}</td><td>${escapeHTML(repair.customer || "—")}</td>
    <td>${escapeHTML(`${repair.brand || ""} ${repair.model || ""}`.trim() || "—")}</td><td>${escapeHTML((repair.services || []).map((service) => service.name).join(", ") || repair.service || "—")}</td>
    <td><span class="badge green">Released</span></td><td>${escapeHTML(repair.paymentMethod || "Cash")}</td><td>${money(repair.total)}</td></tr>
  `).join("") || `<tr><td colspan="8" class="empty">${repairReportMode === "month" ? "No released repairs in this month." : "No released repairs on this date."}</td></tr>`;
  document.getElementById("released-repairs-day-total").textContent = money(totalAmount(selectedRepairs));
  document.getElementById("repairs-sales-total-label").textContent = repairReportMode === "month" ? "Month Repairs Total" : "Repairs Total";
}

document.getElementById("product-sales-date").addEventListener("change", () => {
  productReportMode = "date";
  renderProductSales();
});
document.getElementById("product-sales-month").addEventListener("change", () => {
  productReportMode = "month";
  renderProductSales();
});
document.getElementById("repair-sales-date").addEventListener("change", () => {
  repairReportMode = "date";
  renderRepairSales();
});
document.getElementById("repair-sales-month").addEventListener("change", () => {
  repairReportMode = "month";
  renderRepairSales();
});
renderSalesSummary();
renderProductSales();
renderRepairSales();
