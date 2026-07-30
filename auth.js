/**
 * ============================================================
 * SETTINGS.JS
 * Handles settings.html: profile, per-user SMS Gateway config
 * (with Test Connection), dark mode switch, and password change.
 * ============================================================
 */

async function initSettingsPage() {
  wireDarkModeSwitch();
  wireProfileForm();
  wireGatewayForm();
  wireSecurityForm();
  await Promise.all([loadProfile(), loadGateway()]);
}

async function loadProfile() {
  try {
    const res = await apiGet("getProfile");
    if (!res.success) throw new Error(res.message);
    const p = res.profile;
    document.getElementById("fullName-input").value = p.fullName;
    document.getElementById("businessName-input").value = p.businessName;
    document.getElementById("phone-input").value = p.phone;
    document.getElementById("email-display").value = p.email;
  } catch (err) { showToast("Could not load profile", err.message, "error"); }
}

function wireProfileForm() {
  document.getElementById("save-profile-btn").addEventListener("click", async () => {
    const fullName = document.getElementById("fullName-input").value.trim();
    const businessName = document.getElementById("businessName-input").value.trim();
    const phone = document.getElementById("phone-input").value.trim();
    showLoading("Saving profile…");
    try {
      const res = await apiPost("updateProfile", { fullName, businessName, phone });
      if (!res.success) throw new Error(res.message);
      const session = getSession();
      session.fullName = fullName;
      saveSession(session);
      initSessionChip();
      showToast("Profile updated", res.message, "success");
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  });
}

async function loadGateway() {
  try {
    const res = await apiGet("getGatewaySettings");
    if (!res.success) throw new Error(res.message);
    document.getElementById("gateway-url-input").value = res.gateway.url;
    document.getElementById("device-id-input").value = res.gateway.deviceId;
    document.getElementById("api-key-input").value = res.gateway.apiKey;
  } catch (err) { showToast("Could not load gateway settings", err.message, "error"); }
}

function wireGatewayForm() {
  document.getElementById("save-gateway-btn").addEventListener("click", async () => {
    const url = document.getElementById("gateway-url-input").value.trim();
    const deviceId = document.getElementById("device-id-input").value.trim();
    const apiKey = document.getElementById("api-key-input").value.trim();
    showLoading("Saving gateway settings…");
    try {
      const res = await apiPost("updateGatewaySettings", { url, deviceId, apiKey });
      if (!res.success) throw new Error(res.message);
      showToast("Gateway saved", res.message, "success");
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  });

  document.getElementById("test-connection-btn").addEventListener("click", async () => {
    const gateway = {
      url: document.getElementById("gateway-url-input").value.trim(),
      deviceId: document.getElementById("device-id-input").value.trim(),
      apiKey: document.getElementById("api-key-input").value.trim()
    };
    if (!gateway.url) { showToast("Missing URL", "Please enter a Gateway URL first.", "error"); return; }

    const resultBox = document.getElementById("test-connection-result");
    resultBox.innerHTML = `<span class="text-muted"><i class="bi bi-hourglass-split"></i> Testing connection…</span>`;
    const result = await testGatewayConnection(gateway);
    resultBox.innerHTML = result.success
      ? `<span style="color:var(--success);"><i class="bi bi-check-circle-fill"></i> ${escapeHtml(result.message)}</span>`
      : `<span style="color:var(--danger);"><i class="bi bi-x-circle-fill"></i> ${escapeHtml(result.message)}</span>`;
  });
}

function wireDarkModeSwitch() {
  const toggle = document.getElementById("dark-mode-switch");
  toggle.checked = document.documentElement.getAttribute("data-theme") === "dark";
  toggle.addEventListener("change", () => toggleTheme());
}

function wireSecurityForm() {
  document.getElementById("change-password-btn").addEventListener("click", async () => {
    const currentPassword = document.getElementById("current-password-input").value;
    const newPassword = document.getElementById("new-password-input").value;
    const confirmPassword = document.getElementById("confirm-password-input").value;

    if (!currentPassword || !newPassword) { showToast("Missing fields", "Please fill in all password fields.", "error"); return; }
    if (newPassword.length < 6) { showToast("Weak password", "New password must be at least 6 characters.", "error"); return; }
    if (newPassword !== confirmPassword) { showToast("Passwords don't match", "New password and confirmation must match.", "error"); return; }

    showLoading("Changing password…");
    try {
      const res = await apiPost("changePassword", { currentPassword, newPassword });
      if (!res.success) throw new Error(res.message);
      showToast("Password changed", res.message, "success");
      document.getElementById("current-password-input").value = "";
      document.getElementById("new-password-input").value = "";
      document.getElementById("confirm-password-input").value = "";
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  });
}
