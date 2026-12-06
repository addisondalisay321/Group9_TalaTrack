setupShell("repair-queues", "Repair Queues");

function renderQueue() {
  const d = getData(),
    q = document.getElementById("queue-search").value.toLowerCase(),
    filter = document.getElementById("queue-filter").value;
  const list = (d.repairs || []).filter(
    (r) =>
      !r.removedFromQueue &&
      (filter === "All" || (r.status || "Pending") === filter) &&
      `${r.number || ""} ${r.customer || ""} ${r.brand || ""} ${r.model || ""}`
        .toLowerCase()
        .includes(q),
  );
  document.getElementById("queue-list").innerHTML =
    list
      .slice()
      .reverse()
      .map(
        (r) => `
    <tr><td><strong>${escapeHTML(r.number || "—")}</strong></td>
    <td>${escapeHTML(r.customer || "—")}<br><span class="muted">${escapeHTML(r.contact || "")}</span></td>
    <td>${escapeHTML((r.brand || "") + " " + (r.model || ""))}</td><td>${formatDate(r.date)}</td><td>${money(r.total)}</td>
    <td><span class="badge ${r.status === "Completed" || r.status === "Released" ? "green" : r.status === "In Progress" ? "amber" : "red"}">${escapeHTML(r.status || "Pending")}</span></td>
    <td><select class="status-select search-input" data-id="${escapeHTML(r.id)}" style="min-width:130px">
      <option ${r.status === "Pending" ? "selected" : ""}>Pending</option><option ${r.status === "In Progress" ? "selected" : ""}>In Progress</option><option ${r.status === "Completed" ? "selected" : ""}>Completed</option><option ${r.status === "Released" ? "selected" : ""}>Released</option>
    </select></td>
    <td><select class="payment-select search-input" data-id="${escapeHTML(r.id)}" aria-label="Payment method" style="min-width:145px">
      <option value="Cash" ${(r.paymentMethod || "Cash") === "Cash" ? "selected" : ""}>Cash</option>
      <option value="Online Payment" ${r.paymentMethod === "Online Payment" ? "selected" : ""}>Online Payment</option>
    </select></td>
    <td><div class="actions"><button class="btn btn-light btn-small" onclick="viewRepair('${r.id}')">Details</button><button class="btn btn-primary btn-small" onclick="sendMessage('${r.id}')" ${r.status === "Completed" ? "" : `disabled title="Set the status to Completed to send a message"`}>Send Message</button>${r.status === "Released" ? `<button class="btn btn-danger btn-small" onclick="removeFromQueue('${r.id}')">Remove</button>` : ""}</div></td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="9" class="empty">No repair jobs found. Select “All statuses” to view every repair.</td></tr>`;
  document.querySelectorAll(".payment-select").forEach(
    (select) =>
      (select.onchange = () => {
        const data = getData(),
          repair = data.repairs.find((item) => item.id === select.dataset.id);
        if (!repair) return;
        repair.paymentMethod = select.value;
        saveData(data);
        showToast(`Payment method saved: ${select.value}`);
      }),
  );
  document.querySelectorAll(".status-select").forEach(
    (select) =>
      (select.onchange = () => {
        const data = getData(),
          repair = data.repairs.find((item) => item.id === select.dataset.id);
        if (!repair) return;
        const previous = repair.status || "Pending";
        repair.status = select.value;
        repair.statusHistory = repair.statusHistory || [];
        repair.statusHistory.push({
          from: previous,
          to: select.value,
          date: new Date().toISOString(),
        });
        saveData(data);
        document.getElementById("queue-filter").value = "All";
        renderQueue();
      }),
  );
}

const detailsModal = document.getElementById("details-modal");
let openRepairId = null; 

function detailRow(label, value) {
  return `<div class="detail-item"><span>${label}</span><strong>${escapeHTML(value || "—")}</strong></div>`;
}

function showRepairDetails() {
  const repair = getData().repairs.find((item) => item.id === openRepairId);
  if (!repair) return;
  const services = (repair.services || [])
    .map(
      (item) =>
        `<div class="detail-row"><span>${escapeHTML(item.name)}</span><strong>${money(item.price)}</strong></div>`,
    )
    .join("");
  const parts = (repair.parts || [])
    .map(
      (item) =>
        `<div class="detail-row"><span>${escapeHTML(item.name)} × ${Number(item.quantity)}</span><strong>${money(item.total || item.price * item.quantity)}</strong></div>`,
    )
    .join("");
  const history = (repair.statusHistory || [])
    .map(
      (item) =>
        `<li>${escapeHTML(item.from || "—")} → ${escapeHTML(item.to)} <span class="muted">(${formatDateTime(item.date)})</span></li>`,
    )
    .join("");
  const notes = (repair.notes || [])
    .map(
      (item) =>
        `<li>${escapeHTML(item.text)} <span class="muted">(${formatDateTime(item.date)})</span></li>`,
    )
    .join("");
  document.getElementById("modal-title").textContent =
    `Repair ${repair.number || ""}`;
  document.getElementById("modal-body").innerHTML = `
    <div class="detail-grid">
      ${detailRow("Customer", repair.customer)}
      ${detailRow("Contact number", repair.contact)}
      ${detailRow("Motorcycle", `${repair.brand || ""} ${repair.model || ""}`.trim())}
      ${detailRow("Received date", formatDate(repair.date))}
      ${detailRow("Claim date", repair.claimDate ? formatDate(repair.claimDate) : "Not set")}
      ${detailRow("Status", repair.status || "Pending")}
      ${detailRow("Payment method", repair.paymentMethod || "Cash")}
    </div>
    <div class="detail-section"><h4>Complaint</h4><p style="margin:0;font-size:12px">${escapeHTML(repair.complaint || "—")}</p></div>
    <div class="detail-section"><h4>Services</h4>${services || '<p class="muted" style="margin:0;font-size:12px">None</p>'}</div>
    <div class="detail-section"><h4>Parts</h4>${parts || '<p class="muted" style="margin:0;font-size:12px">None</p>'}
      ${Number(repair.discount) ? `<div class="detail-row"><span>Discount</span><strong>-${money(repair.discount)}</strong></div>` : ""}
      <div class="total-line"><span>Total</span><span>${money(repair.total)}</span></div>
    </div>
    <div class="detail-section"><h4>Status history</h4>${history ? `<ul class="detail-list">${history}</ul>` : '<p class="muted" style="margin:0;font-size:12px">No status changes recorded.</p>'}</div>
    <div class="detail-section"><h4>Notes</h4>${notes ? `<ul class="detail-list">${notes}</ul>` : '<p class="muted" style="margin:0;font-size:12px">No notes yet.</p>'}</div>`;
}

window.viewRepair = (id) => {
  if (!getData().repairs.some((item) => item.id === id)) return;
  openRepairId = id;
  document.getElementById("modal-note").value = "";
  showRepairDetails();
  detailsModal.classList.add("open");
};
function closeRepairDetails() {
  detailsModal.classList.remove("open");
  openRepairId = null;
}
document.getElementById("modal-close").onclick = closeRepairDetails;
document.getElementById("modal-close-bottom").onclick = closeRepairDetails;

detailsModal.onclick = (event) => {
  if (event.target === detailsModal) closeRepairDetails();
};
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeRepairDetails();
});
document.getElementById("modal-save-note").onclick = () => {
  const text = document.getElementById("modal-note").value.trim();
  if (!text) {
    appAlert("Type a note first.", { title: "Note is empty" });
    return;
  }
  const data = getData(),
    item = data.repairs.find((x) => x.id === openRepairId);
  if (!item) return;
  item.notes = item.notes || [];
  item.notes.push({ date: new Date().toISOString(), text });
  saveData(data);
  document.getElementById("modal-note").value = "";
  showRepairDetails();
};
document.getElementById("queue-search").oninput = renderQueue;
document.getElementById("queue-filter").onchange = renderQueue;
renderQueue();

window.sendMessage = (id) => {
  const repair = getData().repairs.find((item) => item.id === id);
  if (!repair) return;
  if (repair.status !== "Completed") {
    appAlert(
      "You can only send a message when the repair status is Completed.",
      {
        title: "Cannot send message",
      },
    );
    return;
  }
  const customer = repair.customer || "Customer";
  const motorcycle =
    `${repair.brand || ""} ${repair.model || ""}`.trim() || "motorcycle";
  const message = `Good Day ${customer}, your ${motorcycle} is ready to claim at TalaTech 
    Motorcycle Parts and Accessories (Dominador East, Alitagtag, Batangas). Total price: ${money(repair.total)}.`;
  appConfirm(
    `Do you want to send a message to ${customer}?`,
    () => {
      showAppModal(
        "Message sent successfully",
        `<p style="margin:0 0 14px">Your message has been sent to <strong>${escapeHTML(customer)}</strong>${repair.contact ? ` (${escapeHTML(repair.contact)})` : ""}.</p>
        <div class="app-modal-details" style="grid-template-columns:1fr">
          <div><span>Message sent</span><strong>${escapeHTML(message)}</strong></div>
        </div>`,
        "OK",
      );
    },
    { title: "Send message", confirmText: "Send", cancelText: "Cancel" },
  );
};

window.removeFromQueue = (id) => {
  const repair = getData().repairs.find((item) => item.id === id);
  if (!repair || repair.status !== "Released") return;
  appConfirm(
    `Do you want to remove ${repair.number || "this repair"} (${repair.customer || "customer"}) from the queue? The repair record will still be saved in Sales and Repair History.`,
    () => {
      const data = getData();
      const item = data.repairs.find((x) => x.id === id);
      if (!item) return;
      item.removedFromQueue = true;
      saveData(data);
      renderQueue();
      showToast("Removed from the queue. The repair record is still saved.");
    },
    { title: "Remove from queue", confirmText: "Remove", danger: true },
  );
};
