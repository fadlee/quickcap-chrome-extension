// example-server.js - Example Node.js/Express server for receiving screenshots
// This is a complete example server that can receive and save screenshots from the extension

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('Created uploads directory:', uploadsDir);
}

// Configure CORS to allow requests from Chrome extensions
app.use(cors({
    origin: true, // Allow all origins (adjust for production)
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        // Generate unique filename with timestamp
        const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
        const extension = path.extname(file.originalname) || '.png';
        cb(null, `screenshot-${timestamp}${extension}`);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: function (req, file, cb) {
        // Accept only image files
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Middleware for JSON parsing
app.use(express.json());

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'Screenshot Upload Server',
        version: '1.0.0',
        endpoints: {
            upload: 'POST /api/upload - Upload a screenshot',
            list: 'GET /api/screenshots - List uploaded screenshots',
            test: 'POST /api/test - Test connection'
        }
    });
});

// Main screenshot upload endpoint
app.post('/api/upload', upload.single('screenshot'), (req, res) => {
    try {
        console.log('\n--- New Screenshot Upload ---');
        console.log('Timestamp:', new Date().toISOString());

        if (!req.file) {
            console.log('Error: No file provided');
            return res.status(400).json({
                success: false,
                error: 'No screenshot file provided'
            });
        }

        // Log file details
        console.log('File Details:', {
            originalName: req.file.originalname,
            savedAs: req.file.filename,
            size: `${(req.file.size / 1024).toFixed(2)} KB`,
            mimetype: req.file.mimetype,
            path: req.file.path
        });

        // Log extension metadata if provided
        if (req.body.timestamp) {
            console.log('Extension Timestamp:', req.body.timestamp);
        }
        if (req.body.extension) {
            console.log('Extension Name:', req.body.extension);
        }
        if (req.body.version) {
            console.log('Extension Version:', req.body.version);
        }

        // Respond with success
        res.json({
            success: true,
            message: 'Screenshot uploaded successfully',
            data: {
                filename: req.file.filename,
                originalName: req.file.originalname,
                size: req.file.size,
                mimetype: req.file.mimetype,
                uploadedAt: new Date().toISOString(),
                url: `${req.protocol}://${req.get('host')}/api/screenshots/${req.file.filename}`
            }
        });

        console.log('Upload completed successfully');
        console.log('----------------------------\n');

    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error during upload'
        });
    }
});

// Test connection endpoint
app.post('/api/test', (req, res) => {
    console.log('\n--- Connection Test ---');
    console.log('Test request received at:', new Date().toISOString());
    console.log('Request body:', req.body);

    res.json({
        success: true,
        message: 'Connection test successful',
        timestamp: new Date().toISOString(),
        server: 'screenshot-upload-server',
        version: '1.0.0'
    });

    console.log('Test response sent');
    console.log('---------------------\n');
});

// List uploaded screenshots
app.get('/api/screenshots', (req, res) => {
    try {
        const files = fs.readdirSync(uploadsDir)
            .filter(file => file.startsWith('screenshot-'))
            .map(file => {
                const filePath = path.join(uploadsDir, file);
                const stats = fs.statSync(filePath);
                return {
                    filename: file,
                    size: stats.size,
                    created: stats.birthtime,
                    modified: stats.mtime,
                    url: `${req.protocol}://${req.get('host')}/api/screenshots/${file}`
                };
            })
            .sort((a, b) => new Date(b.created) - new Date(a.created));

        res.json({
            success: true,
            count: files.length,
            screenshots: files
        });

    } catch (error) {
        console.error('Error listing screenshots:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to list screenshots'
        });
    }
});

// Serve uploaded screenshots
app.get('/api/screenshots/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(uploadsDir, filename);

    // Security check - ensure filename doesn't contain path traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        return res.status(400).json({
            success: false,
            error: 'Invalid filename'
        });
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({
            success: false,
            error: 'Screenshot not found'
        });
    }

    // Serve the file
    res.sendFile(filePath);
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage()
    });
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Server error:', error);

    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 50MB.'
            });
        }
    }

    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        availableEndpoints: [
            'GET /',
            'POST /api/upload',
            'POST /api/test',
            'GET /api/screenshots',
            'GET /api/screenshots/:filename',
            'GET /health'
        ]
    });
});

// Start server
app.listen(PORT, () => {
    console.log('========================================');
    console.log('    Screenshot Upload Server Started    ');
    console.log('========================================');
    console.log(`Server running on port ${PORT}`);
    console.log(`Upload endpoint: http://localhost:${PORT}/api/upload`);
    console.log(`Test endpoint: http://localhost:${PORT}/api/test`);
    console.log(`Screenshots list: http://localhost:${PORT}/api/screenshots`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Uploads directory: ${uploadsDir}`);
    console.log('========================================\n');

    console.log('To use with the Chrome extension:');
    console.log(`1. Set server URL to: http://localhost:${PORT}/api/upload`);
    console.log('2. Click "Test Connection" in extension options');
    console.log('3. Capture screenshots and they will be saved to ./uploads/\n');

    console.log('Server is ready to receive screenshots!');
    console.log('Press Ctrl+C to stop the server\n');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\nShutting down server...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n\nShutting down server...');
    process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
