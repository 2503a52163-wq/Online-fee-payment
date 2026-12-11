const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/students - List all students with fee stats (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const query = `
      SELECT 
        u.userId,
        u.name,
        u.email,
        u.course,
        u.year,
        u.createdAt,
        COALESCE(SUM(sf.amount), 0) AS totalFees,
        COALESCE(SUM(CASE WHEN sf.status = 'Paid' THEN sf.amount ELSE 0 END), 0) AS paidFees,
        COALESCE(SUM(CASE WHEN sf.status = 'Pending' THEN sf.amount ELSE 0 END), 0) AS pendingFees,
        COALESCE(SUM(CASE WHEN sf.status = 'Overdue' THEN sf.amount ELSE 0 END), 0) AS overdueFees
      FROM Users u
      LEFT JOIN StudentFees sf ON u.userId = sf.studentId
      WHERE u.role = 'student'
      GROUP BY u.userId
      ORDER BY u.name ASC;
    `;

    const [rows] = await db.query(query);
    res.json({ success: true, students: rows, total: rows.length });
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch students.', error: error.message });
  }
});

// POST /api/students - Add student manually by admin
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, email, password = 'student123', course, year = 1 } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const [existing] = await db.query('SELECT userId FROM Users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'A user with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO Users (name, role, email, password, course, year) VALUES (?, "student", ?, ?, ?, ?)',
      [name.trim(), cleanEmail, hashedPassword, course ? course.trim() : 'General', parseInt(year, 10) || 1]
    );

    res.status(201).json({
      success: true,
      message: 'Student added successfully.',
      student: {
        userId: result.insertId,
        name: name.trim(),
        email: cleanEmail,
        course,
        year
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to add student.', error: error.message });
  }
});

module.exports = router;
