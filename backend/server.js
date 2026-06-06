/**
 * StockGuardPro Backend Server - FREE VERSION
 * Secure Stock Control System with FREE Built-in AI & WhatsApp
 */

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');

// Import Routes
const authRoutes = require('./routes/auth');
const companyRoutes = require('./routes/company');
const userRoutes = require('./routes/users');
const inventoryRoutes = require('./routes/inventory');
const withdrawalRoutes = require('./routes/withdrawals');
const receiptRoutes = require('./routes/receipts');
const attendanceRoutes = require('./routes/attendance');
const salaryRoutes = require('./routes/salary');
const communicationRoutes = require('./routes/communication');
const auditRoutes = require('./routes/audit');
const dashboardRoutes = require('./routes/dashboard');
const aiRoutes = require('./routes/ai');
const whatsappRoutes = require('./routes/whatsapp');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Security Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request Logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Attach io to requests for real-time updates
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Database Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/stockguardpro')
  .then(() => logger.info('MongoDB Connected Successfully'))
  .catch(err => {
    logger.error('MongoDB Connection Error:', err);
    process.exit(1);
  });

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/withdrawals', withdrawalRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/salary', salaryRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/whatsapp', whatsappRoutes);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    features: ['free_ai', 'whatsapp', 'realtime'],
    ai: {
      type: 'StockGuardPro Local AI',
      version: '1.0',
      cost: 'FREE - No API key needed'
    }
  });
});

// Socket.IO for Real-time Updates
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  socket.on('join-company', (companyId) => {
    socket.join(`company_${companyId}`);
    logger.info(`Client ${socket.id} joined company room: company_${companyId}`);
  });

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Error Handling
app.use(errorHandler);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  logger.info(`╔════════════════════════════════════════════════════╗`);
  logger.info(`║     StockGuardPro Server Running on port ${PORT}      ║`);
  logger.info(`╠════════════════════════════════════════════════════╣`);
  logger.info(`║  Environment: ${process.env.NODE_ENV || 'development'}${' '.repeat(29 - (process.env.NODE_ENV || 'development').length)}║`);
  logger.info(`║  AI: FREE Built-in Local AI (No API key needed!)   ║`);
  logger.info(`║  WhatsApp: ${process.env.WHATSAPP_ACCESS_TOKEN ? 'Enabled' : 'Disabled (optional)'}${' '.repeat(37 - (process.env.WHATSAPP_ACCESS_TOKEN ? 'Enabled' : 'Disabled (optional)').length)}║`);
  logger.info(`║  Database: MongoDB Connected${' '.repeat(22)}║`);
  logger.info(`╚════════════════════════════════════════════════════╝`);
});

module.exports = { app, io };
