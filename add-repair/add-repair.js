setupShell("add-repair", "Add Repair");

document.getElementById("repair-date").value = todayInputValue();
const contactInput = document.getElementById("customer-contact");
contactInput.addEventListener("input", () => {
  contactInput.value = contactInput.value.replace(/\D/g, "").slice(0, 11);
});

function ensureServiceCatalog(data = getData()) {
  if (!Array.isArray(data.serviceCatalog)) data.serviceCatalog = [];
  return data.serviceCatalog;
}
function updateRepairTotal() {
  let serviceTotal = 0,
    partsTotal = 0;
  document.querySelectorAll(".service-row").forEach((row) => {
    if (row.querySelector(".service-check").checked)
      serviceTotal += Number(row.querySelector(".service-price").value || 0);
  });
  document.querySelectorAll(".part-row").forEach((row) => {
    partsTotal +=
      Number(row.querySelector(".part-qty").value || 0) *
      Number(row.querySelector(".part-price").value || 0);
  });
  const discount = Number(document.getElementById("discount").value || 0);
  document.getElementById("services-total").textContent = money(serviceTotal);
  document.getElementById("parts-total").textContent = money(partsTotal);
  document.getElementById("repair-total").textContent = money(
    Math.max(0, serviceTotal + partsTotal - discount),
  );
}
function renderServiceCatalog() {
  const container = document.getElementById("services-container");
  const catalog = ensureServiceCatalog();
  if (!catalog.length) {
    container.innerHTML =
      '<p class="empty" style="padding:18px 0">No saved services yet. Click “+ Add Service” to create your service list.</p>';
    updateRepairTotal();
    return;
  }
  container.innerHTML = catalog
    .map(
      (service) => `
    <div class="form-grid service-row" data-service-id="${escapeHTML(service.id)}" style="grid-template-columns:28px minmax(0,1fr) 130px 78px;align-items:end;padding:10px 0;border-bottom:1px solid #eee">
      <div class="field"><label>&nbsp;</label><input class="service-check" type="checkbox" aria-label="Select ${escapeHTML(service.name)}" style="width:20px;height:20px;accent-color:var(--red);margin:10px 4px"></div>
      <div class="field"><label>Service name</label><input class="service-name" value="${escapeHTML(service.name)}" readonly></div>
      <div class="field"><label>Price (₱)</label><input class="service-price" type="number" min="0" step=".01" value="${Number(service.price) || 0}"></div>
      <div class="field"><label>&nbsp;</label><button type="button" class="btn btn-danger btn-small remove-service">Remove</button></div>
    </div>`,
    )
    .join("");
  container.querySelectorAll(".service-row").forEach((row) => {
    row.querySelector(".service-check").onchange = updateRepairTotal;
    row.querySelector(".service-price").oninput = updateRepairTotal;
    row.querySelector(".remove-service").onclick = () => {
      const id = row.dataset.serviceId;
      appConfirm(
        "Remove this service from your saved service list?",
        () => {
          const data = getData();
          data.serviceCatalog = ensureServiceCatalog(data).filter(
            (item) => item.id !== id,
          );
          saveData(data);
          renderServiceCatalog();
        },
        { title: "Remove service", confirmText: "Remove", danger: true },
      );
    };
  });
  updateRepairTotal();
}
document.getElementById("toggle-new-service").onclick = () => {
  const form = document.getElementById("new-service-form");
  form.style.display = form.style.display === "none" ? "block" : "none";
};
document.getElementById("cancel-new-service").onclick = () => {
  document.getElementById("new-service-form").style.display = "none";
  document.getElementById("new-service-name").value = "";
  document.getElementById("new-service-price").value = "";
};
document.getElementById("save-service-catalog").onclick = () => {
  const name = document.getElementById("new-service-name").value.trim();
  const price = Number(document.getElementById("new-service-price").value);
  if (!name) {
    appAlert("Enter a service name.", { title: "Service name required" });
    return;
  }
  if (
    document.getElementById("new-service-price").value === "" ||
    price < 0 ||
    !Number.isFinite(price)
  ) {
    appAlert("Enter a valid service price.", { title: "Invalid price" });
    return;
  }
  const data = getData();
  ensureServiceCatalog(data);
  if (
    data.serviceCatalog.some(
      (item) => item.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    appAlert("That service is already saved in your service list.", { title: "Duplicate service" });
    return;
  }
  data.serviceCatalog.push({ id: uid("SV"), name, price });
  saveData(data);
  renderServiceCatalog();
  document.getElementById("new-service-name").value = "";
  document.getElementById("new-service-price").value = "";
  document.getElementById("new-service-form").style.display = "none";
};
document.getElementById("discount").oninput = updateRepairTotal;
renderServiceCatalog();

function addPartRow() {
  const row = document.createElement("div");
  row.className = "form-grid part-row";
  row.style.cssText =
    "grid-template-columns:minmax(0,1.5fr) 110px 130px 78px;align-items:end;padding:12px 0;border-bottom:1px solid #eee";
  const products = getData().products;
  row.innerHTML = `<div class="field"><label>Product / Part</label><select class="part-product" required><option value="">Select a product</option></select></div><div class="field"><label>Quantity</label><input class="part-qty" type="number" min="1" value="1" required></div><div class="field"><label>Unit price</label><div class="part-price-display" style="padding:10px 4px;font-weight:700">₱0.00</div><input class="part-price" type="hidden" value="0"></div><div class="field"><label>&nbsp;</label><button type="button" class="btn btn-danger btn-small remove-part">Remove</button></div>`;
  document.getElementById("parts-container").appendChild(row);
  const select = row.querySelector(".part-product");
  products.forEach((product) => {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = `${product.name} — ${product.stock} in stock`;
    select.appendChild(option);
  });
  function updatePartPrice() {
    const product = getData().products.find((item) => item.id === select.value);
    row.querySelector(".part-price").value = product
      ? Number(product.price)
      : 0;
    row.querySelector(".part-price-display").textContent = product
      ? money(product.price)
      : money(0);
    updateRepairTotal();
  }
  select.onchange = updatePartPrice;
  row.querySelector(".part-qty").oninput = updateRepairTotal;
  row.querySelector(".remove-part").onclick = () => {
    row.remove();
    updateRepairTotal();
  };
  updatePartPrice();
}
document.getElementById("add-part").onclick = addPartRow;
addPartRow();

document.getElementById("repair-form").onsubmit = (event) => {
  event.preventDefault();
  const data = getData();
  const contactNumber = contactInput.value.trim();
  if (contactNumber && !/^09\d{9}$/.test(contactNumber)) {
    appAlert("Enter a valid 11-digit Philippine contact number starting with 09.", {
      title: "Invalid contact number",
      onClose: () => contactInput.focus(),
    });
    return;
  }
  const claimDate = document.getElementById("claim-date").value;
  if (claimDate && claimDate < document.getElementById("repair-date").value) {
    appAlert("The claim date cannot be earlier than the received date.", {
      title: "Invalid claim date",
      onClose: () => document.getElementById("claim-date").focus(),
    });
    return;
  }
  const selectedServices = [...document.querySelectorAll(".service-row")]
    .filter((row) => row.querySelector(".service-check").checked)
    .map((row) => ({
      name: row.querySelector(".service-name").value.trim(),
      price: Number(row.querySelector(".service-price").value || 0),
    }))
    .filter((service) => service.name);
  const parts = [],
    requiredByProduct = {};
  for (const row of document.querySelectorAll(".part-row")) {
    const productId = row.querySelector(".part-product").value;
    if (!productId) continue;
    const product = data.products.find((item) => item.id === productId),
      quantity = Number(row.querySelector(".part-qty").value);
    if (!product || quantity < 1) continue;
    requiredByProduct[productId] =
      (requiredByProduct[productId] || 0) + quantity;
    parts.push({
      productId: product.id,
      name: product.name,
      quantity,
      price: Number(product.price),
      total: quantity * Number(product.price),
    });
  }
  for (const [productId, quantity] of Object.entries(requiredByProduct)) {
    const product = data.products.find((item) => item.id === productId);
    if (product.stock < quantity) {
      appAlert(
        `Not enough stock for ${product.name}. Available: ${product.stock}; requested: ${quantity}.`,
        { title: "Insufficient stock" },
      );
      return;
    }
  }
  const partsTotal = parts.reduce((sum, part) => sum + part.total, 0),
    servicesTotal = selectedServices.reduce(
      (sum, service) => sum + service.price,
      0,
    ),
    discount = Number(document.getElementById("discount").value || 0);
  if (!selectedServices.length && !parts.length) {
    appAlert("Please add at least one saved service or one part.", { title: "Nothing to save" });
    return;
  }
  parts.forEach((part) => {
    const product = data.products.find((item) => item.id === part.productId);
    product.stock -= part.quantity;
    data.movements.push({
      date: new Date().toISOString(),
      product: product.name,
      type: "Stock Out",
      quantity: part.quantity,
      reason: "Used for repair",
    });
  });
  const repair = {
    id: uid("RP"),
    number: nextRepairNumber(data),
    date: document.getElementById("repair-date").value,
    claimDate,
    customer: document.getElementById("customer-name").value.trim(),
    contact: document.getElementById("customer-contact").value.trim(),
    brand: document.getElementById("bike-brand").value.trim(),
    model: document.getElementById("bike-model").value.trim(),
    complaint: document.getElementById("repair-complaint").value.trim(),
    services: selectedServices,
    service: selectedServices.map((item) => item.name).join(", "),
    serviceFee: servicesTotal,
    discount,
    parts,
    total: Math.max(0, servicesTotal + partsTotal - discount),
    status: "Pending",
    paymentMethod: "Cash",
    notes: [],
  };
  data.repairs.push(repair);
  saveData(data);
  const repairParts = repair.parts.map((part) =>
    `<div style="display:flex;justify-content:space-between;gap:12px;padding:5px 0"><span>${escapeHTML(part.name)} × ${part.quantity}</span><strong>${money(part.total)}</strong></div>`
  ).join("");
  const repairServices = repair.services.map((service) =>
    `<div style="display:flex;justify-content:space-between;gap:12px;padding:5px 0"><span>${escapeHTML(service.name)}</span><strong>${money(service.price)}</strong></div>`
  ).join("");
  showAppModal(
    "Repair saved and added to Pending",
    `<div class="app-modal-details">
      <div><span>Repair Number</span><strong>${escapeHTML(repair.number)}</strong></div>
      <div><span>Status</span><strong>Pending</strong></div>
      <div><span>Customer</span><strong>${escapeHTML(repair.customer)}</strong></div>
      <div><span>Contact Number</span><strong>${escapeHTML(repair.contact || "—")}</strong></div>
      <div><span>Motorcycle</span><strong>${escapeHTML(`${repair.brand} ${repair.model}`.trim() || "—")}</strong></div>
      <div><span>Received Date</span><strong>${formatDate(repair.date)}</strong></div>
      <div><span>Claim Date</span><strong>${repair.claimDate ? formatDate(repair.claimDate) : "Not set"}</strong></div>
    </div>
    <div style="margin-top:16px"><strong>Complaint</strong><p style="margin:4px 0 12px">${escapeHTML(repair.complaint || "—")}</p></div>
    <div style="border-top:1px solid #eee;padding-top:12px"><strong>Services</strong>${repairServices || '<p class="muted">None</p>'}</div>
    <div style="border-top:1px solid #eee;padding-top:12px;margin-top:10px"><strong>Parts</strong>${repairParts || '<p class="muted">None</p>'}</div>
    ${repair.discount ? `<div style="display:flex;justify-content:space-between;padding-top:10px"><span>Discount</span><strong>-${money(repair.discount)}</strong></div>` : ""}
    <div style="display:flex;justify-content:space-between;border-top:1px solid #ddd;margin-top:12px;padding-top:12px;font-size:15px"><strong>Total</strong><strong>${money(repair.total)}</strong></div>`,
    "Go to Repair Queues",
    () => { window.location.href = "../repair-queues/repair-queues.html"; }
  );
};
