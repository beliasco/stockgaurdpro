/**
 * Communication Routes
 * Private employee-employer communication (complaints, requests)
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const Communication = require('../models/Communication');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

// @route   GET /api/communication/inbox
// @desc    Get inbox messages
// @access  Private
router.get('/inbox', protect, async (req, res) => {
  try {
    let query = {
      company: req.user.company,
      $or: [
        { recipient: req.user._id },
        { sender: req.user._id }
      ]
    };

    // If employee, only show their own messages
    if (req.user.role === 'employee') {
      query = {
        company: req.user.company,
        $or: [
          { recipient: req.user._id },
          { sender: req.user._id }
        ],
        isPrivate: true
      };
    }

    const { status, type, page = 1, limit = 20 } = req.query;
    if (status) query.status = status;
    if (type) query.type = type;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await Communication.find(query)
      .populate('sender', 'firstName lastName role')
      .populate('recipient', 'firstName lastName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Communication.countDocuments(query);

    // Get unread count
    const unreadCount = await Communication.countDocuments({
      ...query,
      status: 'unread',
      recipient: req.user._id
    });

    res.json({
      success: true,
      count: messages.length,
      total,
      unreadCount,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      messages
    });
  } catch (error) {
    logger.error('Get inbox error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/communication/sent
// @desc    Get sent messages
// @access  Private
router.get('/sent', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await Communication.find({
      sender: req.user._id,
      company: req.user.company
    })
      .populate('recipient', 'firstName lastName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Communication.countDocuments({
      sender: req.user._id,
      company: req.user.company
    });

    res.json({
      success: true,
      count: messages.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      messages
    });
  } catch (error) {
    logger.error('Get sent messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/communication/:id
// @desc    Get single message thread
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const message = await Communication.findById(req.params.id)
      .populate('sender', 'firstName lastName role employeeFunction')
      .populate('recipient', 'firstName lastName role employeeFunction')
      .populate('responses.responder', 'firstName lastName role');

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Check authorization
    if (message.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only sender, recipient, or employer can view
    const isAuthorized = 
      message.sender.toString() === req.user._id.toString() ||
      message.recipient.toString() === req.user._id.toString() ||
      req.user.role === 'employer';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to view this message' });
    }

    // Mark as read if recipient is viewing
    if (message.recipient.toString() === req.user._id.toString() && message.status === 'unread') {
      message.status = 'read';
      message.readAt = new Date();
      message.readBy = req.user._id;
      await message.save();
    }

    // Get thread messages
    const threadMessages = await Communication.find({
      threadId: message.threadId,
      company: req.user.company
    })
      .populate('sender', 'firstName lastName role')
      .populate('recipient', 'firstName lastName role')
      .populate('responses.responder', 'firstName lastName role')
      .sort({ createdAt: 1 });

    res.json({
      success: true,
      message,
      thread: threadMessages
    });
  } catch (error) {
    logger.error('Get message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/communication
// @desc    Send new message/complaint/request
// @access  Private
router.post('/', protect, [
  body('type').isIn(['complaint', 'request', 'general', 'urgent', 'feedback', 'salary_dispute', 'leave_request']),
  body('subject').notEmpty().trim().isLength({ max: 200 }),
  body('message').notEmpty().trim().isLength({ max: 5000 }),
  body('recipientId').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, subject, message, recipientId, priority, attachments } = req.body;

    // Verify recipient exists and is in same company
    const recipient = await User.findOne({
      _id: recipientId,
      company: req.user.company,
      isActive: true
    });

    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    // Employees can only send to employer
    if (req.user.role === 'employee' && recipient.role !== 'employer') {
      return res.status(403).json({ message: 'Employees can only send messages to employer' });
    }

    const threadId = uuidv4();

    const communication = await Communication.create({
      threadId,
      sender: req.user._id,
      senderName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      senderRole: req.user.role,
      recipient: recipientId,
      recipientName: recipient.fullName || `${recipient.firstName} ${recipient.lastName}`,
      type,
      subject,
      message,
      priority: priority || 'normal',
      attachments: attachments || [],
      isPrivate: true,
      company: req.user.company
    });

    // Log audit
    await AuditLog.create({
      action: 'COMMUNICATION_SEND',
      entityType: 'Communication',
      entityId: communication._id,
      entityName: subject,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    // Real-time notification
    if (req.io) {
      req.io.to(`company_${req.user.company}`).emit('new_message', {
        messageId: communication._id,
        threadId: communication.threadId,
        subject: communication.subject,
        sender: communication.senderName,
        recipient: communication.recipientName,
        type: communication.type,
        priority: communication.priority
      });
    }

    res.status(201).json({
      success: true,
      communication: {
        id: communication._id,
        threadId: communication.threadId,
        subject: communication.subject,
        type: communication.type,
        status: communication.status,
        createdAt: communication.createdAt
      }
    });
  } catch (error) {
    logger.error('Send message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/communication/:id/respond
// @desc    Respond to a message
// @access  Private
router.post('/:id/respond', protect, [
  body('message').notEmpty().trim().isLength({ max: 5000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { message, attachments, isInternal } = req.body;

    const communication = await Communication.findById(req.params.id);
    if (!communication) {
      return res.status(404).json({ message: 'Message not found' });
    }

    if (communication.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only sender or recipient can respond
    const isAuthorized = 
      communication.sender.toString() === req.user._id.toString() ||
      communication.recipient.toString() === req.user._id.toString() ||
      req.user.role === 'employer';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to respond to this message' });
    }

    communication.responses.push({
      responder: req.user._id,
      responderName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      responderRole: req.user.role,
      message,
      attachments: attachments || [],
      timestamp: new Date(),
      isInternal: isInternal || false
    });

    // Update status based on responder
    if (communication.recipient.toString() === req.user._id.toString()) {
      communication.status = 'in_progress';
    }

    communication.updatedAt = Date.now();
    await communication.save();

    // Log audit
    await AuditLog.create({
      action: 'COMMUNICATION_SEND',
      entityType: 'Communication',
      entityId: communication._id,
      entityName: `Response to: ${communication.subject}`,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    // Real-time notification
    if (req.io) {
      req.io.to(`company_${req.user.company}`).emit('message_response', {
        messageId: communication._id,
        threadId: communication.threadId,
        responder: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
        subject: communication.subject
      });
    }

    res.json({
      success: true,
      communication
    });
  } catch (error) {
    logger.error('Respond to message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/communication/:id/resolve
// @desc    Resolve/close a message
// @access  Private (Employer or recipient)
router.put('/:id/resolve', protect, async (req, res) => {
  try {
    const { resolution, actionTaken, satisfaction } = req.body;

    const communication = await Communication.findById(req.params.id);
    if (!communication) {
      return res.status(404).json({ message: 'Message not found' });
    }

    if (communication.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only employer or original recipient can resolve
    if (req.user.role !== 'employer' && communication.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to resolve this message' });
    }

    communication.status = 'resolved';
    communication.resolution = {
      resolvedAt: new Date(),
      resolvedBy: req.user._id,
      resolution: resolution || 'Resolved',
      actionTaken: actionTaken || '',
      satisfaction: satisfaction || 'pending'
    };
    communication.updatedAt = Date.now();
    await communication.save();

    res.json({
      success: true,
      message: 'Message resolved successfully',
      communication
    });
  } catch (error) {
    logger.error('Resolve message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/communication/:id/escalate
// @desc    Escalate message
// @access  Private (Employer)
router.put('/:id/escalate', protect, authorize('employer'), async (req, res) => {
  try {
    const communication = await Communication.findById(req.params.id);
    if (!communication) {
      return res.status(404).json({ message: 'Message not found' });
    }

    communication.status = 'escalated';
    communication.priority = 'urgent';
    communication.updatedAt = Date.now();
    await communication.save();

    res.json({
      success: true,
      message: 'Message escalated to urgent priority',
      communication
    });
  } catch (error) {
    logger.error('Escalate message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
