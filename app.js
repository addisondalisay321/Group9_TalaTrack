const TOKEN_KEY = "talatech_token"; 

function money(value) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(Number(value || 0));
}
function uid(prefix = "TT") {
  return `${prefix}-${Date.now().toString().slice(-7)}-${Math.floor(Math.random() * 90 + 10)}`;
}
function getData() {
  const result = apiRequest("GET", "/api/data");
  if (!result.ok) stopWithServerError(result, "Could not load the data from the server.");
  const data = result.data;
  (data.repairs || []).forEach((repair) => {
    if (repair.status === "Ready for Release") repair.status = "Completed";
  });
  if (normalizeRepairNumbers(data)) saveData(data);
  return data;
}

function repairNumberText(n) {
  return `TTR-${String(n).padStart(6, "0")}`;
}
function nextRepairNumber(data) {
  const highest = (data.repairs || []).reduce((max, repair) => {
    const match = /^TTR-(\d+)$/.exec(repair.number || "");
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  const next = Math.max(highest, Number(data.repairCounter) || 0) + 1;
  data.repairCounter = next;
  return repairNumberText(next);
}

function normalizeRepairNumbers(data) {
  const repairs = data.repairs || [];
  if (repairs.every((repair) => /^TTR-\d{6}$/.test(repair.number || ""))) return false;
  repairs.forEach((repair, index) => {
    repair.number = repairNumberText(index + 1);
  });
  data.repairCounter = repairs.length;
  return true;
}

function twoDigits(n) {
  return String(n).padStart(2, "0");
}
function formatDate(value) {
  if (!value) return "—";
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (plain) return `${plain[2]}-${plain[3]}-${plain[1]}`;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}-${date.getFullYear()}`;
}
function formatDateTime(value) {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return formatDate(value);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${formatDate(date)} ${time}`;
}

function isOverstock(product) {
  return Number(product.maximum) > 0 && Number(product.stock) > Number(product.maximum);
}
function todayInputValue() {
  const now = new Date();
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}
function saveData(data) {
  const result = apiRequest("PUT", "/api/data", data);
  if (!result.ok) stopWithServerError(result, "Could not save the data to the server.");
}
function getUser() {
  const result = apiRequest("GET", "/api/user");
  return result.ok ? result.data : { username: "" };
}
function requireLogin() {
  if (!sessionStorage.getItem(TOKEN_KEY)) {
    window.location.href = "../login/login.html";
  }
}
function logout() {
  apiRequest("POST", "/api/logout");
  sessionStorage.removeItem(TOKEN_KEY);
  window.location.href = "../login/login.html";
}

function apiRequest(method, url, body) {
  const request = new XMLHttpRequest();
  request.open(method, url, false); 
  request.setRequestHeader("Content-Type", "application/json");
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) request.setRequestHeader("Authorization", "Bearer " + token);
  try {
    request.send(body === undefined ? null : JSON.stringify(body));
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: { error: "Cannot reach the server. Is it running? (npm start)" },
    };
  }
  let data = {};
  try {
    data = JSON.parse(request.responseText);
  } catch (error) {}
  
  if (request.status === 401 && url !== "/api/login") {
    sessionStorage.removeItem(TOKEN_KEY);
    window.location.href = "/login/login.html";
  }
  return {
    ok: request.status >= 200 && request.status < 300,
    status: request.status,
    data,
  };
}

function stopWithServerError(result, fallbackMessage) {
  if (result.status !== 401) {
    appAlert(result.data.error || fallbackMessage, { title: "Server problem" });
  }
  throw new Error(result.data.error || fallbackMessage);
}
function navMarkup(active) {
  const items = [
    ["dashboard", "Dashboard", "../dashboard/dashboard.html"],
    ["products", "Products", "../products/products.html"],
    [
      "stock-management",
      "Stock Management",
      "../stock-management/stock-management.html",
    ],
    ["add-repair", "Add Repair", "../add-repair/add-repair.html"],
    [
      "repair-queues",
      "Repair Queues",
      "../repair-queues/repair-queues.html",
    ],
    ["settings", "Settings", "../settings/settings.html"],
  ];
  return `<aside class="sidebar">
    <div class="brand"><img src="../talatech-logo.png" alt="TalaTrack: Inventory & Queuing System"><small>INVENTORY & REPAIR SYSTEM</small></div>
    <div class="nav-label">Main menu</div>
    <nav>${items.map(([id, label, url]) => `<a class="nav-link ${active === id ? "active" : ""}" href="${url}">${label}</a>`).join("")}</nav>
    <div class="sidebar-bottom"><div class="user-mini">Signed in as <strong id="signed-user"></strong></div><a class="nav-link" href="#" onclick="logout();return false;">Log out</a></div>
  </aside>`;
}
function setupShell(active, title) {
  requireLogin();
  const user = getUser();
  const signedUser = document.getElementById("signed-user");
  const topUser = document.getElementById("top-user");
  if (signedUser) signedUser.textContent = user.username;
  if (topUser) topUser.textContent = user.username;
}
function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
}
function productOptions() {
  return getData()
    .products.map(
      (p) =>
        `<option value="${p.id}">${escapeHTML(p.name)} (${p.stock} available - ${money(p.price)})</option>`,
    )
    .join("");
}

function showToast(message, type = "success") {
  let toast = document.getElementById("app-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast";
    toast.className = "app-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.className = `app-toast ${type} show`;
  toast.textContent = message;
  clearTimeout(window.__appToastTimer);
  window.__appToastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function showAppModal(title, content, buttonText = "Close", onButton = null) {
  const existing = document.getElementById("app-confirm-modal");
  if (existing) existing.remove();
  const modal = document.createElement("div");
  modal.id = "app-confirm-modal";
  modal.className = "app-modal";
  modal.innerHTML = `
    <div class="app-modal-card" role="dialog" aria-modal="true" aria-labelledby="app-modal-title">
      <div class="app-modal-head">
        <h3 id="app-modal-title"></h3>
        <button type="button" class="app-modal-x" aria-label="Close">&times;</button>
      </div>
      <div class="app-modal-content"></div>
      <div class="app-modal-actions"><button type="button" class="btn btn-primary app-modal-action"></button></div>
    </div>`;
  modal.querySelector("#app-modal-title").textContent = title;
  modal.querySelector(".app-modal-content").innerHTML = content;
  modal.querySelector(".app-modal-action").textContent = buttonText;
  const close = () => modal.remove();
  modal.querySelector(".app-modal-x").onclick = close;
  modal.querySelector(".app-modal-action").onclick = () => {
    close();
    if (onButton) onButton();
  };
  modal.onclick = (event) => { if (event.target === modal) close(); };
  document.addEventListener("keydown", function esc(event) {
    if (event.key === "Escape" && document.getElementById("app-confirm-modal") === modal) {
      close();
      document.removeEventListener("keydown", esc);
    }
  });
  document.body.appendChild(modal);
}

function openAppDialog({ title, message, type = "info", buttons }) {
  const existing = document.getElementById("app-dialog");
  if (existing) existing.remove();
  const previousFocus = document.activeElement;
  const modal = document.createElement("div");
  modal.id = "app-dialog";
  modal.className = "app-modal";
  modal.innerHTML = `
    <div class="app-modal-card app-dialog-card ${type}" role="alertdialog" aria-modal="true" aria-labelledby="app-dialog-title" aria-describedby="app-dialog-message">
      <div class="app-dialog-icon" aria-hidden="true">${type === "error" ? "!" : type === "confirm" ? "?" : "i"}</div>
      <h3 id="app-dialog-title"></h3>
      <p id="app-dialog-message"></p>
      <div class="app-modal-actions app-dialog-actions"></div>
    </div>`;
  modal.querySelector("#app-dialog-title").textContent = title;
  modal.querySelector("#app-dialog-message").textContent = message;
  const close = () => {
    modal.remove();
    document.removeEventListener("keydown", onKey);
    if (previousFocus && previousFocus.focus) previousFocus.focus();
  };
  const actions = modal.querySelector(".app-dialog-actions");
  buttons.forEach((b) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `btn ${b.className}`;
    el.textContent = b.label;
    el.onclick = () => {
      close();
      if (b.onClick) b.onClick();
    };
    actions.appendChild(el);
  });
  function onKey(event) {
    if (event.key === "Escape") close();
  }
  document.addEventListener("keydown", onKey);
  modal.onclick = (event) => {
    if (event.target === modal) close();
  };
  document.body.appendChild(modal);
  const first = actions.querySelector(".btn-primary, .btn-danger") || actions.querySelector("button");
  if (first) first.focus();
}

function appAlert(message, options = {}) {
  openAppDialog({
    title: options.title || "Notice",
    message,
    type: options.type || "error",
    buttons: [{ label: options.buttonText || "OK", className: "btn-primary", onClick: options.onClose }],
  });
}

function appConfirm(message, onYes, options = {}) {
  openAppDialog({
    title: options.title || "Please confirm",
    message,
    type: "confirm",
    buttons: [
      { label: options.cancelText || "Cancel", className: "btn-light" },
      { label: options.confirmText || "Yes", className: options.danger ? "btn-danger" : "btn-primary", onClick: onYes },
    ],
  });
}
