const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/reports/fees - Complete Fee & Analytics Report (Admin only)
router.get('/fees', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // 1. Overall Key Metric Cards
    const [[metrics]] = await db.query(`
      SELECT 
        (SELECT COUNT(*) FROM Users WHERE role = 'student') AS totalStudents,
        (SELECT COALESCE(SUM(amountPaid), 0) FROM Payments WHERE status = 'Success') AS totalCollected,
        (SELECT COALESCE(SUM(amount), 0) FROM StudentFees WHERE status = 'Pending') AS totalPending,
        (SELECT COALESCE(SUM(amount), 0) FROM StudentFees WHERE status = 'Overdue') AS totalOverdue,
        (SELECT COUNT(*) FROM Payments WHERE status = 'Success') AS totalTransactions;
    `);

    // 2. Category-wise Fee Collection Summary
    const [categorySummary] = await db.query(`
      SELECT 
        fs.category,
        COALESCE(SUM(sf.amount), 0) AS totalAssigned,
        COALESCE(SUM(CASE WHEN sf.status = 'Paid' THEN sf.amount ELSE 0 END), 0) AS collected,
        COALESCE(SUM(CASE WHEN sf.status = 'Pending' THEN sf.amount ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN sf.status = 'Overdue' THEN sf.amount ELSE 0 END), 0) AS overdue,
        COUNT(sf.recordId) AS studentCount
      FROM FeeStructures fs
      LEFT JOIN StudentFees sf ON fs.feeId = sf.feeId
      GROUP BY fs.feeId, fs.category
      ORDER BY totalAssigned DESC;
    `);

    // 3. Batch / Year-wise Fee Collection Summary
    const [batchSummary] = await db.query(`
      SELECT 
        CONCAT(u.course, ' - Year ', u.year) AS batchName,
        u.course,
        u.year,
        COALESCE(SUM(sf.amount), 0) AS totalAssigned,
        COALESCE(SUM(CASE WHEN sf.status = 'Paid' THEN sf.amount ELSE 0 END), 0) AS collected,
        COALESCE(SUM(CASE WHEN sf.status = 'Pending' THEN sf.amount ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN sf.status = 'Overdue' THEN sf.amount ELSE 0 END), 0) AS overdue,
        COUNT(DISTINCT u.userId) AS studentCount
      FROM Users u
      LEFT JOIN StudentFees sf ON u.userId = sf.studentId
      WHERE u.role = 'student'
      GROUP BY u.course, u.year
      ORDER BY u.course ASC, u.year ASC;
    `);

    // 4. Payment Mode Breakdown (Online vs Offline)
    const [paymentModes] = await db.query(`
      SELECT 
        paymentMode,
        COUNT(*) AS transactionCount,
        COALESCE(SUM(amountPaid), 0) AS totalAmount
      FROM Payments
      WHERE status = 'Success'
      GROUP BY paymentMode;
    `);

    // 5. Recent 7-Day Payment Trend
    const [recentTrend] = await db.query(`
      SELECT 
        DATE(paymentDate) AS date,
        COUNT(*) AS count,
        COALESCE(SUM(amountPaid), 0) AS dailyTotal
      FROM Payments
      WHERE status = 'Success' AND paymentDate >= NOW() - INTERVAL 14 DAY
      GROUP BY DATE(paymentDate)
      ORDER BY date ASC;
    `);

    res.json({
      success: true,
      metrics: {
        totalStudents: parseInt(metrics.totalStudents, 10),
        totalCollected: parseFloat(metrics.totalCollected),
        totalPending: parseFloat(metrics.totalPending),
        totalOverdue: parseFloat(metrics.totalOverdue),
        totalOutstanding: parseFloat(metrics.totalPending) + parseFloat(metrics.totalOverdue),
        totalTransactions: parseInt(metrics.totalTransactions, 10)
      },
      categorySummary,
      batchSummary,
      paymentModes,
      recentTrend
    });
  } catch (error) {
    console.error('Error generating fee reports:', error);
    res.status(500).json({ success: false, message: 'Failed to generate reports.', error: error.message });
  }
});

// POST /api/reports/snapshot - Save current snapshot in Reports table
router.post('/snapshot', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [[stats]] = await db.query(`
      SELECT 
        (SELECT COALESCE(SUM(amountPaid), 0) FROM Payments WHERE status = 'Success') AS totalCollected,
        (SELECT COALESCE(SUM(amount), 0) FROM StudentFees WHERE status IN ('Pending', 'Overdue')) AS totalPending;
    `);

    const [result] = await db.query(`
      INSERT INTO Reports (totalCollected, totalPending, generatedAt)
      VALUES (?, ?, NOW());
    `, [stats.totalCollected, stats.totalPending]);

    res.status(201).json({
      success: true,
      message: 'Report snapshot saved successfully.',
      snapshot: {
        reportId: result.insertId,
        totalCollected: parseFloat(stats.totalCollected),
        totalPending: parseFloat(stats.totalPending),
        generatedAt: new Date()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to save snapshot.', error: error.message });
  }
});

// GET /api/reports/snapshots - List historical snapshots from Reports table
router.get('/snapshots', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Reports ORDER BY generatedAt DESC LIMIT 20');
    res.json({ success: true, snapshots: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch snapshots.', error: error.message });
  }
});

module.exports = router;
