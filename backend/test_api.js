const db = require('./db');

async function testBackend() {
  console.log('--- Running Backend Verification Tests ---');

  try {
    // 1. Database Connection Test
    const [dbTest] = await db.query('SELECT DATABASE() AS dbName, VERSION() AS version');
    console.log('✓ Database Connection: OK - Connected to:', dbTest[0].dbName, 'MySQL v' + dbTest[0].version);

    // 2. Users verification
    const [users] = await db.query('SELECT userId, name, role, email FROM Users');
    console.log(`✓ Users Table: OK (${users.length} users registered)`);

    // 3. FeeStructures verification
    const [fees] = await db.query('SELECT * FROM FeeStructures');
    console.log(`✓ FeeStructures Table: OK (${fees.length} fee structures found)`);

    // 4. StudentFees verification
    const [studentFees] = await db.query('SELECT * FROM StudentFees');
    console.log(`✓ StudentFees Table: OK (${studentFees.length} assigned fees found)`);

    // 5. Payments verification
    const [payments] = await db.query('SELECT * FROM Payments');
    console.log(`✓ Payments Table: OK (${payments.length} payment records found)`);

    // 6. Reports verification
    const [reports] = await db.query('SELECT * FROM Reports');
    console.log(`✓ Reports Table: OK (${reports.length} snapshot records found)`);

    console.log('--- ALL BACKEND DATABASE CHECKS PASSED ---');
    process.exit(0);
  } catch (err) {
    console.error('Test Failed:', err);
    process.exit(1);
  }
}

testBackend();
