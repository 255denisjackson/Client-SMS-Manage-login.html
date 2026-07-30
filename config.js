/**
 * ============================================================
 * CLIENTS.JS
 * Handles clients.html: loading, search, sort, pagination,
 * add/edit/delete, bulk delete, CSV import/export, subscription
 * gating, and passing a selection of clients to sms.html.
 * ============================================================
 */

let allClients = [];
let filteredClients = [];
let currentPage = 1;
let selectedClientIds = new Set();
let pendingDeleteId = null;
let parsedImportRows = [];
let subscriptionActive = true;

const SMS_SELECTION_KEY = "smsp_sms_selection";

async function initClientsPage() {
  wireToolbar();
  wireClientModal();
  wireDeleteModal();
  wireBulkDeleteModal();
  wireImportExport();
  await checkSubscriptionGate();
  await loadClients();
}

async function checkSubscriptionGate() {
  try {
    const res = await apiGet("getSubscription");
    if (!res.success) return;
    subscriptionActive = res.subscription.active;
    const slot = document.getElementById("subscription-warning-slot");
    if (!subscriptionActive) {
      slot.innerHTML = `<div class="banner banner-danger"><i class="bi bi-exclamation-octagon-fill"></i><span>Your subscription has expired. Adding and importing clients is disabled.</span><a href="payments.html" class="btn btn-danger btn-sm banner-action">Renew Now</a></div>`;
      document.getElementById("add-client-btn").disabled = true;
      document.getElementById("import-btn").disabled = true;
    }
  } catch (err) { console.error(err); }
}

async function loadClients() {
  const tbody = document.getElementById("clients-table-body");
  try {
    const res = await apiGet("getClients");
    if (!res.success) throw new Error(res.message || "Failed to load clients.");
    allClients = res.clients;
    applyFiltersAndRender();
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="7" class="text-muted">Could not load clients: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function wireToolbar() {
  const searchInput = document.getElementById("search-input");
  const sortSelect = document.getElementById("sort-select");
  const selectAll = document.getElementById("select-all-checkbox");

  searchInput.addEventListener("input", debounce(() => { currentPage = 1; applyFiltersAndRender(); }, 250));
  sortSelect.addEventListener("change", () => applyFiltersAndRender());

  selectAll.addEventListener("change", () => {
    const rowsOnPage = getPageSlice();
    if (selectAll.checked) rowsOnPage.forEach(c => selectedClientIds.add(String(c.id)));
    else rowsOnPage.forEach(c => selectedClientIds.delete(String(c.id)));
    renderTableBody(rowsOnPage);
    updateSelectionUI();
  });

  document.getElementById("sms-selected-btn").addEventListener("click", () => {
    const selected = allClients.filter(c => selectedClientIds.has(String(c.id)));
    if (selected.length === 0) return;
    sessionStorage.setItem(SMS_SELECTION_KEY, JSON.stringify(selected));
    window.location.href = "sms.html?mode=selected";
  });

  document.getElementById("bulk-delete-btn").addEventListener("click", () => {
    if (selectedClientIds.size === 0) return;
    document.getElementById("bulk-delete-count").textContent = selectedClientIds.size;
    document.getElementById("bulk-delete-modal").classList.add("show");
  });
}

function applyFiltersAndRender() {
  const query = document.getElementById("search-input").value.toLowerCase().trim();
  const sort = document.getElementById("sort-select").value;

  filteredClients = allClients.filter(c =>
    !query || String(c.name).toLowerCase().includes(query) || String(c.phone).toLowerCase().includes(query) || String(c.information).toLowerCase().includes(query)
  );

  filteredClients.sort((a, b) => {
    if (sort === "name") return String(a.name).localeCompare(String(b.name));
    if (sort === "oldest") return new Date(a.dateAdded) - new Date(b.dateAdded);
    return new Date(b.dateAdded) - new Date(a.dateAdded);
  });

  renderPagination();
  renderTableBody(getPageSlice());
  updateSelectionUI();
}

function getPageSlice() {
  const size = CONFIG.PAGINATION_SIZE;
  const start = (currentPage - 1) * size;
  return filteredClients.slice(start, start + size);
}

function renderTableBody(rows) {
  const tbody = document.getElementById("clients-table-body");
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="signal-mark"><span></span><span></span><span></span></div><h4>No clients found</h4><p>Try a different search term, or add your first client.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(c => `
    <tr>
      <td class="checkbox-cell"><input type="checkbox" class="row-checkbox" data-id="${escapeHtml(c.id)}" ${selectedClientIds.has(String(c.id)) ? "checked" : ""}></td>
      <td class="text-muted">#${escapeHtml(c.id)}</td>
      <td>${escapeHtml(c.name)}</td>
      <td>${escapeHtml(c.phone)}</td>
      <td class="text-muted">${escapeHtml(c.information) || "—"}</td>
      <td class="text-muted">${escapeHtml(c.dateAdded)}</td>
      <td><div class="row-actions">
        <button class="btn btn-icon btn-outline edit-client-btn" data-id="${escapeHtml(c.id)}" title="Edit"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-icon btn-outline sms-one-btn" data-id="${escapeHtml(c.id)}" title="Send SMS"><i class="bi bi-chat-dots"></i></button>
        <button class="btn btn-icon btn-outline delete-client-btn" data-id="${escapeHtml(c.id)}" title="Delete"><i class="bi bi-trash" style="color:var(--danger);"></i></button>
      </div></td>
    </tr>`).join("");

  tbody.querySelectorAll(".row-checkbox").forEach(cb => cb.addEventListener("change", () => {
    const id = cb.dataset.id;
    if (cb.checked) selectedClientIds.add(id); else selectedClientIds.delete(id);
    updateSelectionUI();
  }));
  tbody.querySelectorAll(".edit-client-btn").forEach(btn => btn.addEventListener("click", () => openEditModal(btn.dataset.id)));
  tbody.querySelectorAll(".delete-client-btn").forEach(btn => btn.addEventListener("click", () => openDeleteModal(btn.dataset.id)));
  tbody.querySelectorAll(".sms-one-btn").forEach(btn => btn.addEventListener("click", () => {
    const client = allClients.find(c => String(c.id) === btn.dataset.id);
    if (!client) return;
    sessionStorage.setItem(SMS_SELECTION_KEY, JSON.stringify([client]));
    window.location.href = "sms.html?mode=selected";
  }));
}

function updateSelectionUI() {
  const label = document.getElementById("selected-count-label");
  const smsBtn = document.getElementById("sms-selected-btn");
  const bulkDeleteBtn = document.getElementById("bulk-delete-btn");
  const count = selectedClientIds.size;

  label.textContent = count > 0 ? `${count} selected` : "";
  smsBtn.style.display = count > 0 ? "inline-flex" : "none";
  bulkDeleteBtn.style.display = count > 0 ? "inline-flex" : "none";

  const pageRows = getPageSlice();
  document.getElementById("select-all-checkbox").checked = pageRows.length > 0 && pageRows.every(c => selectedClientIds.has(String(c.id)));
}

function renderPagination() {
  const size = CONFIG.PAGINATION_SIZE;
  const totalPages = Math.max(1, Math.ceil(filteredClients.length / size));
  if (currentPage > totalPages) currentPage = totalPages;

  const infoEl = document.getElementById("pagination-info");
  const pagesEl = document.getElementById("pagination-pages");
  const start = filteredClients.length === 0 ? 0 : (currentPage - 1) * size + 1;
  const end = Math.min(currentPage * size, filteredClients.length);
  infoEl.textContent = `Showing ${start}–${end} of ${filteredClients.length} clients`;

  let buttons = "";
  for (let p = 1; p <= totalPages; p++) {
    if (totalPages > 7 && Math.abs(p - currentPage) > 2 && p !== 1 && p !== totalPages) {
      if (p === 2 || p === totalPages - 1) buttons += `<span class="text-muted">…</span>`;
      continue;
    }
    buttons += `<button class="${p === currentPage ? "active" : ""}" data-page="${p}">${p}</button>`;
  }
  pagesEl.innerHTML = buttons;
  pagesEl.querySelectorAll("button[data-page]").forEach(btn => btn.addEventListener("click", () => {
    currentPage = parseInt(btn.dataset.page, 10);
    renderPagination(); renderTableBody(getPageSlice()); updateSelectionUI();
  }));
}

function wireClientModal() {
  document.getElementById("add-client-btn").addEventListener("click", () => {
    if (!subscriptionActive) { showToast("Subscription expired", "Please renew your subscription to add clients.", "error"); return; }
    openAddModal();
  });
  document.querySelectorAll('[data-close-modal="client-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("client-modal").classList.remove("show")));
  document.getElementById("save-client-btn").addEventListener("click", saveClient);
}
function openAddModal() {
  document.getElementById("client-modal-title").textContent = "Add Client";
  document.getElementById("client-id-input").value = "";
  document.getElementById("client-name-input").value = "";
  document.getElementById("client-phone-input").value = "";
  document.getElementById("client-info-input").value = "";
  document.getElementById("client-modal").classList.add("show");
}
function openEditModal(id) {
  const client = allClients.find(c => String(c.id) === String(id));
  if (!client) return;
  document.getElementById("client-modal-title").textContent = "Edit Client";
  document.getElementById("client-id-input").value = client.id;
  document.getElementById("client-name-input").value = client.name;
  document.getElementById("client-phone-input").value = client.phone;
  document.getElementById("client-info-input").value = client.information;
  document.getElementById("client-modal").classList.add("show");
}
async function saveClient() {
  const id = document.getElementById("client-id-input").value;
  const name = document.getElementById("client-name-input").value.trim();
  const phone = document.getElementById("client-phone-input").value.trim();
  const information = document.getElementById("client-info-input").value.trim();

  if (!name || !phone) { showToast("Missing fields", "Client name and phone number are required.", "error"); return; }
  if (!/^\+?[0-9\s-]{7,15}$/.test(phone)) { showToast("Invalid phone", "Please enter a valid phone number.", "error"); return; }

  showLoading(id ? "Updating client…" : "Adding client…");
  try {
    const res = id ? await apiPost("updateClient", { id, name, phone, information }) : await apiPost("addClient", { name, phone, information });
    if (!res.success) throw new Error(res.message || "Operation failed.");
    document.getElementById("client-modal").classList.remove("show");
    showToast(id ? "Client updated" : "Client added", res.message || "Saved successfully.", "success");
    await loadClients();
  } catch (err) { showToast("Error", err.message, "error"); }
  finally { hideLoading(); }
}

function wireDeleteModal() {
  document.querySelectorAll('[data-close-modal="delete-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("delete-modal").classList.remove("show")));
  document.getElementById("confirm-delete-btn").addEventListener("click", confirmDelete);
}
function openDeleteModal(id) {
  const client = allClients.find(c => String(c.id) === String(id));
  if (!client) return;
  pendingDeleteId = id;
  document.getElementById("delete-client-name").textContent = client.name;
  document.getElementById("delete-modal").classList.add("show");
}
async function confirmDelete() {
  if (!pendingDeleteId) return;
  showLoading("Deleting client…");
  try {
    const res = await apiPost("deleteClient", { id: pendingDeleteId });
    if (!res.success) throw new Error(res.message || "Delete failed.");
    document.getElementById("delete-modal").classList.remove("show");
    showToast("Client deleted", res.message || "Removed successfully.", "success");
    selectedClientIds.delete(String(pendingDeleteId));
    pendingDeleteId = null;
    await loadClients();
  } catch (err) { showToast("Error", err.message, "error"); }
  finally { hideLoading(); }
}

function wireBulkDeleteModal() {
  document.querySelectorAll('[data-close-modal="bulk-delete-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("bulk-delete-modal").classList.remove("show")));
  document.getElementById("confirm-bulk-delete-btn").addEventListener("click", async () => {
    const ids = Array.from(selectedClientIds);
    showLoading(`Deleting ${ids.length} client(s)…`);
    try {
      const res = await apiPost("bulkDeleteClients", { ids });
      if (!res.success) throw new Error(res.message || "Bulk delete failed.");
      document.getElementById("bulk-delete-modal").classList.remove("show");
      showToast("Clients deleted", res.message, "success");
      selectedClientIds.clear();
      await loadClients();
    } catch (err) { showToast("Error", err.message, "error"); }
    finally { hideLoading(); }
  });
}

function wireImportExport() {
  const fileInput = document.getElementById("csv-import-input");
  document.getElementById("import-btn").addEventListener("click", () => {
    if (!subscriptionActive) { showToast("Subscription expired", "Please renew your subscription to import clients.", "error"); return; }
    fileInput.click();
  });
  fileInput.addEventListener("change", handleCsvFileSelected);
  document.querySelectorAll('[data-close-modal="import-modal"]').forEach(el => el.addEventListener("click", () => document.getElementById("import-modal").classList.remove("show")));
  document.getElementById("confirm-import-btn").addEventListener("click", confirmImport);
  document.getElementById("export-btn").addEventListener("click", exportClientsToCsv);
}
function parseCsv(text) {
  const lines = text.split(/\r\n|\n/).filter(l => l.trim() !== "");
  if (lines.length === 0) return [];
  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  const nameIdx = headers.indexOf("name") !== -1 ? headers.indexOf("name") : headers.indexOf("client name");
  const phoneIdx = headers.indexOf("phone") !== -1 ? headers.indexOf("phone") : headers.indexOf("phone number");
  const infoIdx = headers.indexOf("information");
  return lines.slice(1).map(line => {
    const cols = line.split(",");
    return { name: (cols[nameIdx] || "").trim(), phone: (cols[phoneIdx] || "").trim(), information: infoIdx !== -1 ? (cols[infoIdx] || "").trim() : "" };
  }).filter(r => r.name || r.phone);
}
function handleCsvFileSelected(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    parsedImportRows = parseCsv(reader.result);
    const tbody = document.getElementById("import-preview-body");
    tbody.innerHTML = parsedImportRows.length === 0
      ? `<tr><td colspan="3" class="text-muted">No valid rows found in this CSV file.</td></tr>`
      : parsedImportRows.map(r => `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.phone)}</td><td>${escapeHtml(r.information)}</td></tr>`).join("");
    document.getElementById("import-modal").classList.add("show");
  };
  reader.readAsText(file);
  e.target.value = "";
}
async function confirmImport() {
  if (parsedImportRows.length === 0) { document.getElementById("import-modal").classList.remove("show"); return; }
  showLoading(`Importing ${parsedImportRows.length} client(s)…`);
  try {
    const res = await apiPost("importClients", { rows: parsedImportRows });
    if (!res.success) throw new Error(res.message || "Import failed.");
    document.getElementById("import-modal").classList.remove("show");
    showToast("Import complete", res.message, "success");
    parsedImportRows = [];
    await loadClients();
  } catch (err) { showToast("Import failed", err.message, "error"); }
  finally { hideLoading(); }
}
function exportClientsToCsv() {
  if (allClients.length === 0) { showToast("Nothing to export", "There are no clients to export yet.", "warning"); return; }
  const headers = ["ID", "Client Name", "Phone Number", "Information", "Date Added"];
  const rows = allClients.map(c => [c.id, c.name, c.phone, c.information, c.dateAdded]);
  const csvContent = [headers, ...rows].map(row => row.map(field => `"${String(field ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = `clients-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast("Export ready", "Your CSV file has started downloading.", "success");
}
