/* ============================================================
   CLIENT SMS MANAGEMENT SYSTEM — STYLESHEET
   Design language: "Signal" — a nod to phone signal bars, since
   every action in this app eventually becomes an SMS leaving a
   SIM card. The bar motif reappears in the logo mark, the nav
   active-state indicator and the sending progress bar.
   ============================================================ */

@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

:root{
  /* ---- Light theme tokens ---- */
  --bg: #F3F6F7;
  --surface: #FFFFFF;
  --surface-2: #F8FAFB;
  --text: #14232A;
  --text-muted: #5C7078;
  --border: #E2E9EB;
  --sidebar-bg: #0F2027;
  --sidebar-text: #B9CBD1;
  --sidebar-text-active: #FFFFFF;

  --accent: #17A398;
  --accent-dark: #0E7A72;
  --accent-soft: rgba(23,163,152,0.12);
  --warning: #F0A93B;
  --warning-soft: rgba(240,169,59,0.14);
  --danger: #E5534B;
  --danger-soft: rgba(229,83,75,0.12);
  --success: #2FAE6B;
  --success-soft: rgba(47,174,107,0.13);

  --font-display: 'Sora', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 18px;
  --shadow-sm: 0 1px 2px rgba(15,32,39,0.06), 0 1px 1px rgba(15,32,39,0.04);
  --shadow-md: 0 8px 24px rgba(15,32,39,0.08);
  --shadow-lg: 0 20px 48px rgba(15,32,39,0.16);

  --sidebar-w: 258px;
  --topbar-h: 68px;
}

[data-theme="dark"]{
  --bg: #0B161B;
  --surface: #101E24;
  --surface-2: #0D1A20;
  --text: #E7F0F1;
  --text-muted: #8FA6AC;
  --border: #1D2E34;
  --sidebar-bg: #081116;
  --sidebar-text: #7F9BA2;
  --sidebar-text-active: #FFFFFF;
  --accent-soft: rgba(23,163,152,0.18);
  --warning-soft: rgba(240,169,59,0.16);
  --danger-soft: rgba(229,83,75,0.16);
  --success-soft: rgba(47,174,107,0.16);
  --shadow-md: 0 8px 24px rgba(0,0,0,0.35);
  --shadow-lg: 0 20px 48px rgba(0,0,0,0.5);
}

*, *::before, *::after{ box-sizing: border-box; }
html, body{ height: 100%; }
body{
  margin:0;
  font-family: var(--font-body);
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
  transition: background .2s ease, color .2s ease;
}
h1,h2,h3,h4,h5{ font-family: var(--font-display); margin:0; color: var(--text); }
a{ color: inherit; text-decoration:none; }
button{ font-family: var(--font-body); cursor:pointer; }
input, select, textarea{ font-family: var(--font-body); }
::selection{ background: var(--accent-soft); }

/* Respect reduced motion */
@media (prefers-reduced-motion: reduce){
  *{ animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }
}

/* ---------------------------------------------------------
   SIGNAL MARK (logo) — three bars of ascending height, the
   signature element referenced throughout the app.
--------------------------------------------------------- */
.signal-mark{ display:inline-flex; align-items:flex-end; gap:3px; height: 22px; }
.signal-mark span{
  width:5px; background: var(--accent); border-radius:2px;
  display:block;
}
.signal-mark span:nth-child(1){ height:8px; }
.signal-mark span:nth-child(2){ height:14px; }
.signal-mark span:nth-child(3){ height:20px; }
.signal-mark.pulse span{ animation: signalPulse 1.2s ease-in-out infinite; }
.signal-mark.pulse span:nth-child(2){ animation-delay:.15s; }
.signal-mark.pulse span:nth-child(3){ animation-delay:.3s; }
@keyframes signalPulse{
  0%, 100%{ opacity:.35; transform: scaleY(.7); }
  50%{ opacity:1; transform: scaleY(1); }
}

/* ---------------------------------------------------------
   LOGIN PAGE
--------------------------------------------------------- */
.login-shell{
  min-height:100vh; display:flex; align-items:center; justify-content:center;
  background:
    radial-gradient(circle at 15% 20%, rgba(23,163,152,0.16), transparent 45%),
    radial-gradient(circle at 85% 80%, rgba(23,163,152,0.10), transparent 40%),
    var(--sidebar-bg);
  padding: 24px;
}
.login-card{
  width:100%; max-width: 400px; background: var(--surface);
  border-radius: var(--radius-lg); box-shadow: var(--shadow-lg);
  padding: 40px 36px; animation: rise .5s ease both;
}
@keyframes rise{ from{ opacity:0; transform: translateY(16px);} to{ opacity:1; transform:none; } }
.login-brand{ display:flex; align-items:center; gap:10px; margin-bottom: 28px; }
.login-brand .signal-mark span{ height: 24px; }
.login-brand .signal-mark span:nth-child(1){ height:10px; }
.login-brand .signal-mark span:nth-child(2){ height:17px; }
.login-brand h1{ font-size: 19px; letter-spacing:-.01em; }
.login-card h2{ font-size: 24px; margin-bottom:6px; }
.login-card p.sub{ color: var(--text-muted); margin: 0 0 26px; font-size: 14px; }
.field{ margin-bottom: 18px; }
.field label{ display:block; font-size:13px; font-weight:600; margin-bottom:6px; color: var(--text-muted); }
.field .input-wrap{ position:relative; }
.field input, .field select, .field textarea{
  width:100%; padding: 12px 14px; border-radius: var(--radius-sm);
  border:1.5px solid var(--border); background: var(--surface-2); color: var(--text);
  font-size:14.5px; transition: border-color .15s ease, box-shadow .15s ease;
}
.field input:focus, .field select:focus, .field textarea:focus{
  outline:none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft);
}
.field .input-wrap i{ position:absolute; right:14px; top:50%; transform:translateY(-50%); color: var(--text-muted); cursor:pointer; }
.btn{
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  border:none; border-radius: var(--radius-sm); padding: 12px 20px; font-weight:600; font-size:14.5px;
  transition: transform .12s ease, box-shadow .2s ease, background .15s ease; white-space:nowrap;
}
.btn:active{ transform: scale(.97); }
.btn-primary{ background: var(--accent); color:#fff; box-shadow: 0 6px 16px rgba(23,163,152,0.32); }
.btn-primary:hover{ background: var(--accent-dark); }
.btn-block{ width:100%; }
.btn-outline{ background:transparent; border:1.5px solid var(--border); color: var(--text); }
.btn-outline:hover{ border-color: var(--accent); color: var(--accent); }
.btn-danger{ background: var(--danger); color:#fff; }
.btn-danger:hover{ filter: brightness(1.06); }
.btn-ghost{ background:transparent; color: var(--text-muted); }
.btn-ghost:hover{ background: var(--surface-2); color: var(--text); }
.btn-sm{ padding:7px 12px; font-size:13px; border-radius:7px; }
.btn-icon{ width:36px; height:36px; padding:0; border-radius:9px; }
.login-error{
  display:none; background: var(--danger-soft); color: var(--danger); border-radius: var(--radius-sm);
  padding: 10px 14px; font-size:13.5px; margin-bottom:16px; font-weight:500;
}
.login-hint{ margin-top: 22px; font-size:12.5px; color: var(--text-muted); text-align:center; }

/* ---------------------------------------------------------
   APP SHELL: sidebar + topbar + content
--------------------------------------------------------- */
.app-shell{ display:flex; min-height:100vh; }
.sidebar{
  width: var(--sidebar-w); background: var(--sidebar-bg); flex-shrink:0;
  display:flex; flex-direction:column; position:fixed; top:0; bottom:0; left:0; z-index:40;
  transition: transform .25s ease;
}
.sidebar-brand{ display:flex; align-items:center; gap:10px; padding: 22px 22px 18px; }
.sidebar-brand h1{ color:#fff; font-size:16.5px; letter-spacing:-.01em; }
.sidebar-nav{ flex:1; overflow-y:auto; padding: 10px 12px; }
.sidebar-nav a{
  display:flex; align-items:center; gap:12px; padding: 11px 14px; border-radius: 10px;
  color: var(--sidebar-text); font-size:14px; font-weight:500; margin-bottom:3px; position:relative;
  transition: background .15s ease, color .15s ease;
}
.sidebar-nav a i{ font-size:16px; width:18px; text-align:center; }
.sidebar-nav a:hover{ background: rgba(255,255,255,0.06); color: #fff; }
.sidebar-nav a.active{ background: rgba(23,163,152,0.18); color: var(--sidebar-text-active); }
.sidebar-nav a.active::before{
  content:""; position:absolute; left:-12px; top:50%; transform:translateY(-50%);
  width:4px; height:18px; background: var(--accent); border-radius: 0 4px 4px 0;
}
.sidebar-foot{ padding: 16px 22px 22px; border-top:1px solid rgba(255,255,255,0.06); }
.sidebar-foot .admin-chip{ display:flex; align-items:center; gap:10px; }
.sidebar-foot .avatar{
  width:34px; height:34px; border-radius:50%; background: var(--accent); color:#fff;
  display:flex; align-items:center; justify-content:center; font-weight:700; font-size:13px;
}
.sidebar-foot .who{ font-size:13px; color:#fff; font-weight:600; }
.sidebar-foot .role{ font-size:11.5px; color: var(--sidebar-text); }
.sidebar-foot .logout-link{ margin-top:12px; display:flex; align-items:center; gap:8px; font-size:13px; color: var(--sidebar-text); }
.sidebar-foot .logout-link:hover{ color: var(--danger); }

.main{ margin-left: var(--sidebar-w); flex:1; display:flex; flex-direction:column; min-width:0; }
.topbar{
  height: var(--topbar-h); display:flex; align-items:center; justify-content:space-between;
  padding: 0 28px; background: var(--surface); border-bottom:1px solid var(--border);
  position:sticky; top:0; z-index:30;
}
.topbar-left{ display:flex; align-items:center; gap:16px; }
.topbar-left h2{ font-size:18px; }
.menu-toggle{ display:none; background:none; border:none; font-size:20px; color: var(--text); }
.topbar-right{ display:flex; align-items:center; gap:10px; }
.theme-toggle{
  width:40px; height:40px; border-radius:10px; border:1px solid var(--border); background: var(--surface-2);
  display:flex; align-items:center; justify-content:center; color: var(--text); font-size:16px;
}
.content{ padding: 28px; flex:1; }
.page-head{ display:flex; align-items:flex-end; justify-content:space-between; margin-bottom:22px; flex-wrap:wrap; gap:14px; }
.page-head p{ color: var(--text-muted); margin:4px 0 0; font-size:14px; }

/* ---------------------------------------------------------
   CARDS / STAT GRID
--------------------------------------------------------- */
.grid-stats{ display:grid; grid-template-columns: repeat(4, 1fr); gap:18px; margin-bottom: 22px; }
.stat-card{
  background: var(--surface); border:1px solid var(--border); border-radius: var(--radius-md);
  padding: 20px 22px; box-shadow: var(--shadow-sm); position:relative; overflow:hidden;
}
.stat-card .stat-top{ display:flex; align-items:center; justify-content:space-between; }
.stat-card .icon-badge{
  width:38px; height:38px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:16px;
}
.stat-card .stat-value{ font-family: var(--font-display); font-size: 30px; font-weight:700; margin-top:14px; }
.stat-card .stat-label{ color: var(--text-muted); font-size:13px; margin-top:4px; }
.stat-card .stat-delta{ font-size:12px; font-weight:600; margin-top:10px; display:inline-flex; align-items:center; gap:4px; }

.card{ background: var(--surface); border:1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-sm); }
.card-head{ display:flex; align-items:center; justify-content:space-between; padding: 18px 22px; border-bottom:1px solid var(--border); }
.card-head h3{ font-size:15.5px; }
.card-body{ padding: 20px 22px; }

.two-col{ display:grid; grid-template-columns: 1.4fr 1fr; gap:18px; }

/* ---------------------------------------------------------
   TABLES
--------------------------------------------------------- */
.table-wrap{ overflow-x:auto; }
table.data-table{ width:100%; border-collapse:collapse; font-size:13.8px; }
table.data-table th{
  text-align:left; padding: 12px 14px; color: var(--text-muted); font-weight:600; font-size:12.5px;
  text-transform:uppercase; letter-spacing:.04em; border-bottom:1px solid var(--border); white-space:nowrap;
}
table.data-table td{ padding: 13px 14px; border-bottom:1px solid var(--border); vertical-align:middle; }
table.data-table tbody tr{ transition: background .12s ease; }
table.data-table tbody tr:hover{ background: var(--surface-2); }
table.data-table tbody tr:last-child td{ border-bottom:none; }
.checkbox-cell{ width:36px; }
.row-actions{ display:flex; gap:6px; }

.badge{ display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:600; }
.badge-success{ background: var(--success-soft); color: var(--success); }
.badge-warning{ background: var(--warning-soft); color: var(--warning); }
.badge-danger{ background: var(--danger-soft); color: var(--danger); }
.badge-muted{ background: var(--surface-2); color: var(--text-muted); }

.empty-state{ text-align:center; padding: 60px 20px; color: var(--text-muted); }
.empty-state .signal-mark{ margin-bottom:14px; opacity:.5; }
.empty-state h4{ color: var(--text); margin-bottom:6px; font-size:16px; }
.empty-state p{ font-size:13.5px; margin:0; }

/* ---------------------------------------------------------
   TOOLBAR / SEARCH / FILTERS
--------------------------------------------------------- */
.toolbar{ display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:18px; }
.search-box{ position:relative; flex:1; min-width:220px; max-width:360px; }
.search-box i{ position:absolute; left:14px; top:50%; transform:translateY(-50%); color: var(--text-muted); font-size:14px; }
.search-box input{ width:100%; padding:10px 14px 10px 38px; border-radius:9px; border:1.5px solid var(--border); background: var(--surface); color: var(--text); font-size:14px; }
.search-box input:focus{ outline:none; border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-soft); }
.select-filter{ padding:10px 14px; border-radius:9px; border:1.5px solid var(--border); background: var(--surface); color: var(--text); font-size:13.5px; }

.pagination{ display:flex; align-items:center; justify-content:space-between; padding: 16px 22px; border-top:1px solid var(--border); }
.pagination .pages{ display:flex; gap:6px; }
.pagination button{ min-width:32px; height:32px; border-radius:8px; border:1px solid var(--border); background: var(--surface); color: var(--text); font-size:13px; }
.pagination button.active{ background: var(--accent); color:#fff; border-color:var(--accent); }
.pagination .info{ font-size:13px; color: var(--text-muted); }

/* ---------------------------------------------------------
   MODALS
--------------------------------------------------------- */
.modal-overlay{
  position:fixed; inset:0; background: rgba(8,17,22,0.55); display:none; align-items:center; justify-content:center;
  z-index:100; padding:20px; backdrop-filter: blur(2px);
}
.modal-overlay.show{ display:flex; }
.modal{
  background: var(--surface); border-radius: var(--radius-lg); width:100%; max-width:460px;
  box-shadow: var(--shadow-lg); animation: modalIn .22s cubic-bezier(.2,.8,.2,1) both;
}
@keyframes modalIn{ from{ opacity:0; transform: translateY(12px) scale(.98); } to{ opacity:1; transform:none; } }
.modal-head{ display:flex; align-items:center; justify-content:space-between; padding: 20px 22px; border-bottom:1px solid var(--border); }
.modal-head h3{ font-size:16.5px; }
.modal-close{ background:none; border:none; font-size:18px; color: var(--text-muted); }
.modal-body{ padding: 22px; max-height: 65vh; overflow-y:auto; }
.modal-foot{ display:flex; justify-content:flex-end; gap:10px; padding: 16px 22px; border-top:1px solid var(--border); }
.modal-lg{ max-width:640px; }

/* ---------------------------------------------------------
   TOASTS
--------------------------------------------------------- */
#toast-stack{ position:fixed; top:20px; right:20px; z-index:200; display:flex; flex-direction:column; gap:10px; }
.toast{
  min-width:280px; max-width:340px; background: var(--surface); border:1px solid var(--border); border-left:4px solid var(--accent);
  border-radius:10px; box-shadow: var(--shadow-md); padding: 13px 16px; display:flex; gap:10px; align-items:flex-start;
  animation: toastIn .25s ease both;
}
@keyframes toastIn{ from{ opacity:0; transform: translateX(24px);} to{ opacity:1; transform:none; } }
.toast.success{ border-left-color: var(--success); }
.toast.error{ border-left-color: var(--danger); }
.toast.warning{ border-left-color: var(--warning); }
.toast i{ font-size:17px; margin-top:1px; }
.toast.success i{ color: var(--success); }
.toast.error i{ color: var(--danger); }
.toast.warning i{ color: var(--warning); }
.toast .toast-title{ font-weight:600; font-size:13.5px; }
.toast .toast-msg{ font-size:12.5px; color: var(--text-muted); margin-top:2px; }

/* ---------------------------------------------------------
   FORMS (generic, reused inside modals & settings)
--------------------------------------------------------- */
.form-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:16px; }
.form-grid .span-2{ grid-column: 1 / -1; }
.helper-text{ font-size:12px; color: var(--text-muted); margin-top:5px; }
.char-counter{ font-size:12px; color: var(--text-muted); text-align:right; margin-top:6px; }
.char-counter.limit-warn{ color: var(--warning); }
.char-counter.limit-danger{ color: var(--danger); }

/* ---------------------------------------------------------
   SMS PAGE
--------------------------------------------------------- */
.sms-layout{ display:grid; grid-template-columns: 1.2fr .8fr; gap:20px; }
.sms-target-list{ max-height: 360px; overflow-y:auto; border:1px solid var(--border); border-radius: var(--radius-sm); }
.sms-target-row{ display:flex; align-items:center; gap:10px; padding: 10px 14px; border-bottom:1px solid var(--border); font-size:13.5px; }
.sms-target-row:last-child{ border-bottom:none; }
.sms-target-row .t-info{ display:flex; flex-direction:column; }
.sms-target-row .t-name{ font-weight:600; }
.sms-target-row .t-phone{ color: var(--text-muted); font-size:12px; font-family: var(--font-mono); }
.segmented{ display:flex; background: var(--surface-2); border-radius:9px; padding:3px; border:1px solid var(--border); }
.segmented button{ flex:1; padding:9px 10px; border:none; background:none; border-radius:7px; font-size:13px; font-weight:600; color: var(--text-muted); }
.segmented button.active{ background: var(--surface); color: var(--accent); box-shadow: var(--shadow-sm); }

.progress-track{ height:8px; border-radius:6px; background: var(--surface-2); overflow:hidden; margin: 12px 0; }
.progress-fill{ height:100%; background: var(--accent); width:0%; transition: width .2s ease; border-radius:6px; }
.signal-bars-inline{ display:inline-flex; gap:2px; align-items:flex-end; height:14px; }
.signal-bars-inline span{ width:3px; background: var(--accent); border-radius:1px; }
.signal-bars-inline span:nth-child(1){height:5px;} .signal-bars-inline span:nth-child(2){height:9px;} .signal-bars-inline span:nth-child(3){height:14px;}

/* ---------------------------------------------------------
   LOADING SKELETON / SPINNER
--------------------------------------------------------- */
.loading-overlay{ position:fixed; inset:0; background: rgba(11,22,27,0.35); display:none; align-items:center; justify-content:center; z-index:150; }
.loading-overlay.show{ display:flex; }
.loading-box{ background: var(--surface); border-radius: var(--radius-md); padding: 26px 30px; display:flex; flex-direction:column; align-items:center; gap:12px; box-shadow: var(--shadow-lg); }
.loading-box p{ font-size:13.5px; color: var(--text-muted); }
.skeleton{ background: linear-gradient(90deg, var(--surface-2) 25%, var(--border) 37%, var(--surface-2) 63%); background-size: 400% 100%; animation: shimmer 1.4s ease infinite; border-radius:6px; }
@keyframes shimmer{ 0%{ background-position: 100% 50%; } 100%{ background-position: 0 50%; } }

/* ---------------------------------------------------------
   MISC
--------------------------------------------------------- */
.text-muted{ color: var(--text-muted); }
.mt-0{ margin-top:0 !important; }
.d-flex{ display:flex; }
.align-center{ align-items:center; }
.gap-8{ gap:8px; }
.gap-12{ gap:12px; }
.w-100{ width:100%; }
.logo-upload-preview{ width:64px; height:64px; border-radius:12px; object-fit:cover; border:1px solid var(--border); background:var(--surface-2); }
.settings-section{ margin-bottom: 26px; }
.settings-section h4{ font-size:14px; margin-bottom:14px; color: var(--text); display:flex; align-items:center; gap:8px; }
.toggle-row{ display:flex; align-items:center; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--border); }
.toggle-row:last-child{ border-bottom:none; }
.switch{ position:relative; width:44px; height:24px; }
.switch input{ opacity:0; width:0; height:0; }
.slider{ position:absolute; inset:0; background: var(--border); border-radius:24px; transition:.2s; cursor:pointer; }
.slider::before{ content:""; position:absolute; width:18px; height:18px; left:3px; top:3px; background:#fff; border-radius:50%; transition:.2s; }
input:checked + .slider{ background: var(--accent); }
input:checked + .slider::before{ transform: translateX(20px); }

/* ---------------------------------------------------------
   RESPONSIVE
--------------------------------------------------------- */
@media (max-width: 1100px){
  .grid-stats{ grid-template-columns: repeat(2,1fr); }
  .two-col{ grid-template-columns: 1fr; }
  .sms-layout{ grid-template-columns: 1fr; }
  .form-grid{ grid-template-columns: 1fr; }
}
@media (max-width: 860px){
  .sidebar{ transform: translateX(-100%); box-shadow: var(--shadow-lg); }
  .sidebar.open{ transform: translateX(0); }
  .main{ margin-left:0; }
  .menu-toggle{ display:flex; align-items:center; justify-content:center; }
  .grid-stats{ grid-template-columns: 1fr 1fr; }
}
@media (max-width: 560px){
  .grid-stats{ grid-template-columns: 1fr; }
  .content{ padding: 18px; }
  .topbar{ padding: 0 16px; }
}

/* Visible keyboard focus for accessibility */
a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible{
  outline: 2px solid var(--accent); outline-offset: 2px;
}

/* ============================================================
   SMS BUSINESS PLATFORM — ADDITIONAL COMPONENTS
   ============================================================ */

/* ---- Auth shell shared by login/register/verify ---- */
.auth-card-wide{ max-width: 460px; }
.auth-tabs-link{ text-align:center; margin-top:18px; font-size:13.5px; color: var(--text-muted); }
.auth-tabs-link a{ color: var(--accent); font-weight:600; cursor:pointer; }

/* ---- OTP input ---- */
.otp-inputs{ display:flex; gap:10px; justify-content:center; margin: 6px 0 18px; }
.otp-inputs input{
  width:44px; height:52px; text-align:center; font-size:20px; font-weight:700;
  border-radius: var(--radius-sm); border:1.5px solid var(--border); background: var(--surface-2); color: var(--text);
}
.otp-inputs input:focus{ outline:none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.resend-row{ text-align:center; font-size:13px; color: var(--text-muted); margin-top:4px; }
.resend-row a{ color: var(--accent); font-weight:600; cursor:pointer; }

/* ---- Banners (subscription expiry / broadcast) ---- */
.banner{ display:flex; align-items:center; gap:12px; padding: 14px 18px; border-radius: var(--radius-md); margin-bottom:20px; font-size:14px; }
.banner i{ font-size:18px; flex-shrink:0; }
.banner-warning{ background: var(--warning-soft); color: var(--warning); }
.banner-danger{ background: var(--danger-soft); color: var(--danger); }
.banner-info{ background: var(--accent-soft); color: var(--accent-dark); }
.banner .banner-action{ margin-left:auto; }

/* ---- Plan cards (payments.html) ---- */
.plans-grid{ display:grid; grid-template-columns: repeat(3, 1fr); gap:16px; margin-bottom:22px; }
.plan-card{
  background: var(--surface); border:2px solid var(--border); border-radius: var(--radius-md); padding: 22px;
  cursor:pointer; transition: border-color .15s ease, transform .12s ease; position:relative;
}
.plan-card:hover{ transform: translateY(-2px); }
.plan-card.selected{ border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.plan-card h4{ font-size:16px; margin-bottom:4px; }
.plan-card .plan-price{ font-family: var(--font-display); font-size:26px; font-weight:700; margin: 10px 0; }
.plan-card .plan-price span{ font-size:13px; color: var(--text-muted); font-weight:500; }
.plan-card ul{ list-style:none; padding:0; margin:0; font-size:13px; color: var(--text-muted); display:flex; flex-direction:column; gap:6px; }
.plan-card ul li{ display:flex; align-items:center; gap:8px; }
.plan-card ul li i{ color: var(--accent); }
.plan-card .selected-check{ position:absolute; top:16px; right:16px; color: var(--accent); font-size:18px; display:none; }
.plan-card.selected .selected-check{ display:block; }

.payment-instructions{ background: var(--surface-2); border:1px dashed var(--border); border-radius: var(--radius-md); padding:18px 20px; margin-bottom:20px; }
.payment-instructions .row{ display:flex; justify-content:space-between; padding:6px 0; font-size:14px; }
.payment-instructions .row .label{ color: var(--text-muted); }
.payment-instructions .row .value{ font-weight:600; }

.screenshot-drop{
  border:1.5px dashed var(--border); border-radius: var(--radius-sm); padding: 20px; text-align:center;
  color: var(--text-muted); font-size:13.5px; cursor:pointer; background: var(--surface-2);
}
.screenshot-drop img{ max-width:100%; max-height:140px; border-radius:8px; margin-top:10px; }

/* ---- Admin panel tabs ---- */
.admin-tabs{ display:flex; gap:6px; border-bottom:1px solid var(--border); margin-bottom:22px; overflow-x:auto; }
.admin-tabs button{
  background:none; border:none; padding: 12px 18px; font-size:14px; font-weight:600; color: var(--text-muted);
  border-bottom:2.5px solid transparent; white-space:nowrap;
}
.admin-tabs button.active{ color: var(--accent); border-bottom-color: var(--accent); }
.admin-tab-panel{ display:none; }
.admin-tab-panel.active{ display:block; }

/* ---- Screenshot preview modal ---- */
.screenshot-view img{ width:100%; border-radius:10px; }

/* ---- Templates list (sms.html) ---- */
.template-chip{
  display:inline-flex; align-items:center; gap:6px; padding:6px 12px; border-radius:20px; font-size:12.5px;
  background: var(--surface-2); border:1px solid var(--border); cursor:pointer; margin: 3px 6px 3px 0;
}
.template-chip:hover{ border-color: var(--accent); color: var(--accent); }
.template-chip .del-template{ color: var(--danger); margin-left:2px; }

/* ---- Country/timezone selects on register ---- */
.form-two{ display:grid; grid-template-columns: 1fr 1fr; gap:14px; }

/* ---- Brand logo (uploaded icon) ---- */
.brand-logo{ width:30px; height:30px; border-radius:8px; object-fit:cover; flex-shrink:0; }
.brand-logo-lg{ width:38px; height:38px; border-radius:10px; object-fit:cover; flex-shrink:0; }

@media (max-width: 860px){
  .plans-grid{ grid-template-columns: 1fr; }
  .form-two{ grid-template-columns: 1fr; }
}

