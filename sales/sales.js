setupShell("sales", "Sales");

const localDate = (date) => {
  const y = date.getFullYear(),
    m = String(date.getMonth() + 1).padStart(2, "0"),
    d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
document.getElementById("sales-day").value = localDate(new Date());
function getProductSales(data) {
  return (data.sales || []).filter(
    (s) => s.type === "Product" && !s.repairNumber,
  );
}
function renderSales() {
  const d = getData(),
    today = localDate(new Date()),
    month = today.slice(0, 7);
  const productSales = getProductSales(d),
    repairs = d.repairs || [];
  const todayProducts = productSales.filter(
    (s) => localDate(new Date(s.date)) === today,
  );
  const monthProducts = productSales.filter(
    (s) => localDate(new Date(s.date)).slice(0, 7) === month,
  );
  const todayRepairs = repairs.filter(
    (r) => (r.date || "").slice(0, 10) === today,
  );
  const monthRepairs = repairs.filter(
    (r) => (r.date || "").slice(0, 7) === month,
  );
  const sum = (items, key) =>
    items.reduce((total, item) => total + Number(item[key] || 0), 0);
  document.getElementById("sales-stats").innerHTML = [
    [
      "Today's Product Sales",
      money(sum(todayProducts, "total")),
      `${todayProducts.length} product sale(s)`,
    ],
    [
      "This Month's Product Sales",
      money(sum(monthProducts, "total")),
      `${monthProducts.length} product sale(s)`,
    ],
    [
      "Repairs Today",
      todayRepairs.length,
      `${money(sum(todayRepairs, "total"))} repair value`,
    ],
    [
      "Repairs This Month",
      monthRepairs.length,
      `${money(sum(monthRepairs, "total"))} repair value`,
    ],
  ]
    .map(
      ([label, value, note]) =>
        `<div class="card stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`,
    )
    .join("");
  renderSelectedDay();
  renderProductHistory();
  renderRepairHistory();
}
function renderSelectedDay() {
  const d = getData(),
    selected = document.getElementById("sales-day").value;
  const products = getProductSales(d)
    .filter((s) => localDate(new Date(s.date)) === selected)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const repairs = (d.repairs || [])
    .filter((r) => (r.date || "").slice(0, 10) === selected)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  document.getElementById("product-sales-list").innerHTML =
    products
      .map(
        (s) =>
          `<tr><td>${formatDateTime(s.date)}</td><td>${escapeHTML(s.description)}</td><td>${escapeHTML(s.customer || "—")}</td><td>${Number(s.quantity || 1)}</td><td>${money(s.price)}</td><td>${money(s.total)}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="6" class="empty">No product sales recorded for this date.</td></tr>`;
  document.getElementById("product-sales-total").textContent = money(
    products.reduce((sum, s) => sum + Number(s.total || 0), 0),
  );
  document.getElementById("repairs-made-list").innerHTML =
    repairs
      .map(
        (r) =>
          `<tr><td>${formatDate(r.date)}</td><td><strong>${escapeHTML(r.number || "—")}</strong></td><td>${escapeHTML(r.customer || "—")}</td><td>${escapeHTML((r.brand || "") + " " + (r.model || ""))}</td><td>${escapeHTML((r.services || []).map((x) => x.name).join(", ") || r.service || "—")}</td><td><span class="badge ${r.status === "Completed" || r.status === "Released" ? "green" : r.status === "In Progress" ? "amber" : "red"}">${escapeHTML(r.status || "Pending")}</span></td><td>${escapeHTML(r.paymentMethod || "Cash")}</td><td>${money(r.total)}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="8" class="empty">No repairs recorded for this date.</td></tr>`;
  document.getElementById("repair-day-total").textContent = money(
    repairs.reduce((sum, r) => sum + Number(r.total || 0), 0),
  );
  document.getElementById("repair-record-count").textContent =
    `${repairs.length} repair(s) on selected day`;
}
function renderProductHistory() {
  const q = document.getElementById("history-search").value.toLowerCase();
  const list = getProductSales(getData())
    .slice()
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter((s) =>
      (s.description + " " + (s.customer || "")).toLowerCase().includes(q),
    );
  document.getElementById("history-count").textContent =
    `${list.length} record(s)`;
  document.getElementById("sales-history-list").innerHTML =
    list
      .map(
        (s) =>
          `<tr><td>${formatDateTime(s.date)}</td><td>${escapeHTML(s.description)}</td><td>${escapeHTML(s.customer || "—")}</td><td>${Number(s.quantity || 1)}</td><td>${money(s.price)}</td><td>${money(s.total)}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="6" class="empty">No product sales history yet.</td></tr>`;
}
function renderRepairHistory() {
  const q = document
    .getElementById("repair-history-search")
    .value.toLowerCase();
  const list = (getData().repairs || [])
    .slice()
    .reverse()
    .filter((r) =>
      (r.number + " " + r.customer + " " + r.brand + " " + r.model)
        .toLowerCase()
        .includes(q),
    );
  document.getElementById("repair-history-count").textContent =
    `${list.length} repair(s)`;
  document.getElementById("repair-history-list").innerHTML =
    list
      .map(
        (r) =>
          `<tr><td>${formatDate(r.date)}</td><td>${escapeHTML(r.number || "—")}</td><td>${escapeHTML(r.customer || "—")}</td><td>${escapeHTML((r.brand || "") + " " + (r.model || ""))}</td><td>${escapeHTML(r.status || "Pending")}</td><td>${escapeHTML(r.paymentMethod || "Cash")}</td><td>${money(r.total)}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="7" class="empty">No repair history yet.</td></tr>`;
}
document.getElementById("sales-day").onchange = renderSelectedDay;
document.getElementById("history-search").oninput = renderProductHistory;
document.getElementById("repair-history-search").oninput = renderRepairHistory;
renderSales();
