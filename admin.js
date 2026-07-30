/**
 * ============================================================
 * PAYMENT.JS
 * Handles payments.html: showing the current subscription, plan
 * selection, manual payment submission (with optional screenshot
 * upload), and the user's own payment history.
 * ============================================================
 */

let plansCache = [];
let selectedPlanName = null;
let screenshotDataUrl = "";

async function initPaymentsPage() {
  wireScreenshotUpload();
  document.getElementById("submit-payment-btn").addEventListener("click", submitPayment);

  await Promise.all([loadCurrentSubscription(), loadPlans(), loadPaymentInstructions(), loadMyPayments()]);
}

async function loadCurrentSubscription() {
  try {
    const res = await apiGet("getSubscription");
    if (!res.success) throw new Error(res.message);
    const s = res.subscription;
    document.getElementById("current-plan-label").textContent = s.plan;
    document.getElementById("current-plan-expiry").textContent = s.active
      ? `Renews/expires on ${formatDate(s.expiry)} (${s.daysRemaining} day(s) remaining)`
      : `Expired on ${formatDate(s.expiry)}`;

    const badgeWrap = document.getElementById("current-plan-badge-wrap");
    badgeWrap.innerHTML = `<span class="badge ${s.active ? "badge-success" : "badge-danger"}">${s.active ? "Active" : "Expired"}</span>`;
  } catch (err) { showToast("Could not load subscription", err.message, "error"); }
}

async function loadPlans() {
  try {
    const res = await apiGet("getPlans");
    if (!res.success) throw new Error(res.message);
    plansCache = res.plans;
    renderPlans();
  } catch (err) { showToast("Could not load plans", err.message, "error"); }
}

function renderPlans() {
  const grid = document.getElementById("plans-grid");
  grid.innerHTML = plansCache.map(p => `
    <div class="plan-card" data-plan="${escapeHtml(p.planName)}">
      <i class="bi bi-check-circle-fill selected-check"></i>
      <h4>${escapeHtml(p.planName)}</h4>
      <div class="plan-price">${Number(p.price).toLocaleString()} <span>/ ${p.durationDays} days</span></div>
      <ul>
        <li><i class="bi bi-people-fill"></i> Up to ${Number(p.clientLimit).toLocaleString()} clients</li>
        <li><i class="bi bi-send-fill"></i> ${Number(p.smsLimit).toLocaleString()} SMS / month</li>
        <li><i class="bi bi-hdd-fill"></i> ${p.storageLimitMb} MB storage</li>
      </ul>
    </div>`).join("");

  grid.querySelectorAll(".plan-card").forEach(card => card.addEventListener("click", () => {
    grid.querySelectorAll(".plan-card").forEach(c => c.classList.remove("selected"));
    card.classList.add("selected");
    selectedPlanName = card.dataset.plan;
    const plan = plansCache.find(p => p.planName === selectedPlanName);
    document.getElementById("selected-plan-label").value = selectedPlanName;
    document.getElementById("amount-input").value = plan ? plan.price : "";
  }));
}

async function loadPaymentInstructions() {
  try {
    const res = await apiGet("getPlatformSettings");
    if (!res.success) return;
    const s = res.settings;
    document.getElementById("pay-to-name").textContent = s.paymentInstructionsPayTo || CONFIG.DEFAULT_PAYMENT_INSTRUCTIONS.payTo;
    document.getElementById("pay-to-phone").textContent = s.paymentInstructionsPhone || CONFIG.DEFAULT_PAYMENT_INSTRUCTIONS.phone;
    document.getElementById("payment-notes").textContent = s.paymentInstructionsNotes || CONFIG.DEFAULT_PAYMENT_INSTRUCTIONS.notes;
  } catch (err) { console.error(err); }
}

function wireScreenshotUpload() {
  const drop = document.getElementById("screenshot-drop");
  const input = document.getElementById("screenshot-input");
  const preview = document.getElementById("screenshot-preview");

  drop.addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { showToast("Invalid file", "Please choose an image file.", "error"); return; }
    if (file.size > 1024 * 1024 * 2) { showToast("File too large", "Please choose an image under 2MB.", "error"); return; }
    screenshotDataUrl = await readFileAsDataUrl(file);
    preview.src = screenshotDataUrl;
    preview.style.display = "block";
  });
}

async function submitPayment() {
  if (!selectedPlanName) { showToast("Choose a plan", "Please select a subscription plan above.", "error"); return; }
  const amount = document.getElementById("amount-input").value.trim();
  const transactionId = document.getElementById("transaction-id-input").value.trim();
  if (!amount || !transactionId) { showToast("Missing fields", "Amount and transaction ID are required.", "error"); return; }

  showLoading("Submitting payment…");
  try {
    const res = await apiPost("submitPayment", { plan: selectedPlanName, amount, transactionId, screenshotBase64: screenshotDataUrl });
    if (!res.success) throw new Error(res.message || "Submission failed.");
    showToast("Payment submitted", res.message, "success");
    document.getElementById("transaction-id-input").value = "";
    document.getElementById("amount-input").value = "";
    screenshotDataUrl = "";
    document.getElementById("screenshot-preview").style.display = "none";
    document.querySelectorAll(".plan-card").forEach(c => c.classList.remove("selected"));
    selectedPlanName = null;
    await loadMyPayments();
  } catch (err) { showToast("Error", err.message, "error"); }
  finally { hideLoading(); }
}

async function loadMyPayments() {
  const tbody = document.getElementById("my-payments-body");
  try {
    const res = await apiGet("getMyPayments");
    if (!res.success) throw new Error(res.message);
    const payments = res.payments.slice().sort((a, b) => new Date(b.submittedDate) - new Date(a.submittedDate));
    if (payments.length === 0) { tbody.innerHTML = `<tr><td colspan="5" class="text-muted">No payments submitted yet.</td></tr>`; return; }
    tbody.innerHTML = payments.map(p => `
      <tr>
        <td>${escapeHtml(p.plan)}</td>
        <td>${Number(p.amount).toLocaleString()}</td>
        <td class="text-muted">${escapeHtml(p.transactionId)}</td>
        <td><span class="badge ${p.status === "Approved" ? "badge-success" : p.status === "Rejected" ? "badge-danger" : "badge-warning"}">${escapeHtml(p.status)}</span></td>
        <td class="text-muted">${escapeHtml(p.submittedDate)}</td>
      </tr>`).join("");
  } catch (err) { tbody.innerHTML = `<tr><td colspan="5" class="text-muted">Could not load payment history.</td></tr>`; }
}
