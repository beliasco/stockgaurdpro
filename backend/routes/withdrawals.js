/**
 * Withdrawal Routes
 * Secure stock withdrawal with authorization chain
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize, authorizeFunction, verifyCompany } = require('../middleware/auth');
const Withdrawal = require('../models/Withdrawal');
const Inventory = require('../models/Inventory');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');
const crypto = require('crypto');

// Generate security hash for tamper-proofing
const generateSecurityHash = (data) => {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
};

// @route   GET /api/withdrawals
// @desc    Get all withdrawals for company
// @access  Private
router.get('/', protect, async (req, res) => {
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

    const withdrawals = await Withdrawal.find(query)
      .populate('requestedBy', 'firstName lastName employeeId')
      .populate('items.inventoryItem', 'name itemCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Withdrawal.countDocuments(query);

    res.json({
      success: true,
      count: withdrawals.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      withdrawals
    });
  } catch (error) {
    logger.error('Get withdrawals error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/withdrawals/:id
// @desc    Get single withdrawal
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const withdrawal = await Withdrawal.findById(req.params.id)
      .populate('requestedBy', 'firstName lastName employeeId phone')
      .populate('items.inventoryItem', 'name itemCode unit unitCost')
      .populate('approvals.approvedBy', 'firstName lastName role')
      .populate('stockhouse.confirmedBy', 'firstName lastName');

    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }

    if (withdrawal.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ success: true, withdrawal });
  } catch (error) {
    logger.error('Get withdrawal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/withdrawals
// @desc    Create withdrawal request (from store receipt)
// @access  Private (Sales, Seller, Employer)
router.post('/', protect, authorizeFunction('sales_receipt', 'seller', 'manager'), [
  body('items').isArray({ min: 1 }).withMessage('At least one item required'),
  body('items.*.inventoryItem').notEmpty(),
  body('items.*.quantity').isNumeric().custom(value => value > 0),
  body('storeLocation').notEmpty(),
  body('stockhouse.name').notEmpty(),
  body('stockhouse.location').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { items, storeLocation, stockhouse, receiptReference, priority, notes } = req.body;

    // Validate items and calculate totals
    const processedItems = [];
    let totalCost = 0;

    for (const item of items) {
      const inventoryItem = await Inventory.findById(item.inventoryItem);
      if (!inventoryItem) {
        return res.status(404).json({ message: `Item ${item.inventoryItem} not found` });
      }

      if (inventoryItem.company.toString() !== req.user.company.toString()) {
        return res.status(403).json({ message: `Item ${item.inventoryItem} not authorized` });
      }

      if (inventoryItem.quantity < item.quantity) {
        return res.status(400).json({ 
          message: `Insufficient stock for ${inventoryItem.name}. Available: ${inventoryItem.quantity}, Requested: ${item.quantity}` 
        });
      }

      const itemTotalCost = (item.quantity * inventoryItem.unitCost);
      totalCost += itemTotalCost;

      processedItems.push({
        inventoryItem: inventoryItem._id,
        itemName: inventoryItem.name,
        itemCode: inventoryItem.itemCode,
        quantity: item.quantity,
        unit: inventoryItem.unit,
        unitCost: inventoryItem.unitCost,
        totalCost: itemTotalCost
      });
    }

    // Generate security hash
    const securityHash = generateSecurityHash({
      items: processedItems,
      storeLocation,
      requestedBy: req.user._id,
      timestamp: new Date().toISOString()
    });

    const withdrawal = await Withdrawal.create({
      requestedBy: req.user._id,
      requesterName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      requesterRole: req.user.role === 'employer' ? 'employer' : req.user.employeeFunction,
      storeLocation,
      items: processedItems,
      totalItems: processedItems.reduce((sum, item) => sum + item.quantity, 0),
      totalCost,
      stockhouse: {
        name: stockhouse.name,
        location: stockhouse.location
      },
      receiptReference: receiptReference || {},
      priority: priority || 'normal',
      notes: { requesterNotes: notes },
      securityHash,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      company: req.user.company
    });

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
        body: { items: processedItems, storeLocation }
      }
    });

    // Emit real-time notification
    if (req.io) {
      req.io.to(`company_${req.user.company}`).emit('new_withdrawal', {
        withdrawalId: withdrawal.withdrawalId,
        status: withdrawal.status,
        storeLocation: withdrawal.storeLocation,
        totalItems: withdrawal.totalItems,
        totalCost: withdrawal.totalCost,
        requestedBy: withdrawal.requesterName
      });
    }

    res.status(201).json({
      success: true,
      withdrawal: {
        id: withdrawal._id,
        withdrawalId: withdrawal.withdrawalId,
        status: withdrawal.status,
        items: processedItems,
        totalCost,
        securityHash
      }
    });
  } catch (error) {
    logger.error('Create withdrawal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/withdrawals/:id/approve
// @desc    Approve withdrawal (Manager or Employer)
// @access  Private (Employer, Manager)
router.put('/:id/approve', protect, async (req, res) => {
  try {
    const { comments, level } = req.body;

    const withdrawal = await Withdrawal.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }

    if (withdrawal.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Check authorization level
    if (req.user.role === 'employer') {
      // Employer can approve at any level
      withdrawal.status = 'approved_by_employer';
    } else if (req.user.employeeFunction === 'manager') {
      // Manager can only approve if pending
      if (withdrawal.status !== 'pending') {
        return res.status(400).json({ message: 'Withdrawal already processed' });
      }
      withdrawal.status = 'approved_by_manager';
    } else {
      return res.status(403).json({ message: 'Not authorized to approve withdrawals' });
    }

    // Add approval record
    withdrawal.approvals.push({
      level: req.user.role === 'employer' ? 'employer' : 'manager',
      approvedBy: req.user._id,
      approverName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      approvedAt: new Date(),
      comments: comments || 'Approved'
    });

    withdrawal.tracking.approvedAt = new Date();
    withdrawal.updatedAt = Date.now();
    await withdrawal.save();

    // Log audit
    await AuditLog.create({
      action: 'WITHDRAWAL_APPROVE',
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
        path: req.path
      }
    });

    // Real-time update
    if (req.io) {
      req.io.to(`company_${req.user.company}`).emit('withdrawal_approved', {
        withdrawalId: withdrawal.withdrawalId,
        status: withdrawal.status,
        approvedBy: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`
      });
    }

    res.json({ success: true, withdrawal });
  } catch (error) {
    logger.error('Approve withdrawal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/withdrawals/:id/confirm-stockhouse
// @desc    Stockhouse confirms withdrawal and dispatches
// @access  Private (Stock, Employer)
router.put('/:id/confirm-stockhouse', protect, authorizeFunction('stock', 'manager'), async (req, res) => {
  try {
    const { confirmationMethod, collectorName, collectorEmployeeId, collectorPhone } = req.body;

    const withdrawal = await Withdrawal.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }

    if (withdrawal.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only confirm if approved
    if (!['approved_by_manager', 'approved_by_employer'].includes(withdrawal.status)) {
      return res.status(400).json({ message: 'Withdrawal must be approved before stockhouse confirmation' });
    }

    // Update inventory quantities
    for (const item of withdrawal.items) {
      const inventoryItem = await Inventory.findById(item.inventoryItem);
      if (inventoryItem) {
        const previousQuantity = inventoryItem.quantity;
        inventoryItem.quantity -= item.quantity;
        inventoryItem.movements.push({
          type: 'out',
          quantity: item.quantity,
          previousQuantity,
          newQuantity: inventoryItem.quantity,
          reference: withdrawal.withdrawalId,
          reason: `Withdrawal: ${withdrawal.withdrawalId}`,
          performedBy: req.user._id
        });
        await inventoryItem.save();
      }
    }

    // Update withdrawal
    withdrawal.status = 'in_transit';
    withdrawal.stockhouse.confirmedBy = req.user._id;
    withdrawal.stockhouse.confirmedAt = new Date();
    withdrawal.stockhouse.confirmationMethod = confirmationMethod || 'password';
    withdrawal.authorizedCollector = {
      name: collectorName,
      employeeId: collectorEmployeeId,
      phone: collectorPhone,
      idVerified: true,
      verificationMethod: confirmationMethod || 'password'
    };
    withdrawal.tracking.dispatchedAt = new Date();
    withdrawal.updatedAt = Date.now();
    await withdrawal.save();

    // Log audit
    await AuditLog.create({
      action: 'WITHDRAWAL_COMPLETE',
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
        path: req.path
      }
    });

    // Real-time update
    if (req.io) {
      req.io.to(`company_${req.user.company}`).emit('withdrawal_dispatched', {
        withdrawalId: withdrawal.withdrawalId,
        status: withdrawal.status,
        confirmedBy: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
        collector: withdrawal.authorizedCollector
      });
    }

    res.json({ success: true, withdrawal });
  } catch (error) {
    logger.error('Stockhouse confirmation error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/withdrawals/:id/complete
// @desc    Mark withdrawal as completed (collected at store)
// @access  Private (Sales, Seller, Employer)
router.put('/:id/complete', protect, authorizeFunction('sales_receipt', 'seller', 'manager'), async (req, res) => {
  try {
    const withdrawal = await Withdrawal.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }

    if (withdrawal.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (withdrawal.status !== 'in_transit') {
      return res.status(400).json({ message: 'Withdrawal must be in transit to complete' });
    }

    withdrawal.status = 'completed';
    withdrawal.authorizedCollector.collectedAt = new Date();
    withdrawal.tracking.completedAt = new Date();
    withdrawal.updatedAt = Date.now();
    await withdrawal.save();

    // Log audit
    await AuditLog.create({
      action: 'WITHDRAWAL_COMPLETE',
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
        path: req.path
      }
    });

    res.json({ success: true, withdrawal });
  } catch (error) {
    logger.error('Complete withdrawal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/withdrawals/:id/reject
// @desc    Reject withdrawal
// @access  Private (Employer, Manager)
router.put('/:id/reject', protect, async (req, res) => {
  try {
    const { reason } = req.body;

    const withdrawal = await Withdrawal.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }

    if (withdrawal.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'manager') {
      return res.status(403).json({ message: 'Not authorized to reject withdrawals' });
    }

    withdrawal.status = 'rejected';
    withdrawal.notes.approverNotes = reason || 'Rejected';
    withdrawal.updatedAt = Date.now();
    await withdrawal.save();

    // Log audit
    await AuditLog.create({
      action: 'WITHDRAWAL_REJECT',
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
        path: req.path
      }
    });

    res.json({ success: true, withdrawal });
  } catch (error) {
    logger.error('Reject withdrawal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
