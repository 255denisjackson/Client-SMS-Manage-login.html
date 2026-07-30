/**
 * ============================================================
 * SMS BUSINESS PLATFORM — GOOGLE APPS SCRIPT BACKEND
 * ============================================================
 * Bind this script to a spreadsheet named "Platform Database".
 * On first request it auto-creates all required tabs, seeds the
 * permanent Super Admin account, default subscription Plans, and
 * default platform Settings.
 *
 * DEPLOY: Extensions > Apps Script > paste this file > Deploy >
 * New deployment > Web app > Execute as: Me > Who has access:
 * Anyone > copy the Web app URL into js/config.js -> CONFIG.API_URL
 * ============================================================
 */

// ------------------------------------------------------------
// CONSTANTS
// ------------------------------------------------------------
const PASSWORD_SALT = "smsp-static-salt-v1"; // demo-grade password hashing (see README Security note)
const OTP_VALIDITY_MINUTES = 15;
const SUPER_ADMIN_EMAIL = "admin@platform.com";
const SUPER_ADMIN_USERNAME = "admin";
const SUPER_ADMIN_DEFAULT_PASSWORD = "admin123";
const TRIAL_DAYS = 3; // free trial length granted to new users on registration

const USERS_SHEET = "Users";
const PAYMENTS_SHEET = "Payments";
const PLANS_SHEET = "Plans";
const SETTINGS_SHEET = "Settings";
const BROADCASTS_SHEET = "Broadcasts";

const USERS_KEYS = ["userId","fullName","businessName","email","phone","passwordHash","role","status","verified","otp","otpExpiry","sessionToken","subscriptionPlan","subscriptionStart","subscriptionExpiry","googleSheetId","gatewayUrl","gatewayDeviceId","gatewayApiKey","gatewayToken","createdDate","lastLogin"];
const USERS_HEADERS = ["User ID","Full Name","Business Name","Email","Phone","Password Hash","Role","Status","Verified","OTP","OTP Expiry","Session Token","Subscription Plan","Subscription Start","Subscription Expiry","Google Sheet ID","Gateway URL","Gateway Device ID","Gateway API Key","Gateway Token","Created Date","Last Login"];

const PAYMENTS_KEYS = ["paymentId","userId","plan","amount","transactionId","screenshotUrl","status","submittedDate","reviewedDate","reviewedBy"];
const PAYMENTS_HEADERS = ["Payment ID","User ID","Plan","Amount","Transaction ID","Screenshot URL","Status","Submitted Date","Reviewed Date","Reviewed By"];

const PLANS_KEYS = ["planName","price","durationDays","clientLimit","smsLimit","storageLimitMb"];
const PLANS_HEADERS = ["Plan Name","Price","Duration Days","Client Limit","SMS Limit","Storage Limit MB"];

const BROADCASTS_KEYS = ["broadcastId","message","date","sentBy"];
const BROADCASTS_HEADERS = ["Broadcast ID","Message","Date","Sent By"];

const CLIENTS_HEADERS = ["ID","Client Name","Phone Number","Information","Date Added"];
const SMS_HISTORY_HEADERS = ["ID","Phone","Client Name","Message","Status","Date","Time"];
const TEMPLATES_HEADERS = ["ID","Name","Message"];

// ------------------------------------------------------------
// SHEET HELPERS
// ------------------------------------------------------------
function getPlatformSpreadsheet_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function getOrCreateSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) { sheet = ss.insertSheet(name); sheet.appendRow(headers); sheet.setFrozenRows(1); }
  return sheet;
}

function getUsersSheet_() { return getOrCreateSheet_(getPlatformSpreadsheet_(), USERS_SHEET, USERS_HEADERS); }
function getPaymentsSheet_() { return getOrCreateSheet_(getPlatformSpreadsheet_(), PAYMENTS_SHEET, PAYMENTS_HEADERS); }
function getPlansSheet_() { return getOrCreateSheet_(getPlatformSpreadsheet_(), PLANS_SHEET, PLANS_HEADERS); }
function getSettingsSheet_() { return getOrCreateSheet_(getPlatformSpreadsheet_(), SETTINGS_SHEET, ["Key", "Value"]); }
function getBroadcastsSheet_() { return getOrCreateSheet_(getPlatformSpreadsheet_(), BROADCASTS_SHEET, BROADCASTS_HEADERS); }

/** Generic: reads all data rows of a sheet into an array of key-mapped objects. */
function readAllRows_(sheet, keys) {
  const data = sheet.getDataRange().getValues();
  const rows = data.slice(1).filter(r => r[0] !== "" && r[0] !== null);
  return rows.map(row => {
    const obj = {};
    keys.forEach((k, i) => obj[k] = row[i]);
    return obj;
  });
}

/** Generic: finds the 1-based sheet row index + object for the first row matching predicate. */
function findRow_(sheet, keys, predicate) {
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row[0] === "" || row[0] === null) continue;
    const obj = {};
    keys.forEach((k, j) => obj[k] = row[j]);
    if (predicate(obj)) return { rowIndex: i + 1, obj };
  }
  return null;
}

/** Generic: writes specific fields (by key name) into an existing row. */
function updateRowFields_(sheet, keys, rowIndex, fields) {
  Object.keys(fields).forEach(key => {
    const colIndex = keys.indexOf(key);
    if (colIndex >= 0) sheet.getRange(rowIndex, colIndex + 1).setValue(fields[key]);
  });
}

/** Generic: computes the next auto-increment integer ID for a sheet's first column. */
function nextId_(sheet) {
  const data = sheet.getDataRange().getValues();
  let max = 0;
  for (let i = 1; i < data.length; i++) {
    const id = parseInt(data[i][0], 10);
    if (!isNaN(id) && id > max) max = id;
  }
  return max + 1;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function nowString_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss"); }
function todayString_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"); }

// ------------------------------------------------------------
// SEEDING (Super Admin, default plans, default settings)
// ------------------------------------------------------------
function ensureSeedData_() {
  const usersSheet = getUsersSheet_();
  const existing = findRow_(usersSheet, USERS_KEYS, u => u.role === "SuperAdmin");
  if (!existing) {
    usersSheet.appendRow([
      "SA-0001", "Platform Owner", "Platform", SUPER_ADMIN_EMAIL, "",
      hashPassword_(SUPER_ADMIN_DEFAULT_PASSWORD), "SuperAdmin", "Active", true,
      "", "", "", "Unlimited", nowString_(), "2999-12-31", "", "", "", "", "",
      nowString_(), ""
    ]);
  }

  const plansSheet = getPlansSheet_();
  if (plansSheet.getDataRange().getNumRows() < 2) {
    plansSheet.appendRow(["Starter", 5000, 30, 200, 500, 50]);
    plansSheet.appendRow(["Business", 15000, 30, 1000, 3000, 250]);
    plansSheet.appendRow(["Premium", 35000, 30, 10000, 20000, 1000]);
  }

  const settingsSheet = getSettingsSheet_();
  const settingsData = settingsSheet.getDataRange().getValues();
  const settingsKeys = settingsData.slice(1).map(r => r[0]);
  const defaults = {
    companyName: "SMS Business Platform",
    logo: "",
    themeDefault: "light",
    paymentInstructionsPayTo: "Denis",
    paymentInstructionsPhone: "0622531766",
    paymentInstructionsNotes: "Send the exact plan amount via mobile money, then submit the transaction ID for approval.",
    terms: "By using this platform you agree to use it responsibly and only send SMS to recipients who have consented to receive messages from you.",
    privacy: "Client data you upload is stored in your own private Google Sheet and is never shared with other users of this platform."
  };
  Object.keys(defaults).forEach(key => {
    if (settingsKeys.indexOf(key) === -1) settingsSheet.appendRow([key, defaults[key]]);
  });
}

// ------------------------------------------------------------
// PASSWORD / TOKEN / OTP HELPERS
// ------------------------------------------------------------
function hashPassword_(password) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password + PASSWORD_SALT);
  return digest.map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, "0")).join("");
}

function generateToken_() { return Utilities.getUuid(); }

function generateOtp_() { return String(Math.floor(100000 + Math.random() * 900000)); }

function generateRandomPassword_() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 10; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

// ------------------------------------------------------------
// EMAIL (OTP + notifications) via MailApp — uses the script
// owner's Google account quota; no external SMTP required.
// ------------------------------------------------------------
function sendOtpEmail_(email, otp, purpose) {
  const subject = purpose === "reset" ? "Your password reset code" : "Verify your SMS Business Platform account";
  const body = `Your one-time verification code is: ${otp}\n\nThis code expires in ${OTP_VALIDITY_MINUTES} minutes.\n\nIf you did not request this, you can safely ignore this email.`;
  try { MailApp.sendEmail(email, subject, body); } catch (err) { /* email quota or invalid address — registration still proceeds */ }
}

// ------------------------------------------------------------
// AUTHENTICATION / AUTHORIZATION
// ------------------------------------------------------------

/**
 * Validates userId + token against the Users sheet. Returns the
 * user's row object (with rowIndex) on success, or null.
 */
function authenticate_(params) {
  const userId = params.userId;
  const token = params.token;
  if (!userId || !token) return null;

  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(userId));
  if (!found) return null;
  if (String(found.obj.sessionToken) !== String(token)) return null;
  if (found.obj.status === "Suspended") return null;

  found.obj.rowIndex = found.rowIndex;
  return found.obj;
}

function authError_() { return jsonResponse_({ success: false, code: "AUTH", message: "Your session is invalid or has expired. Please sign in again." }); }
function forbiddenError_() { return jsonResponse_({ success: false, code: "FORBIDDEN", message: "You do not have permission to perform this action." }); }

/** True if the user's subscription is currently active (Super Admin is always active). */
function isSubscriptionActive_(user) {
  if (user.role === "SuperAdmin") return true;
  if (!user.subscriptionExpiry) return false;
  const expiry = new Date(user.subscriptionExpiry);
  if (isNaN(expiry.getTime())) return false;
  return expiry.setHours(23, 59, 59, 999) >= new Date().getTime();
}

function getPlanByName_(planName) {
  const plans = readAllRows_(getPlansSheet_(), PLANS_KEYS);
  return plans.find(p => p.planName === planName) || null;
}

// ------------------------------------------------------------
// PER-USER GOOGLE SHEET (client database)
// ------------------------------------------------------------

/** Creates a brand-new Google Sheet for a user, shares it with them, and returns its ID. */
function createUserSpreadsheet_(fullName, email) {
  const ss = SpreadsheetApp.create(`Clients - ${fullName}`);
  getOrCreateSheet_(ss, "Clients", CLIENTS_HEADERS);
  getOrCreateSheet_(ss, "SMS History", SMS_HISTORY_HEADERS);
  getOrCreateSheet_(ss, "Templates", TEMPLATES_HEADERS);
  // Remove the default "Sheet1" tab created automatically by SpreadsheetApp.create
  const defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet) ss.deleteSheet(defaultSheet);

  try { DriveApp.getFileById(ss.getId()).addEditor(email); } catch (err) { /* sharing can fail for invalid/unreachable emails; sheet still exists */ }

  return ss.getId();
}

function getUserSpreadsheet_(user) { return SpreadsheetApp.openById(user.googleSheetId); }
function getUserClientsSheet_(user) { return getOrCreateSheet_(getUserSpreadsheet_(user), "Clients", CLIENTS_HEADERS); }
function getUserSmsHistorySheet_(user) { return getOrCreateSheet_(getUserSpreadsheet_(user), "SMS History", SMS_HISTORY_HEADERS); }
function getUserTemplatesSheet_(user) { return getOrCreateSheet_(getUserSpreadsheet_(user), "Templates", TEMPLATES_HEADERS); }

function isValidPhone_(phone) { return /^\+?[0-9]{7,15}$/.test(String(phone).replace(/[\s-]/g, "")); }

// ------------------------------------------------------------
// ENTRY POINTS
// ------------------------------------------------------------
function doGet(e) {
  try {
    ensureSeedData_();
    const action = e.parameter.action;
    const publicActions = ["getPlatformSettings", "getPlans"];

    if (publicActions.indexOf(action) === -1) {
      const user = authenticate_(e.parameter);
      if (!user) return authError_();
      return routeGet_(action, e.parameter, user);
    }
    return routeGet_(action, e.parameter, null);
  } catch (err) {
    return jsonResponse_({ success: false, message: "Server error: " + err.message });
  }
}

function doPost(e) {
  try {
    ensureSeedData_();
    let body = {};
    if (e.postData && e.postData.contents) body = JSON.parse(e.postData.contents);
    const action = e.parameter.action || body.action;
    const publicActions = ["register", "verifyOtp", "resendOtp", "login", "forgotPassword", "resetPassword"];

    if (publicActions.indexOf(action) === -1) {
      const user = authenticate_(body);
      if (!user) return authError_();
      return routePost_(action, body, user);
    }
    return routePost_(action, body, null);
  } catch (err) {
    return jsonResponse_({ success: false, message: "Server error: " + err.message });
  }
}

function routeGet_(action, params, user) {
  switch (action) {
    case "getPlatformSettings": return jsonResponse_(getPlatformSettings_());
    case "getPlans": return jsonResponse_({ success: true, plans: readAllRows_(getPlansSheet_(), PLANS_KEYS) });
    case "getProfile": return jsonResponse_({ success: true, profile: sanitizeUser_(user) });
    case "getClients": return jsonResponse_(getClients_(user));
    case "getTemplates": return jsonResponse_(getTemplates_(user));
    case "getSmsHistory": return jsonResponse_(getSmsHistory_(user));
    case "getGatewaySettings": return jsonResponse_(getGatewaySettings_(user));
    case "getSubscription": return jsonResponse_(getSubscription_(user));
    case "canSendSms": return jsonResponse_(canSendSms_(user, parseInt(params.count || "1", 10)));
    case "getDashboardStats": return jsonResponse_(getDashboardStats_(user));
    case "getReports": return jsonResponse_(getReports_(user));
    case "getMyPayments": return jsonResponse_(getMyPayments_(user));
    case "getBroadcasts": return jsonResponse_(getLatestBroadcast_());

    // Super Admin only
    case "adminGetStats": return requireSuperAdmin_(user) || jsonResponse_(adminGetStats_());
    case "adminSearchUsers": return requireSuperAdmin_(user) || jsonResponse_(adminSearchUsers_(params.query || ""));
    case "adminGetPendingPayments": return requireSuperAdmin_(user) || jsonResponse_(adminGetPayments_("Pending"));
    case "adminGetAllPayments": return requireSuperAdmin_(user) || jsonResponse_(adminGetPayments_(null));
    case "adminGetUserSmsHistory": return requireSuperAdmin_(user) || jsonResponse_(adminGetUserSmsHistory_(params.targetUserId));
    case "adminGetUserSheetUrl": return requireSuperAdmin_(user) || jsonResponse_(adminGetUserSheetUrl_(params.targetUserId));
    case "adminGetReports": return requireSuperAdmin_(user) || jsonResponse_(adminGetReports_());

    default: return jsonResponse_({ success: false, message: "Unknown GET action: " + action });
  }
}

function routePost_(action, body, user) {
  switch (action) {
    case "register": return jsonResponse_(register_(body));
    case "verifyOtp": return jsonResponse_(verifyOtp_(body));
    case "resendOtp": return jsonResponse_(resendOtp_(body));
    case "login": return jsonResponse_(login_(body));
    case "forgotPassword": return jsonResponse_(forgotPassword_(body));
    case "resetPassword": return jsonResponse_(resetPassword_(body));

    case "logout": return jsonResponse_(logout_(user));
    case "addClient": return jsonResponse_(addClient_(user, body));
    case "updateClient": return jsonResponse_(updateClient_(user, body));
    case "deleteClient": return jsonResponse_(deleteClient_(user, body));
    case "bulkDeleteClients": return jsonResponse_(bulkDeleteClients_(user, body));
    case "importClients": return jsonResponse_(importClients_(user, body));
    case "addTemplate": return jsonResponse_(addTemplate_(user, body));
    case "updateTemplate": return jsonResponse_(updateTemplate_(user, body));
    case "deleteTemplate": return jsonResponse_(deleteTemplate_(user, body));
    case "logSms": return jsonResponse_(logSms_(user, body));
    case "updateGatewaySettings": return jsonResponse_(updateGatewaySettings_(user, body));
    case "submitPayment": return jsonResponse_(submitPayment_(user, body));
    case "updateProfile": return jsonResponse_(updateProfile_(user, body));
    case "changePassword": return jsonResponse_(changePassword_(user, body));

    // Super Admin only
    case "adminSuspendUser": return requireSuperAdmin_(user) || jsonResponse_(adminSetUserStatus_(body.targetUserId, "Suspended"));
    case "adminActivateUser": return requireSuperAdmin_(user) || jsonResponse_(adminSetUserStatus_(body.targetUserId, "Active"));
    case "adminDeleteUser": return requireSuperAdmin_(user) || jsonResponse_(adminDeleteUser_(body.targetUserId));
    case "adminResetPassword": return requireSuperAdmin_(user) || jsonResponse_(adminResetPassword_(body.targetUserId));
    case "adminChangeUserPlan": return requireSuperAdmin_(user) || jsonResponse_(adminChangeUserPlan_(body));
    case "adminApprovePayment": return requireSuperAdmin_(user) || jsonResponse_(adminReviewPayment_(body.paymentId, "Approved", user));
    case "adminRejectPayment": return requireSuperAdmin_(user) || jsonResponse_(adminReviewPayment_(body.paymentId, "Rejected", user));
    case "adminBroadcastMessage": return requireSuperAdmin_(user) || jsonResponse_(adminBroadcastMessage_(body, user));
    case "adminUpdatePlatformSettings": return requireSuperAdmin_(user) || jsonResponse_(adminUpdatePlatformSettings_(body));

    default: return jsonResponse_({ success: false, message: "Unknown POST action: " + action });
  }
}

/** Returns a forbidden response object if the user is not SuperAdmin, otherwise null (falsy) to continue. */
function requireSuperAdmin_(user) { return user.role === "SuperAdmin" ? null : forbiddenError_(); }

function sanitizeUser_(user) {
  return {
    userId: user.userId, fullName: user.fullName, businessName: user.businessName, email: user.email,
    phone: user.phone, role: user.role, status: user.status, verified: user.verified,
    subscriptionPlan: user.subscriptionPlan, subscriptionStart: user.subscriptionStart, subscriptionExpiry: user.subscriptionExpiry,
    createdDate: user.createdDate, lastLogin: user.lastLogin
  };
}

// ------------------------------------------------------------
// AUTH ACTIONS
// ------------------------------------------------------------
function register_(body) {
  const fullName = (body.fullName || "").trim();
  const businessName = (body.businessName || "").trim();
  const phone = (body.phone || "").trim();
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";
  const confirmPassword = body.confirmPassword || "";
  const country = (body.country || "").trim();
  const timezone = (body.timezone || "").trim();

  if (!fullName || !businessName || !phone || !email || !password) {
    return { success: false, message: "All fields are required." };
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return { success: false, message: "Please enter a valid email address." };
  if (password.length < 6) return { success: false, message: "Password must be at least 6 characters." };
  if (password !== confirmPassword) return { success: false, message: "Passwords do not match." };

  const usersSheet = getUsersSheet_();
  const existing = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);
  if (existing) return { success: false, message: "An account with this email already exists." };

  const userId = "U-" + String(nextId_(usersSheet)).padStart(5, "0");
  const googleSheetId = createUserSpreadsheet_(fullName, email);
  const otp = generateOtp_();
  const otpExpiry = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60000).toISOString();
  const trialExpiry = Utilities.formatDate(new Date(Date.now() + TRIAL_DAYS * 86400000), Session.getScriptTimeZone(), "yyyy-MM-dd");

  usersSheet.appendRow([
    userId, fullName, businessName, email, phone, hashPassword_(password), "User", "Active", false,
    otp, otpExpiry, "", "Starter (Trial)", todayString_(), trialExpiry, googleSheetId, "", "", "", "",
    nowString_(), ""
  ]);

  sendOtpEmail_(email, otp, "verify");

  return { success: true, message: "Registration successful. Please check your email for a verification code.", userId };
}

function verifyOtp_(body) {
  const email = (body.email || "").trim().toLowerCase();
  const otp = (body.otp || "").trim();
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);
  if (!found) return { success: false, message: "Account not found." };
  if (found.obj.verified === true) return { success: false, message: "This account is already verified." };
  if (String(found.obj.otp) !== otp) return { success: false, message: "Incorrect verification code." };
  if (new Date(found.obj.otpExpiry).getTime() < Date.now()) return { success: false, message: "This code has expired. Please request a new one." };

  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { verified: true, otp: "", otpExpiry: "" });
  return { success: true, message: "Email verified successfully. You can now sign in." };
}

function resendOtp_(body) {
  const email = (body.email || "").trim().toLowerCase();
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);
  if (!found) return { success: false, message: "Account not found." };
  if (found.obj.verified === true) return { success: false, message: "This account is already verified." };

  const otp = generateOtp_();
  const otpExpiry = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60000).toISOString();
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { otp, otpExpiry });
  sendOtpEmail_(email, otp, "verify");
  return { success: true, message: "A new verification code has been sent to your email." };
}

function login_(body) {
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);

  if (!found) return { success: false, message: "Incorrect email or password." };
  if (found.obj.passwordHash !== hashPassword_(password)) return { success: false, message: "Incorrect email or password." };
  if (found.obj.role !== "SuperAdmin" && found.obj.verified !== true) return { success: false, message: "Please verify your email before logging in." };
  if (found.obj.status === "Suspended") return { success: false, message: "Your account has been suspended. Please contact the platform administrator." };

  const token = generateToken_();
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { sessionToken: token, lastLogin: nowString_() });

  return {
    success: true,
    message: "Login successful.",
    session: {
      userId: found.obj.userId, token, role: found.obj.role,
      fullName: found.obj.fullName, email: found.obj.email, businessName: found.obj.businessName
    }
  };
}

function logout_(user) {
  const usersSheet = getUsersSheet_();
  updateRowFields_(usersSheet, USERS_KEYS, user.rowIndex, { sessionToken: "" });
  return { success: true, message: "Logged out." };
}

function forgotPassword_(body) {
  const email = (body.email || "").trim().toLowerCase();
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);
  if (!found) return { success: false, message: "No account found with that email." };

  const otp = generateOtp_();
  const otpExpiry = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60000).toISOString();
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { otp, otpExpiry });
  sendOtpEmail_(email, otp, "reset");
  return { success: true, message: "A password reset code has been sent to your email." };
}

function resetPassword_(body) {
  const email = (body.email || "").trim().toLowerCase();
  const otp = (body.otp || "").trim();
  const newPassword = body.newPassword || "";
  if (newPassword.length < 6) return { success: false, message: "New password must be at least 6 characters." };

  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.email).toLowerCase() === email);
  if (!found) return { success: false, message: "Account not found." };
  if (String(found.obj.otp) !== otp) return { success: false, message: "Incorrect reset code." };
  if (new Date(found.obj.otpExpiry).getTime() < Date.now()) return { success: false, message: "This code has expired. Please request a new one." };

  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { passwordHash: hashPassword_(newPassword), otp: "", otpExpiry: "" });
  return { success: true, message: "Password reset successfully. You can now sign in." };
}

function updateProfile_(user, body) {
  const fields = {};
  if (body.fullName !== undefined) fields.fullName = String(body.fullName).trim();
  if (body.businessName !== undefined) fields.businessName = String(body.businessName).trim();
  if (body.phone !== undefined) fields.phone = String(body.phone).trim();
  updateRowFields_(getUsersSheet_(), USERS_KEYS, user.rowIndex, fields);
  return { success: true, message: "Profile updated." };
}

function changePassword_(user, body) {
  const currentPassword = body.currentPassword || "";
  const newPassword = body.newPassword || "";
  if (hashPassword_(currentPassword) !== user.passwordHash) return { success: false, message: "Current password is incorrect." };
  if (newPassword.length < 6) return { success: false, message: "New password must be at least 6 characters." };
  updateRowFields_(getUsersSheet_(), USERS_KEYS, user.rowIndex, { passwordHash: hashPassword_(newPassword) });
  return { success: true, message: "Password changed successfully." };
}

// ------------------------------------------------------------
// PLATFORM SETTINGS
// ------------------------------------------------------------
function getPlatformSettings_() {
  const sheet = getSettingsSheet_();
  const data = sheet.getDataRange().getValues();
  const settings = {};
  for (let i = 1; i < data.length; i++) if (data[i][0]) settings[data[i][0]] = data[i][1];
  return { success: true, settings };
}

function adminUpdatePlatformSettings_(body) {
  const sheet = getSettingsSheet_();
  const data = sheet.getDataRange().getValues();
  const keys = data.slice(1).map(r => r[0]);
  Object.keys(body).forEach(key => {
    if (key === "action" || key === "userId" || key === "token") return;
    const idx = keys.indexOf(key);
    if (idx >= 0) sheet.getRange(idx + 2, 2).setValue(body[key]);
    else { sheet.appendRow([key, body[key]]); keys.push(key); }
  });
  return { success: true, message: "Platform settings updated." };
}

// ------------------------------------------------------------
// CLIENT CRUD (scoped to the authenticated user's own sheet)
// ------------------------------------------------------------
function getClients_(user) {
  const sheet = getUserClientsSheet_(user);
  const rows = readAllRows_(sheet, ["id", "name", "phone", "information", "dateAdded"]);
  return { success: true, clients: rows };
}

function addClient_(user, body) {
  if (!isSubscriptionActive_(user)) return { success: false, message: "Your subscription has expired. Please renew to add more clients." };

  const name = (body.name || "").trim();
  const phone = (body.phone || "").trim();
  const information = (body.information || "").trim();
  if (!name || !phone) return { success: false, message: "Client name and phone number are required." };
  if (!isValidPhone_(phone)) return { success: false, message: "Invalid phone number format." };

  const sheet = getUserClientsSheet_(user);

  const plan = getPlanByName_(String(user.subscriptionPlan).replace(" (Trial)", ""));
  if (plan) {
    const currentCount = readAllRows_(sheet, ["id"]).length;
    if (currentCount >= plan.clientLimit) return { success: false, message: `Your ${user.subscriptionPlan} plan allows a maximum of ${plan.clientLimit} clients. Please upgrade to add more.` };
  }

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) if (String(data[i][2]).trim() === phone) return { success: false, message: "A client with this phone number already exists." };

  const id = nextId_(sheet);
  sheet.appendRow([id, name, phone, information, todayString_()]);
  return { success: true, message: "Client added successfully." };
}

function updateClient_(user, body) {
  const sheet = getUserClientsSheet_(user);
  const found = findRow_(sheet, ["id", "name", "phone", "information", "dateAdded"], c => String(c.id) === String(body.id));
  if (!found) return { success: false, message: "Client not found." };
  const fields = {};
  if (body.name !== undefined) fields.name = body.name;
  if (body.phone !== undefined) fields.phone = body.phone;
  if (body.information !== undefined) fields.information = body.information;
  updateRowFields_(sheet, ["id", "name", "phone", "information", "dateAdded"], found.rowIndex, fields);
  return { success: true, message: "Client updated successfully." };
}

function deleteClient_(user, body) {
  const sheet = getUserClientsSheet_(user);
  const found = findRow_(sheet, ["id"], c => String(c.id) === String(body.id));
  if (!found) return { success: false, message: "Client not found." };
  sheet.deleteRow(found.rowIndex);
  return { success: true, message: "Client deleted successfully." };
}

function bulkDeleteClients_(user, body) {
  const ids = (body.ids || []).map(String);
  if (ids.length === 0) return { success: false, message: "No clients selected." };
  const sheet = getUserClientsSheet_(user);
  const data = sheet.getDataRange().getValues();
  let deleted = 0;
  for (let i = data.length - 1; i >= 1; i--) {
    if (ids.indexOf(String(data[i][0])) !== -1) { sheet.deleteRow(i + 1); deleted++; }
  }
  return { success: true, message: `Deleted ${deleted} client(s).` };
}

function importClients_(user, body) {
  if (!isSubscriptionActive_(user)) return { success: false, message: "Your subscription has expired. Please renew before importing clients." };

  const rows = body.rows || [];
  const sheet = getUserClientsSheet_(user);
  const data = sheet.getDataRange().getValues();
  const existingPhones = new Set(data.slice(1).map(r => String(r[2]).trim()));
  let nextIdVal = nextId_(sheet);
  let imported = 0, skipped = 0;
  const newRows = [];

  rows.forEach(row => {
    const name = (row.name || "").trim();
    const phone = (row.phone || "").trim();
    const information = (row.information || "").trim();
    if (!name || !phone || !isValidPhone_(phone) || existingPhones.has(phone)) { skipped++; return; }
    existingPhones.add(phone);
    newRows.push([nextIdVal, name, phone, information, todayString_()]);
    nextIdVal++; imported++;
  });

  if (newRows.length > 0) sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, CLIENTS_HEADERS.length).setValues(newRows);
  return { success: true, message: `Imported ${imported} client(s), skipped ${skipped}.`, imported, skipped };
}

// ------------------------------------------------------------
// MESSAGE TEMPLATES
// ------------------------------------------------------------
function getTemplates_(user) { return { success: true, templates: readAllRows_(getUserTemplatesSheet_(user), ["id", "name", "message"]) }; }

function addTemplate_(user, body) {
  const name = (body.name || "").trim();
  const message = (body.message || "").trim();
  if (!name || !message) return { success: false, message: "Template name and message are required." };
  const sheet = getUserTemplatesSheet_(user);
  const id = nextId_(sheet);
  sheet.appendRow([id, name, message]);
  return { success: true, message: "Template saved." };
}

function updateTemplate_(user, body) {
  const sheet = getUserTemplatesSheet_(user);
  const found = findRow_(sheet, ["id", "name", "message"], t => String(t.id) === String(body.id));
  if (!found) return { success: false, message: "Template not found." };
  updateRowFields_(sheet, ["id", "name", "message"], found.rowIndex, { name: body.name, message: body.message });
  return { success: true, message: "Template updated." };
}

function deleteTemplate_(user, body) {
  const sheet = getUserTemplatesSheet_(user);
  const found = findRow_(sheet, ["id"], t => String(t.id) === String(body.id));
  if (!found) return { success: false, message: "Template not found." };
  sheet.deleteRow(found.rowIndex);
  return { success: true, message: "Template deleted." };
}

// ------------------------------------------------------------
// SMS HISTORY / LOGGING
// ------------------------------------------------------------
function logSms_(user, body) {
  const sheet = getUserSmsHistorySheet_(user);
  const id = nextId_(sheet);
  sheet.appendRow([id, body.phone || "", body.clientName || "", body.message || "", body.status || "Unknown", todayString_(), Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "HH:mm:ss")]);
  return { success: true, message: "SMS history recorded." };
}

function getSmsHistory_(user) { return { success: true, history: readAllRows_(getUserSmsHistorySheet_(user), ["id", "phone", "clientName", "message", "status", "date", "time"]) }; }

/** Checks whether the user may send `count` more SMS this calendar month under their plan. */
function canSendSms_(user, count) {
  if (!isSubscriptionActive_(user)) return { success: true, allowed: false, remaining: 0, message: "Your subscription has expired." };
  if (user.role === "SuperAdmin") return { success: true, allowed: true, remaining: Infinity };

  const plan = getPlanByName_(String(user.subscriptionPlan).replace(" (Trial)", ""));
  if (!plan) return { success: true, allowed: true, remaining: Infinity };

  const thisMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");
  const history = readAllRows_(getUserSmsHistorySheet_(user), ["id", "phone", "clientName", "message", "status", "date", "time"]);
  const sentThisMonth = history.filter(h => String(h.date).startsWith(thisMonth) && (h.status === "Sent" || h.status === "Success")).length;
  const remaining = plan.smsLimit - sentThisMonth;

  return { success: true, allowed: remaining >= count, remaining: Math.max(0, remaining) };
}

// ------------------------------------------------------------
// GATEWAY SETTINGS
// ------------------------------------------------------------
function getGatewaySettings_(user) {
  return { success: true, gateway: { url: user.gatewayUrl || "", deviceId: user.gatewayDeviceId || "", apiKey: user.gatewayApiKey || "", token: user.gatewayToken || "" } };
}

function updateGatewaySettings_(user, body) {
  const fields = {
    gatewayUrl: (body.url || "").trim(),
    gatewayDeviceId: (body.deviceId || "").trim(),
    gatewayApiKey: (body.apiKey || "").trim(),
    gatewayToken: (body.token || "").trim()
  };
  updateRowFields_(getUsersSheet_(), USERS_KEYS, user.rowIndex, fields);
  return { success: true, message: "Gateway settings saved." };
}

// ------------------------------------------------------------
// SUBSCRIPTION / PAYMENTS
// ------------------------------------------------------------
function getSubscription_(user) {
  const plan = getPlanByName_(String(user.subscriptionPlan).replace(" (Trial)", ""));
  return {
    success: true,
    subscription: {
      plan: user.subscriptionPlan, start: user.subscriptionStart, expiry: user.subscriptionExpiry,
      active: isSubscriptionActive_(user), daysRemaining: daysBetween_(user.subscriptionExpiry),
      limits: plan || null
    }
  };
}

function daysBetween_(dateStr) {
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return 0;
  return Math.ceil((target.setHours(23, 59, 59, 999) - Date.now()) / 86400000);
}

function submitPayment_(user, body) {
  const plan = (body.plan || "").trim();
  const amount = parseFloat(body.amount || "0");
  const transactionId = (body.transactionId || "").trim();
  const screenshotBase64 = body.screenshotBase64 || "";

  if (!plan || !amount || !transactionId) return { success: false, message: "Plan, amount and transaction ID are required." };

  let screenshotUrl = "";
  if (screenshotBase64) {
    try {
      const matches = screenshotBase64.match(/^data:(image\/\w+);base64,(.+)$/);
      if (matches) {
        const blob = Utilities.newBlob(Utilities.base64Decode(matches[2]), matches[1], `payment-${user.userId}-${Date.now()}.png`);
        const file = DriveApp.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        screenshotUrl = file.getUrl();
      }
    } catch (err) { /* screenshot upload failure should not block payment submission */ }
  }

  const paymentsSheet = getPaymentsSheet_();
  const paymentId = "PAY-" + String(nextId_(paymentsSheet)).padStart(5, "0");
  paymentsSheet.appendRow([paymentId, user.userId, plan, amount, transactionId, screenshotUrl, "Pending", nowString_(), "", ""]);

  return { success: true, message: "Payment submitted. It will be reviewed by the platform administrator shortly." };
}

function getMyPayments_(user) {
  const all = readAllRows_(getPaymentsSheet_(), PAYMENTS_KEYS);
  return { success: true, payments: all.filter(p => String(p.userId) === String(user.userId)) };
}

// ------------------------------------------------------------
// DASHBOARD / REPORTS (per user)
// ------------------------------------------------------------
function getDashboardStats_(user) {
  const clients = readAllRows_(getUserClientsSheet_(user), ["id", "name", "phone", "information", "dateAdded"]);
  const history = readAllRows_(getUserSmsHistorySheet_(user), ["id", "phone", "clientName", "message", "status", "date", "time"]);
  const today = todayString_();
  const thisMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");

  const totalClients = clients.length;
  const smsToday = history.filter(h => h.date === today && (h.status === "Sent" || h.status === "Success")).length;
  const smsThisMonth = history.filter(h => String(h.date).startsWith(thisMonth) && (h.status === "Sent" || h.status === "Success")).length;
  const recentClients = clients.slice().sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded)).slice(0, 5);

  return {
    success: true,
    stats: {
      totalClients, smsToday, smsThisMonth, recentClients,
      subscription: { plan: user.subscriptionPlan, expiry: user.subscriptionExpiry, active: isSubscriptionActive_(user), daysRemaining: daysBetween_(user.subscriptionExpiry) }
    }
  };
}

function getReports_(user) {
  const history = readAllRows_(getUserSmsHistorySheet_(user), ["id", "phone", "clientName", "message", "status", "date", "time"]);
  const clients = readAllRows_(getUserClientsSheet_(user), ["id", "name", "phone", "information", "dateAdded"]);

  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dStr = Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
    trend.push({ date: dStr, count: history.filter(h => h.date === dStr && (h.status === "Sent" || h.status === "Success")).length });
  }

  const sentCount = history.filter(h => h.status === "Sent" || h.status === "Success").length;
  const failedCount = history.filter(h => h.status === "Failed").length;

  return { success: true, reports: { totalClients: clients.length, trend, sentCount, failedCount } };
}

function getLatestBroadcast_() {
  const all = readAllRows_(getBroadcastsSheet_(), BROADCASTS_KEYS);
  if (all.length === 0) return { success: true, broadcast: null };
  const latest = all.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  return { success: true, broadcast: latest };
}

// ------------------------------------------------------------
// SUPER ADMIN ACTIONS
// ------------------------------------------------------------
function adminGetStats_() {
  const users = readAllRows_(getUsersSheet_(), USERS_KEYS).filter(u => u.role !== "SuperAdmin");
  const payments = readAllRows_(getPaymentsSheet_(), PAYMENTS_KEYS);
  const thisMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");

  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.status === "Active" && isSubscriptionActive_(u)).length;
  const expiredUsers = users.filter(u => !isSubscriptionActive_(u)).length;
  const pendingPayments = payments.filter(p => p.status === "Pending").length;
  const monthlyRevenue = payments.filter(p => p.status === "Approved" && String(p.reviewedDate).startsWith(thisMonth)).reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

  return { success: true, stats: { totalUsers, activeUsers, expiredUsers, pendingPayments, monthlyRevenue } };
}

function adminSearchUsers_(query) {
  const q = String(query).toLowerCase().trim();
  const users = readAllRows_(getUsersSheet_(), USERS_KEYS).filter(u => u.role !== "SuperAdmin");
  const filtered = q ? users.filter(u => String(u.fullName).toLowerCase().includes(q) || String(u.email).toLowerCase().includes(q) || String(u.businessName).toLowerCase().includes(q)) : users;
  const sanitized = filtered.map(u => ({
    userId: u.userId, fullName: u.fullName, businessName: u.businessName, email: u.email, phone: u.phone,
    status: u.status, verified: u.verified, subscriptionPlan: u.subscriptionPlan, subscriptionExpiry: u.subscriptionExpiry,
    active: isSubscriptionActive_(u), createdDate: u.createdDate, lastLogin: u.lastLogin
  }));
  return { success: true, users: sanitized };
}

function adminSetUserStatus_(targetUserId, status) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(targetUserId));
  if (!found) return { success: false, message: "User not found." };
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { status, sessionToken: "" });
  return { success: true, message: `User ${status.toLowerCase()} successfully.` };
}

function adminDeleteUser_(targetUserId) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(targetUserId));
  if (!found) return { success: false, message: "User not found." };
  try { if (found.obj.googleSheetId) DriveApp.getFileById(found.obj.googleSheetId).setTrashed(true); } catch (err) { /* sheet may already be removed */ }
  usersSheet.deleteRow(found.rowIndex);
  return { success: true, message: "User deleted." };
}

function adminResetPassword_(targetUserId) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(targetUserId));
  if (!found) return { success: false, message: "User not found." };
  const newPassword = generateRandomPassword_();
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { passwordHash: hashPassword_(newPassword), sessionToken: "" });
  try { MailApp.sendEmail(found.obj.email, "Your password has been reset", `Your new temporary password is: ${newPassword}\n\nPlease sign in and change it immediately from Settings.`); } catch (err) { /* ignore */ }
  return { success: true, message: "Password reset. The new password has been emailed to the user.", newPassword };
}

function adminChangeUserPlan_(body) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(body.targetUserId));
  if (!found) return { success: false, message: "User not found." };
  const plan = getPlanByName_(body.plan);
  if (!plan) return { success: false, message: "Unknown plan." };

  const start = todayString_();
  const expiry = Utilities.formatDate(new Date(Date.now() + plan.durationDays * 86400000), Session.getScriptTimeZone(), "yyyy-MM-dd");
  updateRowFields_(usersSheet, USERS_KEYS, found.rowIndex, { subscriptionPlan: plan.planName, subscriptionStart: start, subscriptionExpiry: expiry, status: "Active" });
  return { success: true, message: `User moved to the ${plan.planName} plan.` };
}

function adminGetPayments_(statusFilter) {
  const all = readAllRows_(getPaymentsSheet_(), PAYMENTS_KEYS);
  const users = readAllRows_(getUsersSheet_(), USERS_KEYS);
  const filtered = statusFilter ? all.filter(p => p.status === statusFilter) : all;
  const withUserInfo = filtered.map(p => {
    const u = users.find(u => String(u.userId) === String(p.userId));
    return { ...p, userFullName: u ? u.fullName : "Unknown", userEmail: u ? u.email : "" };
  });
  return { success: true, payments: withUserInfo.sort((a, b) => new Date(b.submittedDate) - new Date(a.submittedDate)) };
}

function adminReviewPayment_(paymentId, newStatus, adminUser) {
  const paymentsSheet = getPaymentsSheet_();
  const found = findRow_(paymentsSheet, PAYMENTS_KEYS, p => String(p.paymentId) === String(paymentId));
  if (!found) return { success: false, message: "Payment not found." };
  if (found.obj.status !== "Pending") return { success: false, message: "This payment has already been reviewed." };

  updateRowFields_(paymentsSheet, PAYMENTS_KEYS, found.rowIndex, { status: newStatus, reviewedDate: nowString_(), reviewedBy: adminUser.email });

  if (newStatus === "Approved") {
    const usersSheet = getUsersSheet_();
    const userFound = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(found.obj.userId));
    const plan = getPlanByName_(found.obj.plan);
    if (userFound && plan) {
      const start = todayString_();
      const expiry = Utilities.formatDate(new Date(Date.now() + plan.durationDays * 86400000), Session.getScriptTimeZone(), "yyyy-MM-dd");
      updateRowFields_(usersSheet, USERS_KEYS, userFound.rowIndex, { subscriptionPlan: plan.planName, subscriptionStart: start, subscriptionExpiry: expiry, status: "Active" });
    }
  }

  return { success: true, message: `Payment ${newStatus.toLowerCase()}.` };
}

function adminGetUserSmsHistory_(targetUserId) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(targetUserId));
  if (!found) return { success: false, message: "User not found." };
  return { success: true, history: readAllRows_(getUserSmsHistorySheet_(found.obj), ["id", "phone", "clientName", "message", "status", "date", "time"]) };
}

function adminGetUserSheetUrl_(targetUserId) {
  const usersSheet = getUsersSheet_();
  const found = findRow_(usersSheet, USERS_KEYS, u => String(u.userId) === String(targetUserId));
  if (!found) return { success: false, message: "User not found." };
  if (!found.obj.googleSheetId) return { success: false, message: "This user has no Google Sheet on record." };
  return { success: true, url: `https://docs.google.com/spreadsheets/d/${found.obj.googleSheetId}/edit` };
}

function adminBroadcastMessage_(body, adminUser) {
  const message = (body.message || "").trim();
  if (!message) return { success: false, message: "Broadcast message cannot be empty." };
  const sheet = getBroadcastsSheet_();
  const id = "BC-" + String(nextId_(sheet)).padStart(5, "0");
  sheet.appendRow([id, message, nowString_(), adminUser.email]);
  return { success: true, message: "Broadcast sent to all users." };
}

function adminGetReports_() {
  const users = readAllRows_(getUsersSheet_(), USERS_KEYS).filter(u => u.role !== "SuperAdmin");
  const payments = readAllRows_(getPaymentsSheet_(), PAYMENTS_KEYS).filter(p => p.status === "Approved");

  const newUsersTrend = [];
  const revenueTrend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dStr = Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
    newUsersTrend.push({ date: dStr, count: users.filter(u => String(u.createdDate).startsWith(dStr)).length });
    revenueTrend.push({ date: dStr, amount: payments.filter(p => String(p.reviewedDate).startsWith(dStr)).reduce((s, p) => s + parseFloat(p.amount || 0), 0) });
  }

  return { success: true, reports: { newUsersTrend, revenueTrend, totalUsers: users.length, totalRevenue: payments.reduce((s, p) => s + parseFloat(p.amount || 0), 0) } };
}
