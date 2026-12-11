
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const db = require('./db');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static assets
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Database connection test
app.get('/api/test-db', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT DATABASE() AS databaseName, VERSION() AS version'
        );

        res.json({
            success: true,
            message: 'MySQL connected successfully',
            database: rows[0].databaseName,
            mysqlVersion: rows[0].version
        });
    } catch (error) {
        console.error('Database connection failed:', error);

        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/receipts', require('./routes/receipts'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/students', require('./routes/students'));

// Root endpoint
app.get('/', (req, res) => {
    res.sendFile(
        path.join(frontendPath, 'index.html'),
        (err) => {
            if (err) {
                res.send(
                    'Online Fee Payment System API is running!'
                );
            }
        }
    );
});

// API 404 handler - Express 5 compatible
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found.'
    });
});

// General error handler
app.use((err, req, res, next) => {
    console.error('Server Error:', err);

    res.status(500).json({
        success: false,
        message: 'Internal server error'
    });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log('==============================================');
    console.log('ONLINE FEE PAYMENT SYSTEM');
    console.log(`Server running: http://localhost:${PORT}`);
    console.log(`Database test: http://localhost:${PORT}/api/test-db`);
    console.log('==============================================');
});
