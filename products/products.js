setupShell("products", "Products");

const formCard = document.getElementById("product-form-card");
function renderProducts() {
  const data = getData(),
    q = document.getElementById("product-search").value.toLowerCase();
  const list = data.products.filter((p) =>
    (p.name + " " + p.category).toLowerCase().includes(q),
  );
  document.getElementById("product-count").textContent =
    `${list.length} product(s)`;
  document.getElementById("product-list").innerHTML =
    list
      .map(
        (p) =>
          `<tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.category)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.stock === 0 ? `<span class="badge red">Out of Stock</span>` : p.stock <= p.minimum ? `<span class="badge amber">Low Stock</span>` : isOverstock(p) ? `<span class="badge blue">Overstock</span>` : `<span class="badge green">In Stock</span>`}</td><td>${p.minimum}</td><td>${p.maximum > 0 ? p.maximum : "—"}</td><td><div class="actions"><button class="btn btn-light btn-small" onclick="editProduct('${p.id}')">Edit</button><button class="btn btn-danger btn-small" onclick="deleteProduct('${p.id}')">Delete</button></div></td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="8" class="empty">No products found.</td></tr>`;
}
function resetProductForm() {
  document.getElementById("product-form").reset();
  document.getElementById("product-id").value = "";
  document.getElementById("product-form-title").textContent = "Add Product";
}
window.editProduct = (id) => {
  const p = getData().products.find((x) => x.id === id);
  if (!p) return;
  document.getElementById("product-id").value = p.id;
  document.getElementById("product-name").value = p.name;
  document.getElementById("product-category").value = p.category;
  document.getElementById("product-price").value = p.price;
  document.getElementById("product-stock").value = p.stock;
  document.getElementById("product-minimum").value = p.minimum;
  document.getElementById("product-maximum").value = p.maximum || 0;
  document.getElementById("product-form-title").textContent = "Edit Product";
  formCard.style.display = "block";
};
window.deleteProduct = (id) => {
  appConfirm(
    "Delete this product?",
    () => {
      const d = getData();
      d.products = d.products.filter((p) => p.id !== id);
      saveData(d);
      renderProducts();
    },
    { title: "Delete product", confirmText: "Delete", danger: true },
  );
};
document.getElementById("add-product-btn").onclick = () => {
  resetProductForm();
  formCard.style.display = "block";
};
document.getElementById("cancel-product").onclick = () =>
  (formCard.style.display = "none");
document.getElementById("product-search").oninput = renderProducts;
document.getElementById("product-form").onsubmit = (e) => {
  e.preventDefault();
  const d = getData(),
    id = document.getElementById("product-id").value;
  const p = {
    id: id || uid("PR"),
    name: document.getElementById("product-name").value.trim(),
    category: document.getElementById("product-category").value.trim(),
    price: Number(document.getElementById("product-price").value),
    stock: Number(document.getElementById("product-stock").value),
    minimum: Number(document.getElementById("product-minimum").value),
    maximum: Number(document.getElementById("product-maximum").value),
  };
  if (p.maximum > 0 && p.maximum <= p.minimum) {
    appAlert("The overstock limit must be higher than the low-stock minimum, or 0 for no limit.", {
      title: "Invalid overstock limit",
    });
    return;
  }
  if (id) d.products = d.products.map((x) => (x.id === id ? p : x));
  else d.products.push(p);
  saveData(d);
  formCard.style.display = "none";
  resetProductForm();
  renderProducts();
  if (!id)
    showAppModal(
      "Product added successfully",
      `<div class="app-modal-details">
        <div><span>Product Name</span><strong>${escapeHTML(p.name)}</strong></div>
        <div><span>Category</span><strong>${escapeHTML(p.category || "—")}</strong></div>
        <div><span>Price</span><strong>${money(p.price)}</strong></div>
        <div><span>Starting Stock</span><strong>${p.stock}</strong></div>
        <div><span>Minimum Stock</span><strong>${p.minimum}</strong></div>
        <div><span>Overstock Limit</span><strong>${p.maximum > 0 ? p.maximum : "No limit"}</strong></div>
      </div>`,
      "OK",
    );
};
renderProducts();
