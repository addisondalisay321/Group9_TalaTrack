setupShell("stock-management", "Stock Management");

const movementDateInput = document.getElementById("stock-movement-date");
const todayLocal = new Date();
movementDateInput.value = `${todayLocal.getFullYear()}-${String(todayLocal.getMonth() + 1).padStart(2, "0")}-${String(todayLocal.getDate()).padStart(2, "0")}`;

function renderStock() {
  const d = getData();
  document.getElementById("stock-product").innerHTML =
    d.products
      .map(
        (p) =>
          `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)} — ${p.stock} in stock</option>`,
      )
      .join("") || `<option value="">No products available</option>`;
  document.getElementById("stock-stats").innerHTML = [
    ["Total Products", d.products.reduce((s, p) => s + p.stock, 0)],
    ["Low Stock", d.products.filter((p) => p.stock <= p.minimum).length],
    ["Out of Stock", d.products.filter((p) => p.stock === 0).length],
    ["Movements", d.movements.length],
  ]
    .map(
      ([a, b]) =>
        `<div class="card stat-card"><div class="stat-label">${a}</div><div class="stat-value">${b}</div></div>`,
    )
    .join("");
  renderMovementHistory();
}
function renderMovementHistory() {
  const d = getData(),
    date = document.getElementById("movement-date").value,
    month = document.getElementById("movement-month").value;
  let list = d.movements.slice();
  if (date) list = list.filter((m) => String(m.date).slice(0, 10) === date);
  else if (month)
    list = list.filter((m) => String(m.date).slice(0, 7) === month);
  list.reverse();
  document.getElementById("movement-list").innerHTML =
    list
      .map(
        (m) =>
          `<tr><td>${formatDate(m.date)}</td><td>${escapeHTML(m.product)}</td><td><span class="badge ${m.type === "IN" ? "green" : "red"}">${escapeHTML(m.type)}</span></td><td>${Number(m.quantity)}</td><td>${escapeHTML(m.customer || "—")}</td><td>${escapeHTML(m.reason || "—")}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="6" class="empty">No stock movements found for the selected period.</td></tr>`;
}
document.getElementById("movement-date").onchange = () => {
  document.getElementById("movement-month").value = "";
  renderMovementHistory();
};
document.getElementById("movement-month").onchange = () => {
  document.getElementById("movement-date").value = "";
  renderMovementHistory();
};
document.getElementById("clear-movement-filters").onclick = () => {
  document.getElementById("movement-date").value = "";
  document.getElementById("movement-month").value = "";
  renderMovementHistory();
};
document.getElementById("stock-form").onsubmit = (e) => {
  e.preventDefault();
  const d = getData(),
    product = d.products.find(
      (x) => x.id === document.getElementById("stock-product").value,
    );
  if (!product) {
    appAlert("Please add a product first.", { title: "No product" });
    return;
  }
  const type = document.getElementById("stock-type").value,
    quantity = Number(document.getElementById("stock-quantity").value);
  if (quantity < 1) {
    appAlert("Enter a valid quantity.", { title: "Invalid quantity" });
    return;
  }
  if (type === "out" && quantity > product.stock) {
    appAlert("Not enough stock available.", { title: "Insufficient stock" });
    return;
  }
  if (type === "in") product.stock += quantity;
  else product.stock -= quantity;
  const selectedDate = movementDateInput.value;
  if (!selectedDate) {
    appAlert("Please select the movement date.", { title: "Date required" });
    return;
  }
  const now = new Date(),
    time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const date = new Date(`${selectedDate}T${time}`).toISOString(),
    customer = document.getElementById("stock-customer").value.trim(),
    reason = document.getElementById("stock-reason").value.trim();
  d.movements.push({
    date,
    product: product.name,
    productId: product.id,
    type: type === "in" ? "IN" : "OUT",
    quantity,
    customer,
    reason,
  });
  if (type === "out")
    d.sales.push({
      id: uid("S"),
      date,
      type: "Product",
      description: product.name,
      productId: product.id,
      quantity,
      price: Number(product.price),
      total: quantity * Number(product.price),
      customer,
    });
  saveData(d);
  e.target.reset();
  renderStock();
  const isOut = type === "out";
  showAppModal(
    isOut ? "Stock Out saved successfully" : "Stock In saved successfully",
    `<div class="app-modal-details">
      <div><span>Product</span><strong>${escapeHTML(product.name)}</strong></div>
      <div><span>Movement Type</span><strong>${isOut ? "Out" : "Stock In"}</strong></div>
      <div><span>Quantity</span><strong>${isOut ? "-" : "+"}${quantity}</strong></div>
      <div><span>Remaining Stock</span><strong>${product.stock}</strong></div>
      <div><span>Date</span><strong>${formatDate(date)}</strong></div>
      ${isOut ? `<div><span>Sale Total</span><strong>${money(quantity * Number(product.price))}</strong></div>` : ""}
      ${isOut ? `<div><span>Customer</span><strong>${escapeHTML(customer || "—")}</strong></div>` : ""}
      <div><span>Reason / Note</span><strong>${escapeHTML(reason || "—")}</strong></div>
    </div>`,
    "OK",
  );
};
renderStock();
