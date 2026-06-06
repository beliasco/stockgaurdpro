/**
 * Inventory Routes
 * Stock management with CRUD and movement tracking
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize, authorizeFunction, verifyCompany } = require('../middleware/auth');
const Inventory = require('../models/Inventory');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/inventory
// @desc    Get all inventory items for company
// @access  Private (Stock, Sales, Seller, Buyer, Employer)
router.get('/', protect, authorizeFunction('stock', 'sales_receipt', 'seller', 'buyer', 'accounting', 'manager'), async (req, res) => {
  try {
    const { category, lowStock, search, page = 1, limit = 50 } = req.query;

    let query = { company: req.user.company, isActive: true };

    if (category) query.category = category;
    if (lowStock === 'true') {
      query.$expr = { $lte: ['$quantity', '$minStockLevel'] };
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { itemCode: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const items = await Inventory.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Inventory.countDocuments(query);

    res.json({
      success: true,
      count: items.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      items
    });
  } catch (error) {
    logger.error('Get inventory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/inventory/low-stock
// @desc    Get low stock items
// @access  Private (Stock, Employer)
router.get('/low-stock', protect, authorizeFunction('stock', 'manager'), async (req, res) => {
  try {
    const items = await Inventory.find({
      company: req.user.company,
      isActive: true,
      $expr: { $lte: ['$quantity', '$reorderPoint'] }
    }).sort({ quantity: 1 });

    res.json({ success: true, count: items.length, items });
  } catch (error) {
    logger.error('Get low stock error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/inventory/:id
// @desc    Get single inventory item
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const item = await Inventory.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ success: true, item });
  } catch (error) {
    logger.error('Get inventory item error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/inventory
// @desc    Create new inventory item
// @access  Private (Stock, Employer)
router.post('/', protect, authorizeFunction('stock', 'manager'), [
  body('itemCode').notEmpty(),
  body('name').notEmpty().trim(),
  body('category').notEmpty(),
  body('unit').notEmpty(),
  body('quantity').isNumeric(),
  body('unitCost').isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { itemCode, name, description, category, unit, quantity, unitCost, sellingPrice, 
            minStockLevel, maxStockLevel, reorderPoint, location, supplier, barcode, sku } = req.body;

    // Check if item code exists in company
    const existingItem = await Inventory.findOne({ itemCode, company: req.user.company });
    if (existingItem) {
      return res.status(400).json({ message: 'Item code already exists in this company' });
    }

    const item = await Inventory.create({
      itemCode,
      name,
      description,
      category,
      unit,
      quantity: parseFloat(quantity) || 0,
      unitCost: parseFloat(unitCost) || 0,
      sellingPrice: parseFloat(sellingPrice) || 0,
      minStockLevel: parseInt(minStockLevel) || 10,
      maxStockLevel: parseInt(maxStockLevel) || 1000,
      reorderPoint: parseInt(reorderPoint) || 20,
      location,
      supplier,
      barcode,
      sku,
      company: req.user.company
    });

    // Log initial stock movement
    if (quantity > 0) {
      item.movements.push({
        type: 'in',
        quantity: parseFloat(quantity),
        previousQuantity: 0,
        newQuantity: parseFloat(quantity),
        reason: 'Initial stock entry',
        performedBy: req.user._id
      });
      await item.save();
    }

    // Log audit
    await AuditLog.create({
      action: 'CREATE',
      entityType: 'Inventory',
      entityId: item._id,
      entityName: item.name,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path,
        body: req.body
      }
    });

    res.status(201).json({ success: true, item });
  } catch (error) {
    logger.error('Create inventory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/inventory/:id
// @desc    Update inventory item
// @access  Private (Stock, Employer)
router.put('/:id', protect, authorizeFunction('stock', 'manager'), async (req, res) => {
  try {
    const item = await Inventory.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const previousData = { ...item.toObject() };

    const { name, description, category, unit, unitCost, sellingPrice, 
            minStockLevel, maxStockLevel, reorderPoint, location, supplier, isActive } = req.body;

    if (name) item.name = name;
    if (description) item.description = description;
    if (category) item.category = category;
    if (unit) item.unit = unit;
    if (unitCost) item.unitCost = parseFloat(unitCost);
    if (sellingPrice) item.sellingPrice = parseFloat(sellingPrice);
    if (minStockLevel) item.minStockLevel = parseInt(minStockLevel);
    if (maxStockLevel) item.maxStockLevel = parseInt(maxStockLevel);
    if (reorderPoint) item.reorderPoint = parseInt(reorderPoint);
    if (location) item.location = location;
    if (supplier) item.supplier = supplier;
    if (isActive !== undefined) item.isActive = isActive;
    item.updatedAt = Date.now();

    await item.save();

    // Log audit
    await AuditLog.create({
      action: 'UPDATE',
      entityType: 'Inventory',
      entityId: item._id,
      entityName: item.name,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      changes: { before: previousData, after: item.toObject() },
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    res.json({ success: true, item });
  } catch (error) {
    logger.error('Update inventory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/inventory/:id/adjust
// @desc    Adjust stock quantity
// @access  Private (Stock, Employer)
router.post('/:id/adjust', protect, authorizeFunction('stock', 'manager'), [
  body('adjustment').isNumeric(),
  body('reason').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { adjustment, reason } = req.body;
    const item = await Inventory.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const previousQuantity = item.quantity;
    const newQuantity = previousQuantity + parseFloat(adjustment);

    if (newQuantity < 0) {
      return res.status(400).json({ message: 'Adjustment would result in negative stock' });
    }

    item.quantity = newQuantity;
    item.movements.push({
      type: 'adjustment',
      quantity: parseFloat(adjustment),
      previousQuantity,
      newQuantity,
      reason,
      performedBy: req.user._id
    });
    item.updatedAt = Date.now();
    await item.save();

    // Log audit
    await AuditLog.create({
      action: 'STOCK_ADJUST',
      entityType: 'Inventory',
      entityId: item._id,
      entityName: item.name,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      changes: { before: { quantity: previousQuantity }, after: { quantity: newQuantity } },
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path,
        body: req.body
      }
    });

    res.json({ 
      success: true, 
      item,
      adjustment: {
        previousQuantity,
        adjustment: parseFloat(adjustment),
        newQuantity
      }
    });
  } catch (error) {
    logger.error('Stock adjustment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/inventory/:id
// @desc    Deactivate inventory item
// @access  Private (Stock, Employer)
router.delete('/:id', protect, authorizeFunction('stock', 'manager'), async (req, res) => {
  try {
    const item = await Inventory.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    item.isActive = false;
    item.updatedAt = Date.now();
    await item.save();

    // Log audit
    await AuditLog.create({
      action: 'DELETE',
      entityType: 'Inventory',
      entityId: item._id,
      entityName: item.name,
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

    res.json({ success: true, message: 'Item deactivated successfully' });
  } catch (error) {
    logger.error('Delete inventory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
