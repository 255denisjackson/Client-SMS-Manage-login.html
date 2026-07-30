/**
 * ============================================================
 * SMS.JS
 * Handles sms.html: recipients, message composing, templates,
 * confirmation, sending via the user's configured gateway,
 * message history, and retrying failed sends.
 * ============================================================
 */

let smsAllClients = [];
let smsCurrentMode = "one";
let smsRecipients = [];
let smsGateway = null;
let smsTemplates = [];
let smsRetryPayload = null; // set when retrying a single failed message

const SMS_SELECTION_KEY = "smsp_sms_selection";

async function initSmsPage() {
  wireModeTabs();
  wireMessageInput();
  wireConfirmModal();
  wireSendingModal();
  wireTemplateModal();

  await Promise.all([loadClientsForSms(), loadGatewaySettings(), loadTemplates(), loadHistory()]);
  await checkSmsSubscriptionGate();

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("mode") === "selected" && sessionStorage.getItem(SMS_SELECTION_KEY)) setMode("selected");
  else setMode("one");
}

async function checkSmsSubscriptionGate() {
  try {
    const res = await apiGet("getSubscription");
    if (!res.success) return;
    const slot = document.getElementById("sms-subscription-slot");
    const sendBtn = document.getElementById("open-send-modal-btn");
    if (!res.subscription.active) {
      slot.innerHTML = `<div class="banner banner-danger"><i class="bi bi-exclamation-octagon-fill"></i><span>Your subscription has expired. Sending SMS is disabled.</span><a href="payments.html" class="btn btn-danger btn-sm banner-action">Renew Now</a></div>`;
      sendBtn.disabled = true;
    } else if (!smsGateway || !smsGateway.url) {
      slot.innerHTML = `<div class="banner banner-warning"><i class="bi bi-gear-fill"></i><span>You haven't configured your SMS Gateway yet.</span><a href="settings.html" class="btn btn-outline btn-sm banner-action">Configure Now</a></div>`;
    }
  } catch (err) { console.error(err); }
}

async function loadGatewaySettings() {
  try {
    const res = await apiGet("getGatewaySettings");
    if (res.success) smsGateway = res.gateway;
  } catch (err) { console.error(err); }
}

async function loadClientsForSms() {
  try {
    const res = await apiGet("getClients");
    if (!res.success) throw new Error(res.message || "Failed to load clients.");
    smsAllClients = res.clients;
    const select = document.getElementById("one-client-select");
    select.innerHTML = smsAllClients.length === 0
      ? `<option value="">No clients available</option>`
      : smsAllClients.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} — ${escapeHtml(c.phone)}</option>`).join("");
    select.addEventListener("change", () => { if (smsCurrentMode === "one") renderRecipients(); });
  } catch (err) { showToast("Could not load clients", err.message, "error"); }
}

// ---------------------------------------------------------
// TEMPLATES
// ---------------------------------------------------------
async function loadTemplates() {
  try {
    const res = await apiGet("getTemplates");
    if (!res.success) throw new Error(res.message);
    smsTemplates = res.templates;
    renderTemplateChips();
  } catch (err) { console.error(err); }
}
function renderTemplateChips() {
  const container = document.getElementById("template-chips");
  if (smsTemplates.length === 0) { container.innerHTML = `<span class="text-muted" style="font-size:12.5px;">No templates yet — create one below.</span>`; return; }
  container.innerHTML = smsTemplates.map(t => `
    <span class="template-chip" data-id="${escapeHtml(t.id)}">${escapeHtml(t.name)} <i class="bi bi-x-circle-fill del-template" data-id="${escapeHtml(t.id)}"></i></span>
  `).join("");
  container.querySelectorAll(".template-chip").forEach(chip => chip.addEventListener("click", (e) => {
    if (e.target.classList.contains("del-template")) return;
    const t = smsTemplates.find(t => String(t.id) === chip.dataset.id);
    if (t) { document.getElementById("message-input").value = t.message; document.getElementById("message-input").dispatchEvent(new Event("input")); }
  }));
  container.querySelectorAll(".del-template").forEach(icon => icon.addEventListener("click", async (e) => {
    e.stopPropagation();
    showLoading("Deleting template…");
    try {
      const res = await apiPost("deleteTemplate", { id: icon.dataset.id });
      if (!res.success) throw new Error(res.message);
      await loadTemplates();
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  }));
}
function wireTemplateModal() {
  document.getElementById("save-template-btn").addEventListener("click", () => {
    const message = document.getElementById("message-input").value.trim();
    if (!message) { showToast("Empty message", "Type a message first, then save it as a template.", "error"); return; }
    document.getElementById("template-name-input").value = "";
    document.getElementById("template-modal").classList.add("show");
  });
  document.querySelectorAll('[data-close-modal="template-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("template-modal").classList.remove("show")));
  document.getElementById("confirm-save-template-btn").addEventListener("click", async () => {
    const name = document.getElementById("template-name-input").value.trim();
    const message = document.getElementById("message-input").value.trim();
    if (!name) { showToast("Missing name", "Please name your template.", "error"); return; }
    showLoading("Saving template…");
    try {
      const res = await apiPost("addTemplate", { name, message });
      if (!res.success) throw new Error(res.message);
      document.getElementById("template-modal").classList.remove("show");
      showToast("Template saved", "You can reuse it any time from the chips above.", "success");
      await loadTemplates();
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  });
}

// ---------------------------------------------------------
// MODE TABS / RECIPIENTS
// ---------------------------------------------------------
function wireModeTabs() { document.querySelectorAll("#mode-tabs button").forEach(btn => btn.addEventListener("click", () => setMode(btn.dataset.mode))); }
function setMode(mode) {
  smsCurrentMode = mode;
  document.querySelectorAll("#mode-tabs button").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  document.getElementById("one-client-field").style.display = mode === "one" ? "block" : "none";
  renderRecipients();
}
function renderRecipients() {
  if (smsCurrentMode === "one") {
    const select = document.getElementById("one-client-select");
    const client = smsAllClients.find(c => String(c.id) === select.value);
    smsRecipients = client ? [client] : [];
  } else if (smsCurrentMode === "selected") {
    const raw = sessionStorage.getItem(SMS_SELECTION_KEY);
    smsRecipients = raw ? JSON.parse(raw) : [];
  } else if (smsCurrentMode === "all") {
    smsRecipients = smsAllClients.slice();
  }

  const list = document.getElementById("recipient-list");
  document.getElementById("recipient-count-badge").textContent = `${smsRecipients.length} selected`;

  if (smsRecipients.length === 0) {
    list.innerHTML = `<div class="empty-state" style="padding:30px 10px;"><p>${smsCurrentMode === "one" ? "Choose a client above." : "No recipients found for this mode."}</p></div>`;
    return;
  }
  list.innerHTML = smsRecipients.map(c => `
    <div class="sms-target-row"><div class="signal-bars-inline"><span></span><span></span><span></span></div>
    <div class="t-info"><span class="t-name">${escapeHtml(c.name)}</span><span class="t-phone">${escapeHtml(c.phone)}</span></div></div>`).join("");
}

// ---------------------------------------------------------
// MESSAGE INPUT
// ---------------------------------------------------------
function wireMessageInput() {
  const input = document.getElementById("message-input");
  const counter = document.getElementById("char-counter");
  input.addEventListener("input", () => {
    const { length, segments, isUnicode } = countSmsSegments(input.value);
    counter.textContent = `${length} characters · ${segments} SMS segment${segments === 1 ? "" : "s"}${isUnicode ? " (unicode)" : ""}`;
    counter.classList.toggle("limit-warn", segments === 2);
    counter.classList.toggle("limit-danger", segments >= 3);
  });
  document.getElementById("open-send-modal-btn").addEventListener("click", openConfirmModal);
}

// ---------------------------------------------------------
// CONFIRMATION + SENDING
// ---------------------------------------------------------
function wireConfirmModal() {
  document.querySelectorAll('[data-close-modal="confirm-send-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("confirm-send-modal").classList.remove("show")));
  document.getElementById("confirm-send-btn").addEventListener("click", () => { document.getElementById("confirm-send-modal").classList.remove("show"); startSending(); });
}
async function openConfirmModal() {
  const message = document.getElementById("message-input").value.trim();
  if (!message) { showToast("Empty message", "Please type a message before sending.", "error"); return; }
  if (smsRecipients.length === 0) { showToast("No recipients", "Please choose at least one recipient.", "error"); return; }
  if (!smsGateway || !smsGateway.url) { showToast("Gateway not configured", "Please configure your SMS Gateway in Settings first.", "error"); return; }

  const canSend = await apiGet("canSendSms", { count: smsRecipients.length });
  if (canSend.success && !canSend.allowed) {
    showToast("SMS limit reached", `You have ${canSend.remaining} SMS remaining this month on your plan. Upgrade to send more.`, "error");
    return;
  }

  const { segments } = countSmsSegments(message);
  document.getElementById("confirm-recipient-count").textContent = smsRecipients.length;
  document.getElementById("confirm-message-preview").textContent = message;
  document.getElementById("confirm-segment-count").textContent = segments;
  document.getElementById("confirm-send-modal").classList.add("show");
}

function wireSendingModal() { document.getElementById("sending-done-btn").addEventListener("click", () => document.getElementById("sending-modal").classList.remove("show")); }

async function startSending() {
  const message = document.getElementById("message-input").value.trim();
  const total = smsRecipients.length;
  let sent = 0, failed = 0;

  const modal = document.getElementById("sending-modal");
  const fill = document.getElementById("sending-progress-fill");
  const statusText = document.getElementById("sending-status-text");
  const countText = document.getElementById("sending-count-text");
  const failText = document.getElementById("sending-fail-text");
  const doneBtn = document.getElementById("sending-done-btn");

  fill.style.width = "0%"; countText.textContent = `0 / ${total} sent`; failText.textContent = ""; doneBtn.style.display = "none";
  modal.classList.add("show");

  for (let i = 0; i < smsRecipients.length; i++) {
    const client = smsRecipients[i];
    statusText.textContent = `Sending to ${client.name}…`;
    const result = await sendSmsViaGateway(smsGateway, client.phone, message);
    await apiPost("logSms", { phone: client.phone, clientName: client.name, message, status: result.success ? "Sent" : "Failed" });
    if (result.success) sent++; else failed++;
    const pct = Math.round(((i + 1) / total) * 100);
    fill.style.width = `${pct}%`; countText.textContent = `${i + 1} / ${total} sent`; failText.textContent = failed > 0 ? `${failed} failed` : "";
  }

  statusText.textContent = "Done."; doneBtn.style.display = "inline-flex";
  if (failed === 0) showToast("Messages sent", `Successfully sent ${sent} message(s).`, "success");
  else if (sent === 0) showToast("Sending failed", `All ${failed} message(s) failed. Check your SMS Gateway connection.`, "error");
  else showToast("Partially sent", `${sent} sent, ${failed} failed. See Message History below.`, "warning");

  document.getElementById("message-input").value = "";
  document.getElementById("char-counter").textContent = "0 characters · 0 SMS segments";
  sessionStorage.removeItem(SMS_SELECTION_KEY);
  await loadHistory();
}

// ---------------------------------------------------------
// MESSAGE HISTORY + RETRY
// ---------------------------------------------------------
async function loadHistory() {
  const tbody = document.getElementById("history-table-body");
  try {
    const res = await apiGet("getSmsHistory");
    if (!res.success) throw new Error(res.message);
    const history = res.history.slice().sort((a, b) => new Date(`${b.date} ${b.time}`) - new Date(`${a.date} ${a.time}`)).slice(0, 50);
    if (history.length === 0) { tbody.innerHTML = `<tr><td colspan="7" class="text-muted">No SMS sent yet.</td></tr>`; return; }
    tbody.innerHTML = history.map(h => `
      <tr>
        <td>${escapeHtml(h.clientName || "—")}</td>
        <td>${escapeHtml(h.phone)}</td>
        <td style="max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(h.message)}</td>
        <td><span class="badge ${h.status === 'Sent' || h.status === 'Success' ? 'badge-success' : 'badge-danger'}">${escapeHtml(h.status)}</span></td>
        <td class="text-muted">${escapeHtml(h.date)}</td>
        <td class="text-muted">${escapeHtml(h.time)}</td>
        <td>${h.status === "Failed" ? `<button class="btn btn-icon btn-outline retry-btn" data-phone="${escapeHtml(h.phone)}" data-name="${escapeHtml(h.clientName)}" data-message="${escapeHtml(h.message)}" title="Retry"><i class="bi bi-arrow-clockwise"></i></button>` : ""}</td>
      </tr>`).join("");

    tbody.querySelectorAll(".retry-btn").forEach(btn => btn.addEventListener("click", () => retrySingle(btn.dataset.phone, btn.dataset.name, btn.dataset.message)));
  } catch (err) { tbody.innerHTML = `<tr><td colspan="7" class="text-muted">Could not load history: ${escapeHtml(err.message)}</td></tr>`; }
}

async function retrySingle(phone, clientName, message) {
  if (!smsGateway || !smsGateway.url) { showToast("Gateway not configured", "Please configure your SMS Gateway in Settings first.", "error"); return; }
  showLoading(`Retrying message to ${clientName || phone}…`);
  try {
    const result = await sendSmsViaGateway(smsGateway, phone, message);
    await apiPost("logSms", { phone, clientName, message, status: result.success ? "Sent" : "Failed" });
    showToast(result.success ? "Retry successful" : "Retry failed", result.message, result.success ? "success" : "error");
    await loadHistory();
  } catch (err) { showToast("Error", err.message, "error"); }
  finally { hideLoading(); }
}
