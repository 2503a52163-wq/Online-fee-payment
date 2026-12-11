-- ==========================================================
-- Online Fee Payment and Billing System
-- Database Schema for MySQL / MySQL Workbench
-- Problem Statement 33 (12-Hour Hackathon)
-- ==========================================================

CREATE DATABASE IF NOT EXISTS online_fee_payment;
USE online_fee_payment;

-- 1. USERS TABLE
DROP TABLE IF EXISTS Payments;
DROP TABLE IF EXISTS StudentFees;
DROP TABLE IF EXISTS FeeStructures;
DROP TABLE IF EXISTS Reports;
DROP TABLE IF EXISTS Users;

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

-- 2. FEE STRUCTURES TABLE
CREATE TABLE FeeStructures (
    feeId INT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(100) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    dueDate DATE NOT NULL
);

-- 3. STUDENT FEES TABLE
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

-- 4. PAYMENTS TABLE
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

-- 5. REPORTS TABLE
CREATE TABLE Reports (
    reportId INT AUTO_INCREMENT PRIMARY KEY,
    totalCollected DECIMAL(12,2) DEFAULT 0,
    totalPending DECIMAL(12,2) DEFAULT 0,
    generatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================================
-- Sample Data Insertion
-- ==========================================================

-- Fee Structures
INSERT INTO FeeStructures (category, amount, dueDate) VALUES
('Tuition Fee', 45000.00, '2026-12-15'),
('Hostel Fee', 20000.00, '2026-12-20'),
('Examination Fee', 3000.00, '2026-12-25'),
('Transport Fee', 10000.00, '2026-12-30'),
('Library & Lab Fee', 5000.00, '2026-11-01'); -- intentionally past dueDate for overdue testing

-- Verification Queries
SHOW TABLES;
DESCRIBE Users;
DESCRIBE FeeStructures;
DESCRIBE StudentFees;
DESCRIBE Payments;
DESCRIBE Reports;
SELECT * FROM FeeStructures;
