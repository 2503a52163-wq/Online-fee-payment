# Online Fee Payment and Billing System
**Problem Statement 33 • 12-Hour Hackathon Project**
*A production-ready full-stack educational billing portal built with Node.js, Express.js, MySQL Workbench, and Chart.js.*

---

## 🌟 Key Features

### 🎓 Student Portal
- **Secure Authentication**: Student registration and login with JWT and bcrypt hashed passwords.
- **Financial Dashboard**: Color-coded metric cards for **Total Fees**, **Paid Fees** (Green), **Pending Fees** (Red), and **Overdue Fees** (Yellow).
- **Simulated Payment Gateway**: One-click mock payments supporting Instant UPI, Credit/Debit Card, and Net Banking.
- **ACID Transaction Guarantee**: Atomic MySQL transactions ensure payment records and fee status updates are committed together.
- **Mock Transaction IDs**: Formatted dynamically as `TXN` + timestamp + random identifier (e.g., `TXN17946362461516958`).
- **Official Printable Receipts**: Digital invoices with institution branding, transaction metadata, amount in words, and printable layout (`window.print()` / PDF export).

### 🛡️ Administrator & Accounts Officer Portal
- **Executive Analytics**: Interactive charts using Chart.js:
  - Fee status collection ratio (Doughnut Chart)
  - Category-wise collection summary (Grouped Bar Chart)
  - Batch & Year-wise distribution (Bar Chart)
  - Payment channel breakdown (Pie Chart: Online vs. Offline)
- **Fee Structures Management**: Add, update, and delete institutional fee categories (Tuition, Hostel, Exam, Transport, Lab).
- **Flexible Fee Assignment**: Assign fee structures to individual students OR bulk-assign to entire batches by Course & Academic Year.
- **Student Records & Ledgers**: Comprehensive student database with live balance tracking.
- **Pending & Overdue Monitoring**: Direct view of outstanding student dues with offline payment collection capabilities.
- **Audit Log & Status Override**: Complete transaction journal with administrator status updates (`Success`, `Failed`, `Pending`).
- **Database Snapshot Reports**: Save financial snapshots to the `Reports` table in MySQL.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript | Responsive navy blue & white theme, modern card layout, CSS print stylesheet |
| **Backend** | Node.js + Express.js | RESTful APIs, JWT authentication, error handling, CORS |
| **Database** | MySQL (v8.0+) | 5 relational tables, ACID transactions, foreign keys |
| **DB Interface** | MySQL Workbench | Schema visualizer, query editor, data verification |
| **Charts** | Chart.js | Interactive canvas charts for financial analytics |
| **Security** | bcryptjs + jsonwebtoken | 10-round salt password hashing, Bearer JWT authorization |

---

## 🗄️ Database Schema Design

The application utilizes 5 relational tables inside the `online_fee_payment` database:

```mermaid
erDiagram
    Users ||--o{ StudentFees : "assigned"
    Users ||--o{ Payments : "pays"
    FeeStructures ||--o{ StudentFees : "defines"
    FeeStructures ||--o{ Payments : "for"

    Users {
        int userId PK
        string name
        enum role "student, admin"
        string email UK
        string password
        string course
        int year
        timestamp createdAt
    }

    FeeStructures {
        int feeId PK
        string category
        decimal amount
        date dueDate
    }

    StudentFees {
        int recordId PK
        int studentId FK
        int feeId FK
        decimal amount
        enum status "Pending, Paid, Overdue"
        timestamp assignedAt
    }

    Payments {
        int paymentId PK
        int studentId FK
        int feeId FK
        decimal amountPaid
        enum paymentMode "Online, Offline"
        string transactionId UK
        timestamp paymentDate
        enum status "Success, Failed, Pending"
    }

    Reports {
        int reportId PK
        decimal totalCollected
        decimal totalPending
        timestamp generatedAt
    }
```

---

## 🚀 Quick Setup & Installation

### Step 1: Open MySQL Workbench & Create Database
1. Open **MySQL Workbench** and connect to your local instance.
2. Open a new SQL query tab.
3. Open or paste the SQL script located at:
   `database/schema.sql`
4. Execute the SQL script (click the lightning icon).
5. Refresh the **Schemas** panel on the left; you will see `online_fee_payment` with all 5 tables.

### Step 2: Configure Backend Environment
Navigate to the `backend/` directory and configure `.env`:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=online_fee_payment
JWT_SECRET=super_secure_hackathon_jwt_secret_key_2026_xyz
INSTITUTION_NAME=SRU Institute of Engineering & Technology
```

### Step 3: Install Dependencies & Initialize Database
In VS Code terminal:
```bash
cd backend
npm install
npm run init-db
```
*This command creates all tables and populates realistic demo students, administrator credentials, fee structures, and sample payments.*

### Step 4: Start the Server
```bash
npm start
# or for live reloading:
npm run dev
```

Server output:
```text
=================================================
Online Fee Payment System running on port 5000
Frontend URL: http://localhost:5000
Database Test: http://localhost:5000/api/test-db
=================================================
```

Open your browser to:
**`http://localhost:5000`**

---

## 🔑 Demo Credentials (1-Click Login in UI)

For quick demonstration to hackathon judges, click the demo buttons on the login screen or enter:

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@college.edu` | `admin123` | Full access to reports, fee creation, student ledgers |
| **Student (Rahul)** | `rahul@college.edu` | `student123` | B.Tech CSE (Year 3), has Paid & Pending fees |
| **Student (Priya)** | `priya@college.edu` | `student123` | Information Technology (Year 2) |
| **Student (Amit)** | `amit@college.edu` | `student123` | ECE (Year 4), has an Overdue Library Fee |

---

## 🌐 API Route Specification

| Purpose | Method | Endpoint | Role | Description |
| :--- | :---: | :--- | :---: | :--- |
| **Register** | `POST` | `/api/auth/register` | Public | Create new student or admin account |
| **Login** | `POST` | `/api/auth/login` | Public | Authenticate and retrieve JWT token |
| **Add Fee Structure** | `POST` | `/api/fees/structure` | Admin | Define fee category, amount, and due date |
| **Get Fee Structures** | `GET` | `/api/fees/structures` | All | List all active institutional fee structures |
| **Assign Fee** | `POST` | `/api/fees/assign` | Admin | Assign fee to student(s) or bulk by Course/Year |
| **View My Fees** | `GET` | `/api/fees/student/:studentId` | Student/Admin | Get fee breakdown with status badges |
| **Pay Fee (Simulated)**| `POST` | `/api/payments` | Student | ACID transaction: insert payment + mark fee Paid |
| **Payment History** | `GET` | `/api/payments/student/:studentId` | Student/Admin | View student transaction records |
| **Update Payment Status**| `PUT` | `/api/payments/:id/status` | Admin | Modify payment status (Success/Failed/Pending) |
| **Pending Fees** | `GET` | `/api/fees/pending` | Admin | View all outstanding student dues |
| **Fee Reports** | `GET` | `/api/reports/fees` | Admin | Analytics, metrics, and chart data |
| **Download Receipt** | `GET` | `/api/receipts/:paymentId` | Student/Admin | Full receipt data with institution seal |

---

## 🔍 Verifying Payments in MySQL Workbench

After performing a simulated payment on the website, verify the database directly in MySQL Workbench by executing:

```sql
USE online_fee_payment;

-- 1. Check all payment transactions
SELECT * FROM Payments ORDER BY paymentDate DESC;

-- 2. Check student fee status update (Pending -> Paid)
SELECT * FROM StudentFees;

-- 3. Calculate total fees collected
SELECT SUM(amountPaid) AS totalCollected 
FROM Payments 
WHERE status = 'Success';

-- 4. Calculate total outstanding pending & overdue fees
SELECT SUM(amount) AS totalPending 
FROM StudentFees 
WHERE status IN ('Pending', 'Overdue');

-- 5. Student-wise detailed payment verification join
SELECT 
    u.name AS studentName, 
    f.category AS feeCategory, 
    sf.amount, 
    sf.status AS feeStatus, 
    p.transactionId, 
    p.amountPaid, 
    p.paymentDate 
FROM StudentFees sf 
JOIN Users u ON sf.studentId = u.userId 
JOIN FeeStructures f ON sf.feeId = f.feeId 
LEFT JOIN Payments p ON p.studentId = sf.studentId 
    AND p.feeId = sf.feeId 
    AND p.status = 'Success';
```

---

## 💡 Hackathon Evaluation Highlights

1. **ACID Transaction Safety**: Implemented using `connection.beginTransaction()`, `connection.commit()`, and `connection.rollback()` in `backend/routes/payments.js` with `FOR UPDATE` row locks to prevent duplicate submissions or race conditions.
2. **Modern Ed-Tech Design**: Navy blue (`#0f2744`) corporate styling, color-coded badges (Green = Paid, Red = Pending, Yellow = Overdue), and smooth animations.
3. **Automated Overdue Status**: Dynamic checking compares `dueDate < CURDATE()` to transition pending fees to overdue.
4. **Official Print Invoices**: Clean `@media print` styling formats the receipt modal for standard A4 paper or PDF download.
