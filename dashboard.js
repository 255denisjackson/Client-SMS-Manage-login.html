/**
 * ============================================================
 * REGISTER.JS
 * Wires up register.html: the registration form, followed by an
 * inline email OTP verification step (no separate page needed).
 * ============================================================
 */

let pendingVerifyEmail = "";

function initRegisterPage() {
  redirectIfAuthenticated();
  wireRegisterForm();
  wireOtpForm();
}

function wireRegisterForm() {
  const form = document.getElementById("register-form");
  const errorBox = document.getElementById("register-error");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errorBox.style.display = "none";

    const fullName = document.getElementById("fullName").value.trim();
    const businessName = document.getElementById("businessName").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const country = document.getElementById("country").value;
    const timezone = document.getElementById("timezone").value;

    if (password !== confirmPassword) {
      errorBox.textContent = "Passwords do not match.";
      errorBox.style.display = "block";
      return;
    }

    showLoading("Creating your account and Google Sheet…");
    try {
      const res = await apiPost("register", { fullName, businessName, phone, email, password, confirmPassword, country, timezone });
      if (!res.success) throw new Error(res.message || "Registration failed.");

      pendingVerifyEmail = email;
      document.getElementById("register-step").style.display = "none";
      document.getElementById("verify-step").style.display = "block";
      document.getElementById("verify-email-label").textContent = email;
      showToast("Account created", "Check your email for a 6-digit verification code.", "success");
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.style.display = "block";
    } finally {
      hideLoading();
    }
  });
}

function wireOtpForm() {
  const inputs = Array.from(document.querySelectorAll(".otp-inputs input"));

  inputs.forEach((input, idx) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/[^0-9]/g, "").slice(0, 1);
      if (input.value && idx < inputs.length - 1) inputs[idx + 1].focus();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && idx > 0) inputs[idx - 1].focus();
    });
  });

  document.getElementById("verify-otp-btn").addEventListener("click", async () => {
    const otp = inputs.map(i => i.value).join("");
    if (otp.length !== 6) { showToast("Incomplete code", "Please enter the full 6-digit code.", "error"); return; }

    showLoading("Verifying…");
    try {
      const res = await apiPost("verifyOtp", { email: pendingVerifyEmail, otp });
      if (!res.success) throw new Error(res.message || "Verification failed.");
      showToast("Verified", "Your email has been verified. You can now sign in.", "success");
      setTimeout(() => window.location.href = "login.html", 1200);
    } catch (err) {
      showToast("Error", err.message, "error");
    } finally {
      hideLoading();
    }
  });

  document.getElementById("resend-otp-link").addEventListener("click", async (e) => {
    e.preventDefault();
    showLoading("Resending code…");
    try {
      const res = await apiPost("resendOtp", { email: pendingVerifyEmail });
      if (!res.success) throw new Error(res.message || "Could not resend code.");
      showToast("Code resent", res.message, "success");
    } catch (err) {
      showToast("Error", err.message, "error");
    } finally {
      hideLoading();
    }
  });
}
