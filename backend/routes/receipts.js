const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

// GET /api/receipts/:paymentId - Get receipt details
router.get('/:paymentId', authenticateToken, async (req, res) => {
  try {
    const paymentId = parseInt(req.params.paymentId, 10);

    const query = `
      SELECT 
        p.paymentId,
        p.studentId,
        p.feeId,
        p.amountPaid,
        p.paymentMode,
        p.transactionId,
        p.paymentDate,
        p.status AS paymentStatus,
        fs.category AS feeCategory,
        fs.dueDate,
        u.name AS studentName,
        u.email AS studentEmail,
        u.course,
        u.year
      FROM Payments p
      JOIN FeeStructures fs ON p.feeId = fs.feeId
      JOIN Users u ON p.studentId = u.userId
      WHERE p.paymentId = ?;
    `;

    const [rows] = await db.query(query, [paymentId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }

    const receipt = rows[0];

    // Authorization check
    if (req.user.role === 'student' && req.user.userId !== receipt.studentId) {
      return res.status(403).json({ success: false, message: 'Access denied. You can only view your own receipts.' });
    }

    const institutionName = process.env.INSTITUTION_NAME || 'SRU Institute of Engineering & Technology';

    res.json({
      success: true,
      receipt: {
        receiptNo: `REC-${receipt.paymentId.toString().padStart(6, '0')}`,
        institutionName,
        institutionAddress: 'Technology Campus, Knowledge City, Hyderabad - 500081',
        paymentId: receipt.paymentId,
        transactionId: receipt.transactionId,
        paymentDate: receipt.paymentDate,
        paymentMode: receipt.paymentMode,
        status: receipt.paymentStatus,
        amountPaid: parseFloat(receipt.amountPaid),
        student: {
          studentId: receipt.studentId,
          name: receipt.studentName,
          email: receipt.studentEmail,
          course: receipt.course,
          year: receipt.year
        },
        fee: {
          feeId: receipt.feeId,
          category: receipt.feeCategory,
          dueDate: receipt.dueDate
        }
      }
    });
  } catch (error) {
    console.error('Error fetching receipt:', error);
    res.status(500).json({ success: false, message: 'Failed to generate receipt.', error: error.message });
  }
});

module.exports = router;
