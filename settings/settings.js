setupShell("settings", "Settings");

document.getElementById("settings-form").onsubmit = (e) => {
  e.preventDefault();
  const current = document.getElementById("current-password").value.trim(),
    nu = document.getElementById("new-username").value.trim(),
    np = document.getElementById("new-password").value.trim(),
    cp = document.getElementById("confirm-password").value.trim(),
    message = document.getElementById("settings-message");
  if (np !== cp) {
    message.textContent = "New passwords do not match.";
    return;
  }
  if (!nu || np.length < 6) {
    message.textContent =
      "Username is required and the new password must be at least 6 characters.";
    return;
  }
  
  const result = apiRequest("PUT", "/api/user", {
    currentPassword: current,
    newUsername: nu,
    newPassword: np,
  });
  if (!result.ok) {
    message.textContent = result.data.error || "Could not update the login details.";
    return;
  }
  message.textContent = "Login details updated successfully.";
  document.getElementById("top-user").textContent = result.data.username;
  document.getElementById("signed-user").textContent = result.data.username;
  e.target.reset();
};
document.getElementById("reset-data").onclick = () => {
  appConfirm(
    "Reset all products, sales, repairs, and stock movement history? This cannot be undone.",
    () => {
      apiRequest("POST", "/api/reset");
      showToast("All data has been reset.");
      setTimeout(() => location.reload(), 1200);
    },
    { title: "Reset all data", confirmText: "Reset", danger: true },
  );
};
