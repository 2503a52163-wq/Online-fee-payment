/**
 * Online Fee Payment and Billing System
 * Frontend Application Controller
 * Problem Statement 33 (12-Hour Hackathon)
 */

// API Base URL - empty string uses current host/port
const API_BASE = window.location.origin;

// State Management
let currentUser = null;
let currentToken = null;
let currentActivePaymentFee = null;
let lastSuccessfulPayment = null;

// Cache data
let studentFeesCache = [];
let adminStudentsCache = [];
let adminPendingCache = [];
let adminTransactionsCache = [];
let feeStructuresCache = [];

// Chart instances
let statusDoughnutChart = null;
let categoryBarChart = null;
let batchBarChart = null;
let channelPieChart = null;

// ==========================================
// INITIALIZATION & AUTH GUARD
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  checkStoredAuth();
  testDbConnection();
});

async function testDbConnection() {
  try {
    const res = await fetch(`${API_BASE}/api/test-db`);
    const data = await res.json();
    const dbStatusEl = document.getElementById('db-status-text');
    if (data && data.database) {
      if (dbStatusEl) dbStatusEl.textContent = `MySQL Connected (${data.database})`;
    }
  } catch (err) {
    console.warn('MySQL diagnostic probe error:', err);
    const dbStatusEl = document.getElementById('db-status-text');
    if (dbStatusEl) dbStatusEl.textContent = 'Backend Offline';
  }
}

function checkStoredAuth() {
  const token = localStorage.getItem('fee_system_token');
  const userJson = localStorage.getItem('fee_system_user');

  if (token && userJson) {
    try {
      currentUser = JSON.parse(userJson);
      currentToken = token;
      initAppShell();
      return;
    } catch (e) {
      localStorage.clear();
    }
  }
  showAuthScreen();
}

function showAuthScreen() {
  document.getElementById('auth-section').classList.remove('hidden');
  document.getElementById('app-shell').classList.add('hidden');
}

function initAppShell() {
  document.getElementById('auth-section').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');

  // Update User Header
  document.getElementById('user-display-name').textContent = currentUser.name || 'User';
  document.getElementById('user-role-tag').textContent = (currentUser.role || 'student').toUpperCase();

  // Avatar Initials
  const initials = (currentUser.name || 'US')
    .split(' ')
    .map(n => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
  document.getElementById('user-avatar-initials').textContent = initials;

  if (currentUser.role === 'admin') {
    document.getElementById('student-nav-menu').classList.add('hidden');
    document.getElementById('admin-nav-menu').classList.remove('hidden');
    navigateTab('admin-dashboard');
  } else {
    document.getElementById('admin-nav-menu').classList.add('hidden');
    document.getElementById('student-nav-menu').classList.remove('hidden');
    // Student info labels
    document.getElementById('student-welcome-name').textContent = currentUser.name;
    document.getElementById('student-course-year-banner').textContent = 
      `${currentUser.course || 'Degree Program'} • Year ${currentUser.year || 1}`;
    navigateTab('student-dashboard');
  }
}

// Quick Demo Login Pills
function quickFillLogin(email, password) {
  switchAuthTab('login');
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = password;
  showToast(`Auto-filled demo credentials for ${email}`, 'warning');
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const loginBtn = document.getElementById('tab-login-btn');
  const regBtn = document.getElementById('tab-register-btn');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    regForm.classList.add('hidden');
    loginBtn.classList.add('active');
    regBtn.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    regForm.classList.remove('hidden');
    loginBtn.classList.remove('active');
    regBtn.classList.add('active');
  }
}

function toggleRegStudentFields() {
  const role = document.getElementById('reg-role').value;
  const courseContainer = document.getElementById('reg-course-container');
  if (role === 'admin') {
    courseContainer.classList.add('hidden');
  } else {
    courseContainer.classList.remove('hidden');
  }
}

// Handle Login
async function handleLogin(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-login-submit');
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Login failed.');
    }

    currentUser = data.user;
    currentToken = data.token;
    localStorage.setItem('fee_system_token', currentToken);
    localStorage.setItem('fee_system_user', JSON.stringify(currentUser));

    showToast(`Welcome, ${currentUser.name}! Signed in as ${currentUser.role}.`, 'success');
    initAppShell();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<span>Sign In to Dashboard</span> <i class="fa-solid fa-arrow-right"></i>';
  }
}

// Handle Register
async function handleRegister(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-register-submit');
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const role = document.getElementById('reg-role').value;
  const course = document.getElementById('reg-course').value.trim();
  const year = document.getElementById('reg-year').value;

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Registering...';

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role, course, year })
    });
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Registration failed.');
    }

    currentUser = data.user;
    currentToken = data.token;
    localStorage.setItem('fee_system_token', currentToken);
    localStorage.setItem('fee_system_user', JSON.stringify(currentUser));

    showToast('Registration successful! Account activated.', 'success');
    initAppShell();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<span>Create Account</span> <i class="fa-solid fa-user-check"></i>';
  }
}

function handleLogout() {
  localStorage.removeItem('fee_system_token');
  localStorage.removeItem('fee_system_user');
  currentUser = null;
  currentToken = null;
  showToast('Logged out successfully.', 'success');
  showAuthScreen();
}

// ==========================================
// NAVIGATION CONTROLLER
// ==========================================
function navigateTab(targetViewId) {
  // Update sidebar active buttons
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.remove('active');
    const onclickAttr = btn.getAttribute('onclick');
    if (onclickAttr && onclickAttr.includes(targetViewId)) {
      btn.classList.add('active');
    }
  });

  // Switch View Panels
  document.querySelectorAll('.view-panel').forEach(panel => {
    panel.classList.remove('active');
  });

  const activePanel = document.getElementById(`view-${targetViewId}`);
  if (activePanel) {
    activePanel.classList.add('active');
  }

  // Route-specific data loaders
  switch (targetViewId) {
    case 'student-dashboard':
    case 'student-fees':
      loadStudentData();
      break;
    case 'student-history':
      loadStudentPayments();
      break;
    case 'admin-dashboard':
      loadAdminReports();
      break;
    case 'admin-fees':
      loadAdminFeeStructures();
      break;
    case 'admin-assign':
      prepareFeeAssignmentView();
      break;
    case 'admin-students':
      loadAdminStudents();
      break;
    case 'admin-pending':
      loadAdminPendingFees();
      break;
    case 'admin-transactions':
      loadAdminTransactions();
      break;
  }
}

// Authenticated fetch wrapper
async function authFetch(url, options = {}) {
  const headers = options.headers || {};
  if (currentToken) {
    headers['Authorization'] = `Bearer ${currentToken}`;
  }
  if (!headers['Content-Type'] && options.body && typeof options.body === 'string') {
    headers['Content-Type'] = 'application/json';
  }
  options.headers = headers;

  const response = await fetch(url, options);
  if (response.status === 401 || response.status === 403) {
    if (response.status === 401) {
      showToast('Session expired. Please log in again.', 'warning');
      handleLogout();
    }
  }
  return response;
}

// ==========================================
// STUDENT MODULE: DATA & DASHBOARD
// ==========================================
async function loadStudentData() {
  if (!currentUser) return;
  try {
    // 1. Fetch metrics summary
    const summaryRes = await authFetch(`${API_BASE}/api/fees/summary/${currentUser.userId}`);
    const summaryData = await summaryRes.json();

    if (summaryData.success) {
      const s = summaryData.summary;
      document.getElementById('card-student-total').textContent = formatCurrency(s.totalFees);
      document.getElementById('card-student-paid').textContent = formatCurrency(s.paidFees);
      document.getElementById('card-student-pending').textContent = formatCurrency(s.pendingFees);
      document.getElementById('card-student-overdue').textContent = formatCurrency(s.overdueFees);

      // Urgent fee banner toggle
      const urgentBanner = document.getElementById('urgent-fee-banner');
      if (urgentBanner) {
        if (s.overdueFees > 0 || s.pendingFees > 0) {
          urgentBanner.classList.remove('hidden');
        } else {
          urgentBanner.classList.add('hidden');
        }
      }
    }

    // 2. Fetch assigned fees list
    const feesRes = await authFetch(`${API_BASE}/api/fees/student/${currentUser.userId}`);
    const feesData = await feesRes.json();

    if (feesData.success) {
      studentFeesCache = feesData.fees || [];
      renderStudentOverviewTable(studentFeesCache);
      renderStudentFullFeesTable(studentFeesCache);
    }
  } catch (err) {
    console.error('Error loading student fees:', err);
    showToast('Failed to load student fees.', 'error');
  }
}

function renderStudentOverviewTable(fees) {
  const tbody = document.getElementById('student-fees-summary-tbody');
  if (!tbody) return;

  if (fees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">No fees assigned yet.</td></tr>';
    return;
  }

  tbody.innerHTML = fees.map(f => `
    <tr>
      <td><strong>${escapeHtml(f.category)}</strong></td>
      <td>${formatDate(f.dueDate)}</td>
      <td><strong>${formatCurrency(f.amount)}</strong></td>
      <td>${renderStatusBadge(f.status)}</td>
      <td>
        ${f.status === 'Paid' 
          ? `<button class="btn btn-sm btn-light" onclick="viewReceiptByPaymentInfo(${f.feeId})"><i class="fa-solid fa-receipt"></i> Receipt</button>` 
          : `<button class="btn btn-sm btn-primary" onclick="openPaymentModal(${f.feeId})"><i class="fa-solid fa-credit-card"></i> Pay Now</button>`
        }
      </td>
    </tr>
  `).join('');
}

function renderStudentFullFeesTable(fees) {
  const tbody = document.getElementById('student-all-fees-tbody');
  const counter = document.getElementById('student-fee-count');
  if (!tbody) return;

  if (counter) counter.textContent = `${fees.length} Records`;

  if (fees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No fees found matching criteria.</td></tr>';
    return;
  }

  tbody.innerHTML = fees.map(f => `
    <tr>
      <td>
        <strong>${escapeHtml(f.category)}</strong>
        <div class="form-hint">Fee ID: #${f.feeId}</div>
      </td>
      <td>${formatDate(f.dueDate)}</td>
      <td>${formatDate(f.assignedAt)}</td>
      <td><strong class="text-lg">${formatCurrency(f.amount)}</strong></td>
      <td>${renderStatusBadge(f.status)}</td>
      <td>
        ${f.status === 'Paid' 
          ? `<button class="btn btn-sm btn-success" onclick="viewReceiptByPaymentInfo(${f.feeId})">
               <i class="fa-solid fa-file-invoice"></i> View Receipt
             </button>`
          : `<button class="btn btn-sm btn-primary" onclick="openPaymentModal(${f.feeId})">
               <i class="fa-solid fa-bolt"></i> Pay Now
             </button>`
        }
      </td>
    </tr>
  `).join('');
}

function filterStudentFeesTable() {
  const searchTerm = (document.getElementById('student-fee-search')?.value || '').toLowerCase();
  const statusFilter = document.getElementById('student-fee-status-filter')?.value || 'ALL';

  const filtered = studentFeesCache.filter(f => {
    const matchesSearch = f.category.toLowerCase().includes(searchTerm);
    const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  renderStudentFullFeesTable(filtered);
}

// Load student payment transaction history
async function loadStudentPayments() {
  if (!currentUser) return;
  try {
    const res = await authFetch(`${API_BASE}/api/payments/student/${currentUser.userId}`);
    const data = await res.json();
    const tbody = document.getElementById('student-payment-history-tbody');
    if (!tbody) return;

    if (!data.success || !data.payments || data.payments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">No payment transactions found.</td></tr>';
      return;
    }

    tbody.innerHTML = data.payments.map(p => `
      <tr>
        <td><strong class="font-mono text-primary">${escapeHtml(p.transactionId)}</strong></td>
        <td>${escapeHtml(p.category)}</td>
        <td><strong class="text-green">${formatCurrency(p.amountPaid)}</strong></td>
        <td><span class="badge ${p.paymentMode === 'Online' ? 'badge-green' : 'badge-yellow'}">${p.paymentMode}</span></td>
        <td>${formatDateTime(p.paymentDate)}</td>
        <td>${renderPaymentStatusBadge(p.status)}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary" onclick="openReceiptModal(${p.paymentId})">
            <i class="fa-solid fa-download"></i> Receipt
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading payments:', err);
    showToast('Failed to load transaction history.', 'error');
  }
}

// Find payment record for a paid fee to view its receipt
async function viewReceiptByPaymentInfo(feeId) {
  try {
    const res = await authFetch(`${API_BASE}/api/payments/student/${currentUser.userId}`);
    const data = await res.json();
    if (data.success && data.payments) {
      const match = data.payments.find(p => p.feeId === feeId && p.status === 'Success');
      if (match) {
        openReceiptModal(match.paymentId);
        return;
      }
    }
    showToast('Payment record not found for this fee.', 'warning');
  } catch (e) {
    showToast('Error opening receipt.', 'error');
  }
}

// ==========================================
// SIMULATED PAYMENT WORKFLOW (KEY FEATURE)
// ==========================================
function openPaymentModal(feeId) {
  const fee = studentFeesCache.find(f => f.feeId === feeId);
  if (!fee) {
    showToast('Fee details not found.', 'error');
    return;
  }

  currentActivePaymentFee = fee;

  // Populate modal data
  document.getElementById('modal-pay-category').textContent = fee.category;
  document.getElementById('modal-pay-student').textContent = currentUser.name;
  document.getElementById('modal-pay-duedate').textContent = formatDate(fee.dueDate);
  document.getElementById('modal-pay-amount').textContent = formatCurrency(fee.amount);
  document.getElementById('modal-pay-btn-amount').textContent = formatCurrency(fee.amount);

  // Show checkout modal
  document.getElementById('modal-payment-checkout').classList.remove('hidden');
}

function closePaymentModal() {
  document.getElementById('modal-payment-checkout').classList.add('hidden');
  currentActivePaymentFee = null;
}

function selectPaymentMethod(method, element) {
  document.querySelectorAll('.method-option').forEach(el => el.classList.remove('active'));
  element.classList.add('active');

  document.getElementById('pay-fields-upi').classList.add('hidden');
  document.getElementById('pay-fields-card').classList.add('hidden');
  document.getElementById('pay-fields-netbanking').classList.add('hidden');

  if (method === 'upi') document.getElementById('pay-fields-upi').classList.remove('hidden');
  if (method === 'card') document.getElementById('pay-fields-card').classList.remove('hidden');
  if (method === 'netbanking') document.getElementById('pay-fields-netbanking').classList.remove('hidden');
}

async function executeSimulatedPayment() {
  if (!currentActivePaymentFee) return;

  const btn = document.getElementById('btn-execute-payment');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing ACID Transaction...';

  try {
    // Call backend API /api/payments with feeId
    const res = await authFetch(`${API_BASE}/api/payments`, {
      method: 'POST',
      body: JSON.stringify({
        feeId: currentActivePaymentFee.feeId,
        paymentMode: 'Online'
      })
    });

    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Payment simulation failed.');
    }

    lastSuccessfulPayment = data.payment;

    // Close checkout modal
    closePaymentModal();

    // Show Payment Successful Modal
    document.getElementById('success-tx-id').textContent = lastSuccessfulPayment.transactionId;
    document.getElementById('success-amount').textContent = formatCurrency(lastSuccessfulPayment.amountPaid);
    document.getElementById('success-category').textContent = lastSuccessfulPayment.category;
    document.getElementById('success-date').textContent = formatDateTime(lastSuccessfulPayment.paymentDate);
    document.getElementById('modal-payment-success').classList.remove('hidden');

    showToast('Payment verified & recorded successfully in MySQL!', 'success');

    // Refresh student data in background
    loadStudentData();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-lock"></i> <span>Authorize & Pay</span>';
  }
}

function closeSuccessModal() {
  document.getElementById('modal-payment-success').classList.add('hidden');
}

function viewReceiptFromSuccess() {
  closeSuccessModal();
  if (lastSuccessfulPayment && lastSuccessfulPayment.paymentId) {
    openReceiptModal(lastSuccessfulPayment.paymentId);
  }
}

// ==========================================
// RECEIPT GENERATION & PRINT MODAL
// ==========================================
async function openReceiptModal(paymentId) {
  try {
    const res = await authFetch(`${API_BASE}/api/receipts/${paymentId}`);
    const data = await res.json();

    if (!data.success || !data.receipt) {
      throw new Error(data.message || 'Failed to load receipt.');
    }

    const r = data.receipt;

    document.getElementById('rec-institution-name').textContent = r.institutionName;
    document.getElementById('rec-institution-address').textContent = r.institutionAddress;
    document.getElementById('rec-number').textContent = r.receiptNo;
    document.getElementById('rec-tx-id').textContent = r.transactionId;
    document.getElementById('rec-date').textContent = formatDateTime(r.paymentDate);
    document.getElementById('rec-mode').textContent = `${r.paymentMode} (Simulated Gateway)`;

    document.getElementById('rec-student-name').textContent = r.student.name;
    document.getElementById('rec-student-id').textContent = `SRU-ST-00${r.student.studentId}`;
    document.getElementById('rec-student-course').textContent = r.student.course || 'Degree Program';
    document.getElementById('rec-student-year').textContent = `Year ${r.student.year || 1}`;

    document.getElementById('rec-item-desc').textContent = `${r.fee.category} - Semester Billing`;
    document.getElementById('rec-item-category').textContent = r.fee.category;
    document.getElementById('rec-item-amount').textContent = formatCurrency(r.amountPaid);
    document.getElementById('rec-total-amount').textContent = formatCurrency(r.amountPaid);
    document.getElementById('rec-amount-words').textContent = numberToWords(Math.round(r.amountPaid));

    document.getElementById('modal-receipt-view').classList.remove('hidden');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function closeReceiptModal() {
  document.getElementById('modal-receipt-view').classList.add('hidden');
}

function printReceipt() {
  window.print();
}

// ==========================================
// ADMIN MODULE: REPORTS & CHARTS
// ==========================================
async function loadAdminReports() {
  try {
    const res = await authFetch(`${API_BASE}/api/reports/fees`);
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Failed to fetch reports.');
    }

    const m = data.metrics;
    document.getElementById('admin-card-students').textContent = m.totalStudents;
    document.getElementById('admin-card-collected').textContent = formatCurrency(m.totalCollected);
    document.getElementById('admin-card-pending').textContent = formatCurrency(m.totalPending);
    document.getElementById('admin-card-overdue').textContent = formatCurrency(m.totalOverdue);

    // Render Charts with Chart.js
    renderStatusDoughnut(m);
    renderCategoryBar(data.categorySummary);
    renderBatchBar(data.batchSummary);
    renderChannelPie(data.paymentModes);

    // Render Ledger Table
    renderAdminLedgerTable(data.categorySummary);
  } catch (err) {
    console.error('Error loading admin reports:', err);
    showToast('Failed to load admin analytics.', 'error');
  }
}

function renderStatusDoughnut(metrics) {
  const ctx = document.getElementById('chart-status-doughnut');
  if (!ctx) return;

  if (statusDoughnutChart) statusDoughnutChart.destroy();

  // Strict colors: Paid = Green, Pending = Red, Overdue = Yellow
  statusDoughnutChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Collected (Paid)', 'Pending Dues', 'Overdue Amount'],
      datasets: [{
        data: [metrics.totalCollected, metrics.totalPending, metrics.totalOverdue],
        backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.raw)}`
          }
        }
      }
    }
  });
}

function renderCategoryBar(categorySummary) {
  const ctx = document.getElementById('chart-category-bar');
  if (!ctx || !categorySummary) return;

  if (categoryBarChart) categoryBarChart.destroy();

  const labels = categorySummary.map(c => c.category);
  const collectedData = categorySummary.map(c => parseFloat(c.collected));
  const pendingData = categorySummary.map(c => parseFloat(c.pending) + parseFloat(c.overdue));

  categoryBarChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Collected (₹)',
          data: collectedData,
          backgroundColor: '#10b981',
          borderRadius: 4
        },
        {
          label: 'Outstanding (₹)',
          data: pendingData,
          backgroundColor: '#ef4444',
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: (val) => '₹' + val.toLocaleString('en-IN') }
        }
      },
      plugins: {
        legend: { position: 'top' },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`
          }
        }
      }
    }
  });
}

function renderBatchBar(batchSummary) {
  const ctx = document.getElementById('chart-batch-bar');
  if (!ctx || !batchSummary) return;

  if (batchBarChart) batchBarChart.destroy();

  const labels = batchSummary.map(b => b.batchName);
  const collectedData = batchSummary.map(b => parseFloat(b.collected));
  const pendingData = batchSummary.map(b => parseFloat(b.pending) + parseFloat(b.overdue));

  batchBarChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Collected',
          data: collectedData,
          backgroundColor: '#0f2744',
          borderRadius: 4
        },
        {
          label: 'Pending',
          data: pendingData,
          backgroundColor: '#f59e0b',
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: (val) => '₹' + val.toLocaleString('en-IN') }
        }
      },
      plugins: { legend: { position: 'top' } }
    }
  });
}

function renderChannelPie(paymentModes) {
  const ctx = document.getElementById('chart-channel-pie');
  if (!ctx || !paymentModes) return;

  if (channelPieChart) channelPieChart.destroy();

  const labels = paymentModes.map(p => p.paymentMode);
  const data = paymentModes.map(p => parseFloat(p.totalAmount));

  channelPieChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: labels.length ? labels : ['Online'],
      datasets: [{
        data: data.length ? data : [1],
        backgroundColor: ['#2563eb', '#10b981', '#f59e0b'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.raw)}`
          }
        }
      }
    }
  });
}

function renderAdminLedgerTable(categorySummary) {
  const tbody = document.getElementById('admin-category-ledger-tbody');
  if (!tbody || !categorySummary) return;

  tbody.innerHTML = categorySummary.map(c => {
    const total = parseFloat(c.totalAssigned) || 1;
    const collected = parseFloat(c.collected);
    const rate = Math.round((collected / total) * 100);

    return `
      <tr>
        <td><strong>${escapeHtml(c.category)}</strong></td>
        <td>${formatCurrency(c.totalAssigned)}</td>
        <td class="text-green font-bold">${formatCurrency(c.collected)}</td>
        <td class="text-red font-bold">${formatCurrency(c.pending)}</td>
        <td class="text-yellow font-bold">${formatCurrency(c.overdue)}</td>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="flex:1; background:#e2e8f0; height:8px; border-radius:999px; overflow:hidden;">
              <div style="width:${rate}%; background:#10b981; height:100%;"></div>
            </div>
            <strong style="font-size:0.8rem;">${rate}%</strong>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

async function saveReportSnapshot() {
  try {
    const res = await authFetch(`${API_BASE}/api/reports/snapshot`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast(`Snapshot saved! ID: #${data.snapshot.reportId}`, 'success');
    }
  } catch (err) {
    showToast('Failed to save snapshot.', 'error');
  }
}

// ==========================================
// ADMIN MODULE: FEE STRUCTURES
// ==========================================
async function loadAdminFeeStructures() {
  try {
    const res = await authFetch(`${API_BASE}/api/fees/structures`);
    const data = await res.json();
    const tbody = document.getElementById('admin-fee-structures-tbody');
    if (!tbody) return;

    if (!data.success || !data.structures || data.structures.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No fee structures found.</td></tr>';
      return;
    }

    feeStructuresCache = data.structures;

    tbody.innerHTML = data.structures.map(fs => {
      const isPast = new Date(fs.dueDate) < new Date();
      return `
        <tr>
          <td><strong class="font-mono">#FS-${fs.feeId}</strong></td>
          <td><strong>${escapeHtml(fs.category)}</strong></td>
          <td><strong class="text-lg">${formatCurrency(fs.amount)}</strong></td>
          <td>${formatDate(fs.dueDate)}</td>
          <td>
            ${isPast 
              ? '<span class="badge badge-yellow"><i class="fa-solid fa-clock"></i> Due Date Passed</span>' 
              : '<span class="badge badge-green"><i class="fa-solid fa-check"></i> Active Schedule</span>'
            }
          </td>
          <td>
            <button class="btn btn-sm btn-light" onclick="openEditFeeStructureModal(${fs.feeId})">
              <i class="fa-solid fa-pen-to-square"></i> Edit
            </button>
            <button class="btn btn-sm btn-outline-danger" onclick="deleteFeeStructure(${fs.feeId})">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    showToast('Failed to load fee structures.', 'error');
  }
}

function openAddFeeStructureModal() {
  document.getElementById('fee-structure-modal-title').textContent = 'Add New Fee Structure';
  document.getElementById('struct-edit-id').value = '';
  document.getElementById('struct-category').value = '';
  document.getElementById('struct-amount').value = '';
  document.getElementById('struct-duedate').value = '';
  document.getElementById('modal-fee-structure').classList.remove('hidden');
}

function openEditFeeStructureModal(feeId) {
  const fs = feeStructuresCache.find(f => f.feeId === feeId);
  if (!fs) return;

  document.getElementById('fee-structure-modal-title').textContent = 'Edit Fee Structure';
  document.getElementById('struct-edit-id').value = fs.feeId;
  document.getElementById('struct-category').value = fs.category;
  document.getElementById('struct-amount').value = fs.amount;
  document.getElementById('struct-duedate').value = fs.dueDate.substring(0, 10);
  document.getElementById('modal-fee-structure').classList.remove('hidden');
}

function closeFeeStructureModal() {
  document.getElementById('modal-fee-structure').classList.add('hidden');
}

async function handleSaveFeeStructure(e) {
  e.preventDefault();
  const id = document.getElementById('struct-edit-id').value;
  const category = document.getElementById('struct-category').value.trim();
  const amount = document.getElementById('struct-amount').value;
  const dueDate = document.getElementById('struct-duedate').value;

  const url = id ? `${API_BASE}/api/fees/structure/${id}` : `${API_BASE}/api/fees/structure`;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await authFetch(url, {
      method,
      body: JSON.stringify({ category, amount, dueDate })
    });
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Operation failed.');
    }

    showToast(data.message || 'Saved successfully!', 'success');
    closeFeeStructureModal();
    loadAdminFeeStructures();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteFeeStructure(feeId) {
  if (!confirm('Are you sure you want to delete this fee structure?')) return;
  try {
    const res = await authFetch(`${API_BASE}/api/fees/structure/${feeId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Fee structure deleted.', 'success');
      loadAdminFeeStructures();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to delete fee structure.', 'error');
  }
}

// ==========================================
// ADMIN MODULE: FEE ASSIGNMENT
// ==========================================
async function prepareFeeAssignmentView() {
  try {
    // 1. Populate fee structure dropdown
    const fsRes = await authFetch(`${API_BASE}/api/fees/structures`);
    const fsData = await fsRes.json();
    const feeSelect = document.getElementById('assign-fee-id');

    if (fsData.success && feeSelect) {
      feeStructuresCache = fsData.structures;
      feeSelect.innerHTML = '<option value="">-- Choose Fee Structure --</option>' +
        feeStructuresCache.map(f => `<option value="${f.feeId}" data-amount="${f.amount}">${f.category} (${formatCurrency(f.amount)})</option>`).join('');
    }

    // 2. Populate students dropdown
    const stRes = await authFetch(`${API_BASE}/api/students`);
    const stData = await stRes.json();
    const stSelect = document.getElementById('assign-student-id');

    if (stData.success && stSelect) {
      stSelect.innerHTML = '<option value="">-- Choose Student --</option>' +
        stData.students.map(s => `<option value="${s.userId}">${s.name} (${s.course} - Yr ${s.year})</option>`).join('');
    }
  } catch (err) {
    console.error('Error preparing assign view:', err);
  }
}

function updateAssignDefaultAmount() {
  const select = document.getElementById('assign-fee-id');
  const selectedOption = select.options[select.selectedIndex];
  const amount = selectedOption ? selectedOption.getAttribute('data-amount') : '';
  const amountInput = document.getElementById('assign-custom-amount');
  if (amountInput) amountInput.placeholder = amount ? `Default: ₹${amount}` : 'Auto-filled from fee structure';
}

function toggleAssignTargetFields() {
  const targetType = document.getElementById('assign-target-type').value;
  const batchFields = document.getElementById('assign-batch-fields');
  const studentFields = document.getElementById('assign-student-fields');

  if (targetType === 'batch') {
    batchFields.classList.remove('hidden');
    studentFields.classList.add('hidden');
  } else if (targetType === 'student') {
    batchFields.classList.add('hidden');
    studentFields.classList.remove('hidden');
  } else {
    // all
    batchFields.classList.add('hidden');
    studentFields.classList.add('hidden');
  }
}

async function handleAssignFee(e) {
  e.preventDefault();
  const feeId = document.getElementById('assign-fee-id').value;
  const targetType = document.getElementById('assign-target-type').value;
  const customAmount = document.getElementById('assign-custom-amount').value;
  const submitBtn = document.getElementById('btn-assign-submit');

  const payload = { feeId };
  if (customAmount) payload.amount = customAmount;

  if (targetType === 'student') {
    payload.studentId = document.getElementById('assign-student-id').value;
    if (!payload.studentId) {
      showToast('Please select a student.', 'warning');
      return;
    }
  } else if (targetType === 'batch') {
    payload.course = document.getElementById('assign-course').value;
    payload.year = document.getElementById('assign-year').value;
  }

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Assigning in MySQL...';

  try {
    const res = await authFetch(`${API_BASE}/api/fees/assign`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Fee assignment failed.');
    }

    showToast(data.message, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="fa-solid fa-check-double"></i> Assign Fee Now';
  }
}

// ==========================================
// ADMIN MODULE: STUDENT RECORDS
// ==========================================
async function loadAdminStudents() {
  try {
    const res = await authFetch(`${API_BASE}/api/students`);
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Failed to fetch students.');
    }

    adminStudentsCache = data.students || [];
    renderAdminStudentsTable(adminStudentsCache);
  } catch (err) {
    showToast('Failed to load student records.', 'error');
  }
}

function renderAdminStudentsTable(students) {
  const tbody = document.getElementById('admin-students-tbody');
  const count = document.getElementById('admin-student-count');
  if (!tbody) return;

  if (count) count.textContent = `${students.length} Students`;

  if (students.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">No student records found.</td></tr>';
    return;
  }

  tbody.innerHTML = students.map(s => {
    const pendingVal = parseFloat(s.pendingFees) + parseFloat(s.overdueFees);
    const hasDues = pendingVal > 0;
    return `
      <tr>
        <td><strong class="font-mono">#STU-${s.userId}</strong></td>
        <td><strong>${escapeHtml(s.name)}</strong></td>
        <td>${escapeHtml(s.email)}</td>
        <td>${escapeHtml(s.course)} (Yr ${s.year})</td>
        <td><strong>${formatCurrency(s.totalFees)}</strong></td>
        <td class="text-green font-bold">${formatCurrency(s.paidFees)}</td>
        <td class="${hasDues ? 'text-red' : 'text-green'} font-bold">${formatCurrency(pendingVal)}</td>
        <td>
          ${hasDues 
            ? '<span class="badge badge-red">Pending Dues</span>' 
            : '<span class="badge badge-green">Cleared</span>'
          }
        </td>
      </tr>
    `;
  }).join('');
}

function filterAdminStudentsTable() {
  const q = (document.getElementById('admin-student-search')?.value || '').toLowerCase();
  const filtered = adminStudentsCache.filter(s => 
    s.name.toLowerCase().includes(q) ||
    s.email.toLowerCase().includes(q) ||
    s.course.toLowerCase().includes(q)
  );
  renderAdminStudentsTable(filtered);
}

function openAddStudentModal() {
  document.getElementById('add-student-form').reset();
  document.getElementById('modal-add-student').classList.remove('hidden');
}

function closeAddStudentModal() {
  document.getElementById('modal-add-student').classList.add('hidden');
}

async function handleAdminAddStudent(e) {
  e.preventDefault();
  const name = document.getElementById('new-student-name').value.trim();
  const email = document.getElementById('new-student-email').value.trim();
  const course = document.getElementById('new-student-course').value.trim();
  const year = document.getElementById('new-student-year').value;
  const password = document.getElementById('new-student-password').value;

  try {
    const res = await authFetch(`${API_BASE}/api/students`, {
      method: 'POST',
      body: JSON.stringify({ name, email, course, year, password })
    });
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Failed to add student.');
    }

    showToast('Student successfully enrolled!', 'success');
    closeAddStudentModal();
    loadAdminStudents();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==========================================
// ADMIN MODULE: PENDING & OVERDUE COLLECTIONS
// ==========================================
async function loadAdminPendingFees() {
  try {
    const res = await authFetch(`${API_BASE}/api/fees/pending`);
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Failed to fetch pending fees.');
    }

    adminPendingCache = data.pendingFees || [];
    renderAdminPendingTable(adminPendingCache);
  } catch (err) {
    showToast('Failed to load pending fees.', 'error');
  }
}

function renderAdminPendingTable(fees) {
  const tbody = document.getElementById('admin-pending-fees-tbody');
  const count = document.getElementById('admin-pending-count');
  if (!tbody) return;

  if (count) count.textContent = `${fees.length} Records`;

  if (fees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">No pending or overdue fees found! All dues cleared.</td></tr>';
    return;
  }

  tbody.innerHTML = fees.map(f => `
    <tr>
      <td><strong>${escapeHtml(f.studentName)}</strong></td>
      <td>${escapeHtml(f.course)} (Yr ${f.year})</td>
      <td>${escapeHtml(f.category)}</td>
      <td><strong class="text-lg ${f.status === 'Overdue' ? 'text-yellow' : 'text-red'}">${formatCurrency(f.amount)}</strong></td>
      <td>${formatDate(f.dueDate)}</td>
      <td>${renderStatusBadge(f.status)}</td>
      <td>
        <button class="btn btn-sm btn-primary" onclick="simulateAdminDirectPayment(${f.studentId}, ${f.feeId})">
          <i class="fa-solid fa-cash-register"></i> Collect (Offline)
        </button>
      </td>
    </tr>
  `).join('');
}

function filterAdminPendingTable() {
  const filter = document.getElementById('pending-status-filter')?.value || 'ALL';
  const filtered = adminPendingCache.filter(f => filter === 'ALL' || f.status === filter);
  renderAdminPendingTable(filtered);
}

// Admin collect offline payment on behalf of student
async function simulateAdminDirectPayment(studentId, feeId) {
  if (!confirm('Record offline payment (Cash/Challan) for this student?')) return;
  try {
    const res = await authFetch(`${API_BASE}/api/payments`, {
      method: 'POST',
      body: JSON.stringify({ studentId, feeId, paymentMode: 'Offline' })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Offline Payment recorded! Txn: ${data.payment.transactionId}`, 'success');
      loadAdminPendingFees();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Payment recording failed.', 'error');
  }
}

// ==========================================
// ADMIN MODULE: ALL TRANSACTIONS & AUDIT
// ==========================================
async function loadAdminTransactions() {
  try {
    const res = await authFetch(`${API_BASE}/api/payments`);
    const data = await res.json();

    if (!data.success) {
      throw new Error(data.message || 'Failed to fetch transactions.');
    }

    adminTransactionsCache = data.payments || [];
    renderAdminTransactionsTable(adminTransactionsCache);
  } catch (err) {
    showToast('Failed to load transactions.', 'error');
  }
}

function renderAdminTransactionsTable(txs) {
  const tbody = document.getElementById('admin-transactions-tbody');
  const count = document.getElementById('admin-tx-count');
  if (!tbody) return;

  if (count) count.textContent = `${txs.length} Transactions`;

  if (txs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">No transactions found.</td></tr>';
    return;
  }

  tbody.innerHTML = txs.map(t => `
    <tr>
      <td><strong class="font-mono text-primary">${escapeHtml(t.transactionId)}</strong></td>
      <td>
        <strong>${escapeHtml(t.studentName)}</strong>
        <div class="form-hint">${escapeHtml(t.course || '')}</div>
      </td>
      <td>${escapeHtml(t.category)}</td>
      <td><strong class="text-green">${formatCurrency(t.amountPaid)}</strong></td>
      <td><span class="badge ${t.paymentMode === 'Online' ? 'badge-green' : 'badge-yellow'}">${t.paymentMode}</span></td>
      <td>${formatDateTime(t.paymentDate)}</td>
      <td>
        <select class="filter-select" style="padding:4px 8px; font-size:0.8rem;" onchange="updatePaymentStatus(${t.paymentId}, this.value)">
          <option value="Success" ${t.status === 'Success' ? 'selected' : ''}>Success</option>
          <option value="Failed" ${t.status === 'Failed' ? 'selected' : ''}>Failed</option>
          <option value="Pending" ${t.status === 'Pending' ? 'selected' : ''}>Pending</option>
        </select>
      </td>
      <td>
        <button class="btn btn-sm btn-outline-primary" onclick="openReceiptModal(${t.paymentId})">
          <i class="fa-solid fa-file-invoice"></i> Receipt
        </button>
      </td>
    </tr>
  `).join('');
}

function filterAdminTransactionsTable() {
  const q = (document.getElementById('admin-tx-search')?.value || '').toLowerCase();
  const status = document.getElementById('admin-tx-status-filter')?.value || 'ALL';

  const filtered = adminTransactionsCache.filter(t => {
    const matchesQ = 
      t.transactionId.toLowerCase().includes(q) ||
      t.studentName.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    const matchesStatus = status === 'ALL' || t.status === status;
    return matchesQ && matchesStatus;
  });

  renderAdminTransactionsTable(filtered);
}

async function updatePaymentStatus(paymentId, status) {
  try {
    const res = await authFetch(`${API_BASE}/api/payments/${paymentId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadAdminTransactions();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to update status.', 'error');
  }
}

// ==========================================
// UTILITY HELPERS
// ==========================================
function formatCurrency(amount) {
  const num = parseFloat(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { 
    day: '2-digit', 
    month: 'short', 
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderStatusBadge(status) {
  // Color codes from instructions: Green = Paid, Red = Pending, Yellow = Overdue
  switch (status) {
    case 'Paid':
      return '<span class="badge badge-green"><i class="fa-solid fa-circle-check"></i> Paid</span>';
    case 'Pending':
      return '<span class="badge badge-red"><i class="fa-solid fa-circle-xmark"></i> Pending</span>';
    case 'Overdue':
      return '<span class="badge badge-yellow"><i class="fa-solid fa-triangle-exclamation"></i> Overdue</span>';
    default:
      return `<span class="badge">${escapeHtml(status)}</span>`;
  }
}

function renderPaymentStatusBadge(status) {
  switch (status) {
    case 'Success':
      return '<span class="badge badge-green"><i class="fa-solid fa-check"></i> Success</span>';
    case 'Failed':
      return '<span class="badge badge-red"><i class="fa-solid fa-xmark"></i> Failed</span>';
    case 'Pending':
      return '<span class="badge badge-yellow"><i class="fa-solid fa-clock"></i> Pending</span>';
    default:
      return `<span class="badge">${escapeHtml(status)}</span>`;
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let icon = 'fa-circle-info';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-circle-exclamation';
  if (type === 'warning') icon = 'fa-triangle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <div style="flex:1;">${escapeHtml(message)}</div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Convert number to Indian English words for receipt
function numberToWords(num) {
  if (num === 0) return 'Rupees Zero Only';

  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
             'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if (n < 20) return a[n];
    const digit = n % 10;
    if (n < 100) return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : '');
    if (n < 1000) return inWords(Math.floor(n / 100)) + ' Hundred' + (n % 100 === 0 ? '' : ' and ' + inWords(n % 100));
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 === 0 ? '' : ' ' + inWords(n % 1000));
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 === 0 ? '' : ' ' + inWords(n % 100000));
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 === 0 ? '' : ' ' + inWords(n % 10000000));
  }

  return 'Rupees ' + inWords(num).trim() + ' Only';
}
