/**
 * WhatsApp Integration Routes
 * API endpoints for WhatsApp messaging and webhooks
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const whatsappService = require('../utils/whatsappService');
const logger = require('../utils/logger');

// @route   POST /api/whatsapp/send-receipt
// @desc    Send receipt to customer via WhatsApp
// @access  Private (Sales, Seller)
router.post('/send-receipt', protect, async (req, res) => {
  try {
    const { receipt, customerPhone } = req.body;

    const result = await whatsappService.sendReceipt(receipt, customerPhone);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Send Receipt Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   POST /api/whatsapp/stock-alert
// @desc    Send stock alert via WhatsApp
// @access  Private (Stock, Manager)
router.post('/stock-alert', protect, async (req, res) => {
  try {
    const { item, recipientPhone } = req.body;

    const result = await whatsappService.sendStockAlert(item, recipientPhone);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Stock Alert Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   POST /api/whatsapp/withdrawal-notify
// @desc    Send withdrawal notification
// @access  Private
router.post('/withdrawal-notify', protect, async (req, res) => {
  try {
    const { withdrawal, recipientPhone, type } = req.body;

    const result = await whatsappService.sendWithdrawalNotification(withdrawal, recipientPhone, type);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Withdrawal Notify Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   POST /api/whatsapp/attendance-reminder
// @desc    Send attendance reminder
// @access  Private (Employer)
router.post('/attendance-reminder', protect, authorize('employer'), async (req, res) => {
  try {
    const { employeePhone, employeeName, type } = req.body;

    const result = await whatsappService.sendAttendanceReminder(employeePhone, employeeName, type);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Attendance Reminder Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   POST /api/whatsapp/salary-notify
// @desc    Send salary notification
// @access  Private (Employer, Accounting)
router.post('/salary-notify', protect, async (req, res) => {
  try {
    const { employeePhone, salary, type } = req.body;

    const result = await whatsappService.sendSalaryNotification(employeePhone, salary, type);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Salary Notify Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   POST /api/whatsapp/message-notify
// @desc    Send new message notification
// @access  Private
router.post('/message-notify', protect, async (req, res) => {
  try {
    const { recipientPhone, senderName, subject, messagePreview } = req.body;

    const result = await whatsappService.sendMessageNotification(recipientPhone, senderName, subject, messagePreview);

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error
    });
  } catch (error) {
    logger.error('WhatsApp Message Notify Error:', error);
    res.status(500).json({ message: 'Failed to send WhatsApp message' });
  }
});

// @route   GET /api/whatsapp/webhook
// @desc    WhatsApp webhook verification (Meta requirement)
// @access  Public
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    logger.info('WhatsApp webhook verified');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// @route   POST /api/whatsapp/webhook
// @desc    Receive WhatsApp webhook events
// @access  Public
router.post('/webhook', async (req, res) => {
  try {
    const body = req.body;

    // Acknowledge receipt immediately
    res.status(200).send('EVENT_RECEIVED');

    // Process incoming messages asynchronously
    if (body.entry) {
      for (const entry of body.entry) {
        for (const change of entry.changes) {
          if (change.value.messages) {
            for (const message of change.value.messages) {
              // Handle incoming WhatsApp messages
              logger.info('WhatsApp message received', { 
                from: message.from, 
                type: message.type,
                text: message.text?.body 
              });

              // Here you could implement auto-replies or command processing
              // For example: "Check stock for iPhone" -> AI processes and replies
            }
          }
        }
      }
    }
  } catch (error) {
    logger.error('WhatsApp Webhook Error:', error);
    res.status(200).send('EVENT_RECEIVED');
  }
});

// @route   GET /api/whatsapp/status
// @desc    Check WhatsApp service status
// @access  Private (Employer)
router.get('/status', protect, authorize('employer'), async (req, res) => {
  try {
    const isEnabled = whatsappService.enabled;

    res.json({
      success: true,
      enabled: isEnabled,
      phoneNumberId: isEnabled ? whatsappService.phoneNumberId : null,
      message: isEnabled ? 'WhatsApp service is active' : 'WhatsApp service not configured'
    });
  } catch (error) {
    logger.error('WhatsApp Status Error:', error);
    res.status(500).json({ message: 'Failed to check WhatsApp status' });
  }
});

module.exports = router;
