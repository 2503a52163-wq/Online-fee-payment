const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// POST /api/payments - Simulate Fee Payment (Student or Admin recording on behalf)
// MUST EXECUTE AS AN ACID TRANSACTION: INSERT PAYMENT + UPDATE STUDENTFEES
router.post('/', authenticateToken, async (req, res) => {
  let connection;
  try {
    const { feeId, studentId: requestedStudentId, paymentMode = 'Online', recordId } = req.body;

    // Student can only pay for themselves, Admin can record for anyone
    const studentId = req.user.role === 'admin' && requestedStudentId 
      ? parseInt(requestedStudentId, 10) 
      : req.user.userId;

    if (!feeId && !recordId) {
      return res.status(400).json({ success: false, message: 'Fee ID or Record ID is required.' });
    }

    // Get connection from pool for transaction
    connection = await db.getConnection();
    await connection.beginTransaction();

    // 1. Verify fee assignment and status inside transaction with FOR UPDATE lock
    let findQuery = 'SELECT sf.*, fs.category, fs.amount AS baseAmount FROM StudentFees sf JOIN FeeStructures fs ON sf.feeId = fs.feeId WHERE sf.studentId = ?';
    const params = [studentId];

    if (recordId) {
      findQuery += ' AND sf.recordId = ?';
      params.push(recordId);
    } else {
      findQuery += ' AND sf.feeId = ?';
      params.push(feeId);
    }

    findQuery += ' FOR UPDATE';

    const [assignedFees] = await connection.query(findQuery, params);

    if (assignedFees.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'No fee assignment found for this student.' });
    }

    const feeAssignment = assignedFees[0];

    // Check for duplicate payment: must not already be 'Paid'
    if (feeAssignment.status === 'Paid') {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'This fee is already marked as Paid. Duplicate payments are not allowed.' 
      });
    }

    const amountToPay = feeAssignment.amount;
    const actualFeeId = feeAssignment.feeId;

    // 2. Generate unique mock transaction ID
    // Format: TXN + timestamp + 4-digit random number
    const timestamp = Date.now();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const transactionId = `TXN${timestamp}${randomSuffix}`;

    const isAdmin = req.user.role === 'admin';

if (!['Online', 'Offline'].includes(paymentMode)) {
    await connection.rollback();

    return res.status(400).json({
        success: false,
        message: 'Invalid payment mode.'
    });
}

if (!isAdmin && paymentMode !== 'Online') {
    await connection.rollback();

    return res.status(403).json({
        success: false,
        message: 'Students can only make online simulated payments.'
    });
}

const validPaymentMode = paymentMode;

    // 3. Create payment record in Payments table
    const [paymentResult] = await connection.query(`
      INSERT INTO Payments (studentId, feeId, amountPaid, paymentMode, transactionId, paymentDate, status)
      VALUES (?, ?, ?, ?, ?, NOW(), 'Success')
    `, [studentId, actualFeeId, amountToPay, validPaymentMode, transactionId]);

    const newPaymentId = paymentResult.insertId;

    // 4. Update StudentFees status from Pending/Overdue to 'Paid'
    await connection.query(`
      UPDATE StudentFees 
      SET status = 'Paid' 
      WHERE recordId = ?
    `, [feeAssignment.recordId]);

    // Commit transaction
    await connection.commit();

    // Fetch student info for receipt response
    const [studentInfo] = await db.query('SELECT name, email, course, year FROM Users WHERE userId = ?', [studentId]);

    res.status(201).json({
      success: true,
      message: 'Payment Successful! Receipt generated.',
      payment: {
        paymentId: newPaymentId,
        studentId,
        studentName: studentInfo[0]?.name,
        studentEmail: studentInfo[0]?.email,
        course: studentInfo[0]?.course,
        year: studentInfo[0]?.year,
        feeId: actualFeeId,
        category: feeAssignment.category,
        amountPaid: amountToPay,
        paymentMode: validPaymentMode,
        transactionId,
        status: 'Success',
        paymentDate: new Date()
      }
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Payment processing error:', error);
    res.status(500).json({ success: false, message: 'Payment transaction failed. Transaction rolled back.', error: error.message });
  } finally {
    if (connection) connection.release();
  }
});

// GET /api/payments/student/:studentId - Get payment history for student
router.get('/student/:studentId', authenticateToken, async (req, res) => {
  try {
    const studentId = parseInt(req.params.studentId, 10);

    // Only allow student to view their own payments unless admin
    if (req.user.role === 'student' && req.user.userId !== studentId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const query = `
      SELECT 
        p.paymentId,
        p.studentId,
        p.feeId,
        p.amountPaid,
        p.paymentMode,
        p.transactionId,
        p.paymentDate,
        p.status,
        fs.category,
        u.name AS studentName,
        u.email AS studentEmail,
        u.course,
        u.year
      FROM Payments p
      JOIN FeeStructures fs ON p.feeId = fs.feeId
      JOIN Users u ON p.studentId = u.userId
      WHERE p.studentId = ?
      ORDER BY p.paymentDate DESC;
    `;

    const [rows] = await db.query(query, [studentId]);
    res.json({ success: true, payments: rows });
  } catch (error) {
    console.error('Error fetching student payments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payment history.', error: error.message });
  }
});

// GET /api/payments - Get all payments (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const query = `
      SELECT 
        p.paymentId,
        p.studentId,
        p.feeId,
        p.amountPaid,
        p.paymentMode,
        p.transactionId,
        p.paymentDate,
        p.status,
        fs.category,
        u.name AS studentName,
        u.email AS studentEmail,
        u.course,
        u.year
      FROM Payments p
      JOIN FeeStructures fs ON p.feeId = fs.feeId
      JOIN Users u ON p.studentId = u.userId
      ORDER BY p.paymentDate DESC;
    `;

    const [rows] = await db.query(query);
    res.json({ success: true, payments: rows, totalTransactions: rows.length });
  } catch (error) {
    console.error('Error fetching all payments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payments.', error: error.message });
  }
});

// PUT /api/payments/:id/status - Update payment status (Admin only)
router.put('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  let connection;
  try {
    const paymentId = parseInt(req.params.id, 10);
    const { status } = req.body;

    const validStatuses = ['Success', 'Failed', 'Pending'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ 
        success: false, 
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Fetch existing payment
    const [payments] = await connection.query('SELECT * FROM Payments WHERE paymentId = ? FOR UPDATE', [paymentId]);
    if (payments.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    const currentPayment = payments[0];

    // Update payment status
    await connection.query('UPDATE Payments SET status = ? WHERE paymentId = ?', [status, paymentId]);

    // If changing from Success to Failed/Pending, update StudentFees back to Pending (or vice-versa)
    if (status === 'Failed') {
      await connection.query(`
        UPDATE StudentFees 
        SET status = 'Pending' 
        WHERE studentId = ? AND feeId = ?
      `, [currentPayment.studentId, currentPayment.feeId]);
    } else if (status === 'Success') {
      await connection.query(`
        UPDATE StudentFees 
        SET status = 'Paid' 
        WHERE studentId = ? AND feeId = ?
      `, [currentPayment.studentId, currentPayment.feeId]);
    }

    await connection.commit();

    res.json({
      success: true,
      message: `Payment status successfully updated to ${status}.`,
      paymentId,
      status
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error updating payment status:', error);
    res.status(500).json({ success: false, message: 'Failed to update payment status.', error: error.message });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
