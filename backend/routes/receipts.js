/**
 * Receipt Routes
 * Store receipts that trigger automatic withdrawal requests + WhatsApp
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize, authorizeFunction } = require('../middleware/auth');
const Receipt = require('../models/Receipt');
const Inventory = require('../models/Inventory');
const Withdrawal = require('../models/Withdrawal');
const AuditLog = require('../models/AuditLog');
const whatsappService = require('../utils/whatsappService');
const logger = require('../utils/logger');
const crypto = require('crypto');

// Generate security hash
const generateSecurityHash = (data) => {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
};

// @route   GET /api/receipts
// @desc    Get all receipts for company
// @access  Private (Sales, Seller, Employer, Accounting)
router.get('/', protect, authorizeFunction('sales_receipt', 'seller', 'accounting', 'manager'), async (req, res) => {
  try {
    const { status, page = 1, limit = 20, startDate, endDate } = req.query;

    let query = { company: req.user.company };
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const receipts = await Receipt.find(query)
      .populate('soldBy', 'firstName lastName employeeId')
      .populate('items.inventoryItem', 'name itemCode')
      .populate('withdrawalRequest', 'withdrawalId status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Receipt.countDocuments(query);

    res.json({
      success: true,
      count: receipts.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      receipts
    });
  } catch (error) {
    logger.error('Get receipts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/receipts/:id
// @desc    Get single receipt
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const receipt = await Receipt.findById(req.params.id)
      .populate('soldBy', 'firstName lastName employeeId')
      .populate('items.inventoryItem', 'name itemCode unit unitCost')
      .populate('withdrawalRequest', 'withdrawalId status stockhouse');

    if (!receipt) {
      return res.status(404).json({ message: 'Receipt not found' });
    }

    if (receipt.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ success: true, receipt });
  } catch (error) {
    logger.error('Get receipt error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/receipts
// @desc    Create receipt and auto-trigger withdrawal + WhatsApp
// @access  Private (Sales, Seller, Employer)
router.post('/', protect, authorizeFunction('sales_receipt', 'seller', 'manager'), [
  body('items').isArray({ min: 1 }).withMessage('At least one item required'),
  body('items.*.inventoryItem').notEmpty(),
  body('items.*.quantity').isNumeric().custom(value => value > 0),
  body('items.*.unitPrice').isNumeric().custom(value => value >= 0),
  body('paymentMethod').notEmpty(),
  body('storeLocation').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { 
      items, 
      customer, 
      paymentMethod, 
      paymentDetails, 
      storeLocation,
      stockhouse,
      notes 
    } = req.body;

    // Validate items and calculate totals
    const processedItems = [];
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    for (const item of items) {
      const inventoryItem = await Inventory.findById(item.inventoryItem);
      if (!inventoryItem) {
        return res.status(404).json({ message: `Item ${item.inventoryItem} not found` });
      }

      if (inventoryItem.company.toString() !== req.user.company.toString()) {
        return res.status(403).json({ message: `Item ${item.inventoryItem} not authorized` });
      }

      const quantity = parseFloat(item.quantity);
      const unitPrice = parseFloat(item.unitPrice);
      const discount = parseFloat(item.discount || 0);
      const tax = parseFloat(item.tax || 0);
      const totalPrice = (quantity * unitPrice) - discount + tax;

      subtotal += (quantity * unitPrice);
      totalDiscount += discount;
      totalTax += tax;

      processedItems.push({
        inventoryItem: inventoryItem._id,
        itemName: inventoryItem.name,
        itemCode: inventoryItem.itemCode,
        quantity,
        unitPrice,
        unitCost: inventoryItem.unitCost,
        totalPrice,
        discount,
        tax
      });
    }

    const totalAmount = subtotal - totalDiscount + totalTax;

    // Create receipt
    const receipt = await Receipt.create({
      storeLocation,
      items: processedItems,
      subtotal,
      totalDiscount,
      totalTax,
      totalAmount,
      paymentMethod,
      paymentDetails: paymentDetails || {},
      customer: customer || { name: 'Walk-in Customer' },
      soldBy: req.user._id,
      soldByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      company: req.user.company
    });

    // Auto-create withdrawal request if items need to be fetched from stockhouse
    let withdrawal = null;
    if (stockhouse && stockhouse.name && stockhouse.location) {
      const withdrawalItems = processedItems.map(item => ({
        inventoryItem: item.inventoryItem,
        itemName: item.itemName,
        itemCode: item.itemCode,
        quantity: item.quantity,
        unit: 'pieces',
        unitCost: item.unitCost,
        totalCost: item.quantity * item.unitCost
      }));

      const securityHash = generateSecurityHash({
        items: withdrawalItems,
        storeLocation,
        requestedBy: req.user._id,
        receiptId: receipt.receiptId,
        timestamp: new Date().toISOString()
      });

      withdrawal = await Withdrawal.create({
        requestedBy: req.user._id,
        requesterName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
        requesterRole: req.user.role === 'employer' ? 'employer' : req.user.employeeFunction,
        storeLocation,
        items: withdrawalItems,
        totalItems: withdrawalItems.reduce((sum, item) => sum + item.quantity, 0),
        totalCost: withdrawalItems.reduce((sum, item) => sum + item.totalCost, 0),
        stockhouse: {
          name: stockhouse.name,
          location: stockhouse.location
        },
        receiptReference: {
          receiptId: receipt.receiptId,
          generatedAt: receipt.createdAt,
          customerName: customer?.name || 'Walk-in Customer',
          customerPhone: customer?.phone || ''
        },
        priority: 'normal',
        notes: { requesterNotes: notes || `Auto-generated from receipt ${receipt.receiptId}` },
        securityHash,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        company: req.user.company
      });

      receipt.withdrawalRequest = withdrawal._id;
      receipt.withdrawalStatus = 'pending';
      await receipt.save();

      // Log audit
      await AuditLog.create({
        action: 'WITHDRAWAL_REQUEST',
        entityType: 'Withdrawal',
        entityId: withdrawal._id,
        entityName: withdrawal.withdrawalId,
        performedBy: req.user._id,
        performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
        performedByRole: req.user.role,
        company: req.user.company,
        requestDetails: {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
          method: req.method,
          path: req.path,
          body: { receiptId: receipt.receiptId, items: withdrawalItems }
        }
      });

      // Real-time notification
      if (req.io) {
        req.io.to(`company_${req.user.company}`).emit('new_withdrawal', {
          withdrawalId: withdrawal.withdrawalId,
          receiptId: receipt.receiptId,
          status: withdrawal.status,
          storeLocation: withdrawal.storeLocation,
          totalItems: withdrawal.totalItems,
          totalCost: withdrawal.totalCost,
          requestedBy: withdrawal.requesterName
        });
      }
    }

    // ===== AUTO-SEND WHATSAPP RECEIPT TO BUYER =====
    let whatsappResult = null;
    if (customer && customer.phone) {
      try {
        whatsappResult = await whatsappService.sendReceipt(receipt, customer.phone);
        logger.info(`WhatsApp receipt sent to ${customer.phone}`, { 
          receiptId: receipt.receiptId,
          success: whatsappResult.success 
        });
      } catch (whatsappError) {
        logger.error('WhatsApp auto-send failed:', whatsappError);
        whatsappResult = { success: false, error: whatsappError.message };
      }
    }

    // Log receipt creation
    await AuditLog.create({
      action: 'CREATE',
      entityType: 'Receipt',
      entityId: receipt._id,
      entityName: receipt.receiptId,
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

    res.status(201).json({
      success: true,
      receipt: {
        id: receipt._id,
        receiptId: receipt.receiptId,
        items: processedItems,
        totalAmount,
        paymentMethod,
        customer: receipt.customer,
        status: receipt.status
      },
      withdrawal: withdrawal ? {
        id: withdrawal._id,
        withdrawalId: withdrawal.withdrawalId,
        status: withdrawal.status,
        items: withdrawalItems
      } : null,
      whatsapp: whatsappResult,
      message: withdrawal 
        ? 'Receipt created and withdrawal request auto-generated' 
        : 'Receipt created successfully',
      whatsappMessage: whatsappResult?.success 
        ? 'Receipt sent to buyer via WhatsApp' 
        : whatsappResult?.error || 'No phone number provided for WhatsApp'
    });
  } catch (error) {
    logger.error('Create receipt error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/receipts/:id/cancel
// @desc    Cancel receipt
// @access  Private (Sales, Seller, Employer)
router.put('/:id/cancel', protect, authorizeFunction('sales_receipt', 'seller', 'manager'), async (req, res) => {
  try {
    const { reason } = req.body;

    const receipt = await Receipt.findById(req.params.id);
    if (!receipt) {
      return res.status(404).json({ message: 'Receipt not found' });
    }

    if (receipt.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (receipt.withdrawalStatus === 'completed') {
      return res.status(400).json({ message: 'Cannot cancel receipt - withdrawal already completed' });
    }

    receipt.status = 'cancelled';
    await receipt.save();

    // Cancel linked withdrawal if exists
    if (receipt.withdrawalRequest) {
      const withdrawal = await Withdrawal.findById(receipt.withdrawalRequest);
      if (withdrawal && !['completed', 'in_transit'].includes(withdrawal.status)) {
        withdrawal.status = 'cancelled';
        await withdrawal.save();
      }
    }

    // Log audit
    await AuditLog.create({
      action: 'UPDATE',
      entityType: 'Receipt',
      entityId: receipt._id,
      entityName: receipt.receiptId,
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

    res.json({ success: true, message: 'Receipt cancelled successfully', receipt });
  } catch (error) {
    logger.error('Cancel receipt error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/receipts/:id/refund
// @desc    Process refund
// @access  Private (Employer, Sales Manager)
router.post('/:id/refund', protect, authorizeFunction('sales_receipt', 'manager'), async (req, res) => {
  try {
    const { items, reason, refundAmount } = req.body;

    const receipt = await Receipt.findById(req.params.id);
    if (!receipt) {
      return res.status(404).json({ message: 'Receipt not found' });
    }

    if (receipt.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (receipt.status === 'refunded') {
      return res.status(400).json({ message: 'Receipt already fully refunded' });
    }

    receipt.status = 'refunded';
    receipt.refund = {
      refundedAt: new Date(),
      refundedBy: req.user._id,
      reason: reason || 'Customer refund',
      refundAmount: refundAmount || receipt.totalAmount,
      itemsRefunded: items || receipt.items.map(item => ({
        item: item.inventoryItem,
        quantity: item.quantity,
        refundAmount: item.totalPrice
      }))
    };

    await receipt.save();

    // Return stock to inventory
    for (const item of receipt.refund.itemsRefunded) {
      const inventoryItem = await Inventory.findById(item.item);
      if (inventoryItem) {
        const previousQuantity = inventoryItem.quantity;
        inventoryItem.quantity += item.quantity;
        inventoryItem.movements.push({
          type: 'return',
          quantity: item.quantity,
          previousQuantity,
          newQuantity: inventoryItem.quantity,
          reference: `REFUND-${receipt.receiptId}`,
          reason: `Refund: ${reason}`,
          performedBy: req.user._id
        });
        await inventoryItem.save();
      }
    }

    res.json({ success: true, message: 'Refund processed successfully', receipt });
  } catch (error) {
    logger.error('Process refund error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
