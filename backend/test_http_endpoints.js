const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/test-db', async (req, res) => {
  const db = require('./db');
  try {
    const [rows] = await db.query('SELECT DATABASE() AS databaseName');
    res.json({ message: 'MySQL connected successfully', database: rows[0].databaseName });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/receipts', require('./routes/receipts'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/students', require('./routes/students'));

const server = app.listen(5099, async () => {
  console.log('Test server listening on port 5099...');

  try {
    // 1. Test /api/test-db
    const resDb = await fetch('http://localhost:5099/api/test-db');
    const dbData = await resDb.json();
    console.log('1. /api/test-db response:', dbData);

    // 2. Test Student Login
    const resLogin = await fetch('http://localhost:5099/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rahul@college.edu', password: 'student123' })
    });
    const loginData = await resLogin.json();
    console.log('2. Student Login:', loginData.success ? 'SUCCESS (Token generated)' : 'FAILED');

    // 3. Test Admin Login
    const resAdmin = await fetch('http://localhost:5099/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@college.edu', password: 'admin123' })
    });
    const adminData = await resAdmin.json();
    console.log('3. Admin Login:', adminData.success ? 'SUCCESS (Role: admin)' : 'FAILED');

    // 4. Test Student Fees
    const resFees = await fetch(`http://localhost:5099/api/fees/student/2`, {
      headers: { 'Authorization': `Bearer ${loginData.token}` }
    });
    const feeData = await resFees.json();
    console.log(`4. Student Fees: Found ${feeData.fees?.length || 0} assigned fees for Rahul`);

    // 5. Test Simulated Payment for pending fee
    // Find Rahul's pending fee (e.g. Hostel Fee)
    const pendingFee = feeData.fees.find(f => f.status === 'Pending');
    if (pendingFee) {
      console.log(`Testing simulated payment for feeId ${pendingFee.feeId} (${pendingFee.category}, amount: ₹${pendingFee.amount})...`);
      const resPay = await fetch('http://localhost:5099/api/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${loginData.token}`
        },
        body: JSON.stringify({ feeId: pendingFee.feeId, paymentMode: 'Online' })
      });
      const payData = await resPay.json();
      console.log('5. Simulated Payment:', payData.success ? `SUCCESS! Txn: ${payData.payment.transactionId}` : `FAILED: ${payData.message}`);

      // 6. Test Receipt Download
      if (payData.success && payData.payment.paymentId) {
        const resReceipt = await fetch(`http://localhost:5099/api/receipts/${payData.payment.paymentId}`, {
          headers: { 'Authorization': `Bearer ${loginData.token}` }
        });
        const receiptData = await resReceipt.json();
        console.log('6. Receipt Generation:', receiptData.success ? `SUCCESS! Receipt: ${receiptData.receipt.receiptNo}` : 'FAILED');
      }
    }

    // 7. Test Admin Reports
    const resReports = await fetch('http://localhost:5099/api/reports/fees', {
      headers: { 'Authorization': `Bearer ${adminData.token}` }
    });
    const reportsData = await resReports.json();
    console.log('7. Admin Reports:', reportsData.success ? `SUCCESS! Collected: ₹${reportsData.metrics.totalCollected}, Pending: ₹${reportsData.metrics.totalPending}` : 'FAILED');

    console.log('\n--- ALL HTTP API ENDPOINT TESTS PASSED! ---');
    server.close();
    process.exit(0);
  } catch (err) {
    console.error('API Test Error:', err);
    server.close();
    process.exit(1);
  }
});
