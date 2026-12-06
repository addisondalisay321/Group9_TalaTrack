document.getElementById("login-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();

  const result = apiRequest("POST", "/api/login", { username, password });
  if (result.ok) {
    sessionStorage.setItem(TOKEN_KEY, result.data.token);
    window.location.href = "../dashboard/dashboard.html";
  } else {
    document.getElementById("login-error").textContent =
      result.data.error || "Incorrect username or password.";
  }
});
