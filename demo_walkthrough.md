# 2-Minute Demo Video & Judge Presentation Script
## Problem Statement 33: Online Fee Payment and Billing System

Use this exact step-by-step walkthrough to record your demo video or perform your live pitch in front of the hackathon evaluators.

---

### Step 1: Open the Application (0:00 - 0:20)
1. Start the server in VS Code:
   ```bash
   cd backend
   npm start
   ```
2. Open your browser to `http://localhost:5000`.
3. Point out the clean Navy Blue & White interface, technology badges, and demo 1-click pills.
4. Mention to judges: *"We have integrated 1-click demo logins so you can seamlessly test both the Student and Admin workflows."*

---

### Step 2: Student Fee Payment Simulation (0:20 - 0:50)
1. Click **Student (Rahul)** demo pill -> Click **Sign In to Dashboard**.
2. Show the Student Dashboard:
   - Point out the 4 color-coded metric cards: Total Fees, Paid Fees (Green), Pending Fees (Red), Overdue Fees (Yellow).
   - Point out the urgent fee notice banner.
3. Click on **Fee Details & Pay** in the sidebar.
4. Show the table with statuses:
   - Notice that Tuition Fee is **Paid (Green)** with a "View Receipt" button.
   - Notice that Examination Fee is **Pending (Red)** with a "Pay Now" button.
5. Click **Pay Now** on the pending Examination Fee (₹3,000.00).
6. In the checkout modal:
   - Select **Instant UPI** or **Card**.
   - Click **Authorize & Pay ₹3,000.00**.
7. Animate the success modal:
   - Point out the generated Transaction ID (e.g. `TXN179463...`).
   - Click **View & Print Receipt**.
8. Display the official receipt:
   - Show the Institution logo, receipt number, student name, roll number, amount in words, mock QR code, and accounts stamp.
   - Click **Print / Save PDF** to demonstrate the standard printable invoice layout.

---

### Step 3: Admin Reports & Analytics (0:50 - 1:30)
1. Click **Logout** at the top right.
2. Click **Administrator** demo pill -> Click **Sign In to Dashboard**.
3. Point out the live Admin Analytics dashboard:
   - Note that **Total Collected** has instantly updated to reflect the ₹3,000 payment made by Rahul!
   - Highlight the **4 interactive Chart.js visualizations**:
     - Fee Collection Ratio (Status Doughnut)
     - Category-wise Collection Summary (Bar Chart)
     - Department & Batch Distribution (Bar Chart)
     - Online vs Offline Channel Breakdown (Pie Chart)
4. Click **Fee Structures** in the sidebar:
   - Show active categories (Tuition, Hostel, Exam, Transport, Lab).
   - Demonstrate adding a new fee structure (e.g. "Sports & Cultural Fee" - ₹2,000 - Due Dec 31).
5. Click **Fee Assignment** in the sidebar:
   - Demonstrate bulk fee assignment to all 3rd Year CSE students with 1 click.
6. Click **Pending & Overdue** in the sidebar:
   - Show filtering by Overdue only (Yellow badge) or Pending only (Red badge).
7. Click **All Transactions**:
   - Show the live transaction journal, matching transaction IDs and student records.

---

### Step 4: MySQL Workbench Verification (1:30 - 2:00)
1. Switch to **MySQL Workbench**.
2. Run the query:
   ```sql
   USE online_fee_payment;
   SELECT * FROM Payments ORDER BY paymentDate DESC;
   ```
3. Show the judges the actual row physically inserted in the `Payments` table with the exact `transactionId` and timestamp generated on the frontend.
4. Run:
   ```sql
   SELECT u.name, fs.category, sf.amount, sf.status 
   FROM StudentFees sf
   JOIN Users u ON sf.studentId = u.userId
   JOIN FeeStructures fs ON sf.feeId = fs.feeId
   WHERE u.email = 'rahul@college.edu';
   ```
5. Show how Rahul's fee status was atomically updated to `Paid`.
6. Conclude: *"This confirms that our application enforces full ACID transaction integrity between the payment gateway and MySQL database."*
