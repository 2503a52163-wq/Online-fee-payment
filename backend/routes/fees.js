const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Helper to update overdue status for fees past due date that are still 'Pending'
async function refreshOverdueStatus() {
  try {
    await db.query(`
      UPDATE StudentFees sf
      JOIN FeeStructures fs ON sf.feeId = fs.feeId
      SET sf.status = 'Overdue'
      WHERE sf.status = 'Pending' AND fs.dueDate < CURDATE();
    `);
  } catch (err) {
    console.warn('Could not auto-refresh overdue status:', err.message);
  }
}

// ==========================================
// FEE STRUCTURE MANAGEMENT
// ==========================================

// GET /api/fees/structures - Get all fee structures
router.get('/structures', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM FeeStructures ORDER BY dueDate ASC');
    res.json({ success: true, structures: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch fee structures.', error: error.message });
  }
});

// POST /api/fees/structure - Add fee structure (Admin only)
router.post('/structure', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { category, amount, dueDate } = req.body;

    if (!category || !amount || !dueDate) {
      return res.status(400).json({ success: false, message: 'Category, amount, and due date are required.' });
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Amount must be a positive number.' });
    }

    const [result] = await db.query(
      'INSERT INTO FeeStructures (category, amount, dueDate) VALUES (?, ?, ?)',
      [category.trim(), parsedAmount, dueDate]
    );

    const [newStructure] = await db.query('SELECT * FROM FeeStructures WHERE feeId = ?', [result.insertId]);

    res.status(201).json({
      success: true,
      message: 'Fee structure created successfully.',
      feeStructure: newStructure[0]
    });
  } catch (error) {
    console.error('Error adding fee structure:', error);
    res.status(500).json({ success: false, message: 'Failed to add fee structure.', error: error.message });
  }
});

// PUT /api/fees/structure/:id - Update fee structure (Admin only)
router.put('/structure/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { category, amount, dueDate } = req.body;

    if (!category || !amount || !dueDate) {
      return res.status(400).json({ success: false, message: 'Category, amount, and due date are required.' });
    }

    const [result] = await db.query(
      'UPDATE FeeStructures SET category = ?, amount = ?, dueDate = ? WHERE feeId = ?',
      [category.trim(), parseFloat(amount), dueDate, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Fee structure not found.' });
    }

    res.json({ success: true, message: 'Fee structure updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update fee structure.', error: error.message });
  }
});

// DELETE /api/fees/structure/:id - Delete fee structure (Admin only)
router.delete('/structure/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM FeeStructures WHERE feeId = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Fee structure not found.' });
    }

    res.json({ success: true, message: 'Fee structure deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete fee structure.', error: error.message });
  }
});

// ==========================================
// FEE ASSIGNMENT
// ==========================================

// POST /api/fees/assign - Assign fee to student(s) (Admin only)
// Supports assigning to an individual student OR bulk assignment by course and year
router.post('/assign', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { feeId, studentId, course, year, amount } = req.body;

    if (!feeId) {
      return res.status(400).json({ success: false, message: 'Fee structure ID (feeId) is required.' });
    }

    // Get fee structure details
    const [structures] = await db.query('SELECT * FROM FeeStructures WHERE feeId = ?', [feeId]);
    if (structures.length === 0) {
      return res.status(404).json({ success: false, message: 'Fee structure not found.' });
    }
    const feeStructure = structures[0];
    const assignAmount = amount !== undefined && amount !== null ? parseFloat(amount) : feeStructure.amount;

    let targetStudentIds = [];

    if (studentId) {
      // Assign to specific student
      const [student] = await db.query('SELECT userId FROM Users WHERE userId = ? AND role = "student"', [studentId]);
      if (student.length === 0) {
        return res.status(404).json({ success: false, message: 'Student not found.' });
      }
      targetStudentIds.push(student[0].userId);
    } else if (course || year) {
      // Bulk assign by course / year
      let query = 'SELECT userId FROM Users WHERE role = "student"';
      const params = [];

      if (course && course !== 'All') {
        query += ' AND course = ?';
        params.push(course);
      }
      if (year && year !== 'All') {
        query += ' AND year = ?';
        params.push(parseInt(year, 10));
      }

      const [students] = await db.query(query, params);
      targetStudentIds = students.map(s => s.userId);
    } else {
      // If neither specified, assign to all students
      const [allStudents] = await db.query('SELECT userId FROM Users WHERE role = "student"');
      targetStudentIds = allStudents.map(s => s.userId);
    }

    if (targetStudentIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No eligible students found for assignment criteria.' });
    }

    let assignedCount = 0;
    let skippedCount = 0;

    for (const sId of targetStudentIds) {
      // Check if already assigned and pending/paid
      const [existing] = await db.query(
        'SELECT recordId FROM StudentFees WHERE studentId = ? AND feeId = ?',
        [sId, feeId]
      );

      if (existing.length === 0) {
        // Initial status: if dueDate < CURDATE(), assign as Overdue, else Pending
        const isOverdue = new Date(feeStructure.dueDate) < new Date();
        const initialStatus = isOverdue ? 'Overdue' : 'Pending';

        await db.query(
          'INSERT INTO StudentFees (studentId, feeId, amount, status) VALUES (?, ?, ?, ?)',
          [sId, feeId, assignAmount, initialStatus]
        );
        assignedCount++;
      } else {
        skippedCount++;
      }
    }

    res.status(201).json({
      success: true,
      message: `Fee assigned successfully to ${assignedCount} student(s). (${skippedCount} already had this fee assigned)`,
      assignedCount,
      skippedCount
    });
  } catch (error) {
    console.error('Error assigning fees:', error);
    res.status(500).json({ success: false, message: 'Failed to assign fee.', error: error.message });
  }
});

// ==========================================
// STUDENT FEE DETAILS
// ==========================================

// GET /api/fees/student/:studentId - View student's assigned fees
router.get('/student/:studentId', authenticateToken, async (req, res) => {
  try {
    const studentId = parseInt(req.params.studentId, 10);

    // Authorization: student can only view their own fees unless admin
    if (req.user.role === 'student' && req.user.userId !== studentId) {
      return res.status(403).json({ success: false, message: 'Access denied. You can only view your own fees.' });
    }

    // Refresh overdue status first
    await refreshOverdueStatus();

    const query = `
      SELECT 
        sf.recordId,
        sf.studentId,
        sf.feeId,
        sf.amount,
        sf.status,
        sf.assignedAt,
        fs.category,
        fs.dueDate,
        u.name AS studentName,
        u.email AS studentEmail,
        u.course,
        u.year,
        p.transactionId,
        p.paymentDate,
        p.paymentMode
      FROM StudentFees sf
      JOIN FeeStructures fs ON sf.feeId = fs.feeId
      JOIN Users u ON sf.studentId = u.userId
      LEFT JOIN Payments p ON p.studentId = sf.studentId AND p.feeId = sf.feeId AND p.status = 'Success'
      WHERE sf.studentId = ?
      ORDER BY 
        CASE sf.status 
          WHEN 'Overdue' THEN 1 
          WHEN 'Pending' THEN 2 
          WHEN 'Paid' THEN 3 
          ELSE 4 
        END,
        fs.dueDate ASC;
    `;

    const [rows] = await db.query(query, [studentId]);
    res.json({ success: true, fees: rows });
  } catch (error) {
    console.error('Error fetching student fees:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch student fees.', error: error.message });
  }
});

// GET /api/fees/summary/:studentId - Get fee metrics for student dashboard
router.get('/summary/:studentId', authenticateToken, async (req, res) => {
  try {
    const studentId = parseInt(req.params.studentId, 10);

    if (req.user.role === 'student' && req.user.userId !== studentId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await refreshOverdueStatus();

    const [summary] = await db.query(`
      SELECT 
        COALESCE(SUM(amount), 0) AS totalFees,
        COALESCE(SUM(CASE WHEN status = 'Paid' THEN amount ELSE 0 END), 0) AS paidFees,
        COALESCE(SUM(CASE WHEN status = 'Pending' THEN amount ELSE 0 END), 0) AS pendingFees,
        COALESCE(SUM(CASE WHEN status = 'Overdue' THEN amount ELSE 0 END), 0) AS overdueFees
      FROM StudentFees
      WHERE studentId = ?
    `, [studentId]);

    res.json({
      success: true,
      summary: {
        totalFees: parseFloat(summary[0].totalFees),
        paidFees: parseFloat(summary[0].paidFees),
        pendingFees: parseFloat(summary[0].pendingFees),
        overdueFees: parseFloat(summary[0].overdueFees),
        effectivePending: parseFloat(summary[0].pendingFees) + parseFloat(summary[0].overdueFees)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch fee summary.', error: error.message });
  }
});

// GET /api/fees/pending - View all pending & overdue fees across all students (Admin only)
router.get('/pending', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await refreshOverdueStatus();

    const query = `
      SELECT 
        sf.recordId,
        sf.studentId,
        sf.feeId,
        sf.amount,
        sf.status,
        sf.assignedAt,
        fs.category,
        fs.dueDate,
        u.name AS studentName,
        u.email AS studentEmail,
        u.course,
        u.year
      FROM StudentFees sf
      JOIN FeeStructures fs ON sf.feeId = fs.feeId
      JOIN Users u ON sf.studentId = u.userId
      WHERE sf.status IN ('Pending', 'Overdue')
      ORDER BY fs.dueDate ASC, u.name ASC;
    `;

    const [rows] = await db.query(query);
    res.json({ success: true, pendingFees: rows, count: rows.length });
  } catch (error) {
    console.error('Error fetching pending fees:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending fees.', error: error.message });
  }
});

module.exports = router;
