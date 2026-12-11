const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function initDatabase() {
  console.log('Connecting to MySQL Server to initialize database...');

  // Connect without DB name first to create database
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  });

  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'online_fee_payment'}\`;`);
    console.log(`Database '${process.env.DB_NAME || 'online_fee_payment'}' ready.`);
    await connection.query(`USE \`${process.env.DB_NAME || 'online_fee_payment'}\`;`);

    // Disable foreign keys temporarily for recreation
    await connection.query('SET FOREIGN_KEY_CHECKS = 0;');
    await connection.query('DROP TABLE IF EXISTS Payments;');
    await connection.query('DROP TABLE IF EXISTS StudentFees;');
    await connection.query('DROP TABLE IF EXISTS FeeStructures;');
    await connection.query('DROP TABLE IF EXISTS Reports;');
    await connection.query('DROP TABLE IF EXISTS Users;');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1;');

    console.log('Creating tables...');

    // 1. Users Table
    await connection.query(`
      CREATE TABLE Users (
        userId INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
        email VARCHAR(150) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        course VARCHAR(100),
        year INT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. FeeStructures Table
    await connection.query(`
      CREATE TABLE FeeStructures (
        feeId INT AUTO_INCREMENT PRIMARY KEY,
        category VARCHAR(100) NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        dueDate DATE NOT NULL
      );
    `);

    // 3. StudentFees Table
    await connection.query(`
      CREATE TABLE StudentFees (
        recordId INT AUTO_INCREMENT PRIMARY KEY,
        studentId INT NOT NULL,
        feeId INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        status ENUM('Pending', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
        assignedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (studentId) REFERENCES Users(userId) ON DELETE CASCADE,
        FOREIGN KEY (feeId) REFERENCES FeeStructures(feeId) ON DELETE CASCADE
      );
    `);

    // 4. Payments Table
    await connection.query(`
      CREATE TABLE Payments (
        paymentId INT AUTO_INCREMENT PRIMARY KEY,
        studentId INT NOT NULL,
        feeId INT NOT NULL,
        amountPaid DECIMAL(10,2) NOT NULL,
        paymentMode ENUM('Online', 'Offline') NOT NULL,
        transactionId VARCHAR(100) UNIQUE,
        paymentDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status ENUM('Success', 'Failed', 'Pending') NOT NULL DEFAULT 'Pending',
        FOREIGN KEY (studentId) REFERENCES Users(userId) ON DELETE CASCADE,
        FOREIGN KEY (feeId) REFERENCES FeeStructures(feeId) ON DELETE CASCADE
      );
    `);

    // 5. Reports Table
    await connection.query(`
      CREATE TABLE Reports (
        reportId INT AUTO_INCREMENT PRIMARY KEY,
        totalCollected DECIMAL(12,2) DEFAULT 0,
        totalPending DECIMAL(12,2) DEFAULT 0,
        generatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('All 5 tables created successfully.');

    // Seed Sample Users
    const hashedAdminPass = await bcrypt.hash('admin123', 10);
    const hashedStudentPass = await bcrypt.hash('student123', 10);

    const [adminResult] = await connection.query(`
      INSERT INTO Users (name, role, email, password, course, year)
      VALUES 
      ('System Administrator', 'admin', 'admin@college.edu', ?, 'Administration', 0);
    `, [hashedAdminPass]);

    const [studentsResult] = await connection.query(`
      INSERT INTO Users (name, role, email, password, course, year)
      VALUES 
      ('Rahul Sharma', 'student', 'rahul@college.edu', ?, 'Computer Science & Engineering', 3),
      ('Priya Patel', 'student', 'priya@college.edu', ?, 'Information Technology', 2),
      ('Amit Kumar', 'student', 'amit@college.edu', ?, 'Electronics & Communication', 4),
      ('Sneha Reddy', 'student', 'sneha@college.edu', ?, 'Computer Science & Engineering', 3);
    `, [hashedStudentPass, hashedStudentPass, hashedStudentPass, hashedStudentPass]);

    console.log('Sample Users seeded (Admin: admin@college.edu / admin123, Students: rahul/priya/amit/sneha @college.edu / student123)');

    // Seed FeeStructures
    await connection.query(`
      INSERT INTO FeeStructures (category, amount, dueDate) VALUES
      ('Tuition Fee', 45000.00, '2026-12-15'),
      ('Hostel Fee', 20000.00, '2026-12-20'),
      ('Examination Fee', 3000.00, '2026-12-25'),
      ('Transport Fee', 10000.00, '2026-12-30'),
      ('Library & Laboratory Fee', 4500.00, '2026-10-15');
    `);
    console.log('Fee Structures seeded.');

    // Assign Fees to Students
    // Rahul (userId 2): Tuition (Paid), Hostel (Pending), Exam (Pending)
    // Priya (userId 3): Tuition (Pending), Exam (Paid)
    // Amit (userId 4): Tuition (Pending), Library (Overdue)
    // Sneha (userId 5): Tuition (Pending), Hostel (Pending), Exam (Pending)
    await connection.query(`
      INSERT INTO StudentFees (studentId, feeId, amount, status, assignedAt) VALUES
      (2, 1, 45000.00, 'Paid', NOW() - INTERVAL 10 DAY),
      (2, 2, 20000.00, 'Pending', NOW() - INTERVAL 8 DAY),
      (2, 3, 3000.00, 'Pending', NOW() - INTERVAL 5 DAY),
      (3, 1, 45000.00, 'Pending', NOW() - INTERVAL 7 DAY),
      (3, 3, 3000.00, 'Paid', NOW() - INTERVAL 6 DAY),
      (4, 1, 45000.00, 'Pending', NOW() - INTERVAL 12 DAY),
      (4, 5, 4500.00, 'Overdue', NOW() - INTERVAL 40 DAY),
      (5, 1, 45000.00, 'Pending', NOW() - INTERVAL 2 DAY),
      (5, 2, 20000.00, 'Pending', NOW() - INTERVAL 2 DAY),
      (5, 3, 3000.00, 'Pending', NOW() - INTERVAL 2 DAY);
    `);
    console.log('Student Fees assigned.');

    // Seed Completed Payments
    const txn1 = 'TXN' + (Date.now() - 864000000);
    const txn2 = 'TXN' + (Date.now() - 518400000);
    await connection.query(`
      INSERT INTO Payments (studentId, feeId, amountPaid, paymentMode, transactionId, paymentDate, status) VALUES
      (2, 1, 45000.00, 'Online', ?, NOW() - INTERVAL 10 DAY, 'Success'),
      (3, 3, 3000.00, 'Online', ?, NOW() - INTERVAL 6 DAY, 'Success');
    `, [txn1, txn2]);
    console.log('Sample payments recorded.');

    // Seed initial report snapshot
    const [[stats]] = await connection.query(`
      SELECT 
        (SELECT COALESCE(SUM(amountPaid), 0) FROM Payments WHERE status = 'Success') AS totalCollected,
        (SELECT COALESCE(SUM(amount), 0) FROM StudentFees WHERE status IN ('Pending', 'Overdue')) AS totalPending;
    `);
    await connection.query(`
      INSERT INTO Reports (totalCollected, totalPending) VALUES (?, ?);
    `, [stats.totalCollected, stats.totalPending]);
    console.log(`Initial Report snapshot created: Collected = ₹${stats.totalCollected}, Pending = ₹${stats.totalPending}`);

    console.log('Database initialization & seeding completed successfully!');
  } catch (err) {
    console.error('Error initializing database:', err);
  } finally {
    await connection.end();
  }
}

initDatabase();
