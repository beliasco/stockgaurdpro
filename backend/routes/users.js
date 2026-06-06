/**
 * User Routes
 * Employee and employer management
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize, authorizeFunction } = require('../middleware/auth');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/users
// @desc    Get all users for company
// @access  Private (Employer)
router.get('/', protect, authorize('employer'), async (req, res) => {
  try {
    const users = await User.find({ company: req.user.company })
      .select('-password -fingerprintData')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: users.length, users });
  } catch (error) {
    logger.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/employees
// @desc    Get all employees
// @access  Private (Employer, Manager)
router.get('/employees', protect, async (req, res) => {
  try {
    // Only employer or manager can see all employees
    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'manager') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const employees = await User.find({ 
      company: req.user.company, 
      role: 'employee' 
    }).select('-password -fingerprintData');

    res.json({ success: true, count: employees.length, employees });
  } catch (error) {
    logger.error('Get employees error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/users
// @desc    Create new user (employee)
// @access  Private (Employer)
router.post('/', protect, authorize('employer'), [
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim(),
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  body('role').isIn(['employer', 'employee']),
  body('employeeFunction').optional().isIn(['accounting', 'stock', 'sales_receipt', 'seller', 'buyer', 'manager', 'none']),
  body('baseSalary').optional().isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, email, password, phone, role, employeeFunction, baseSalary } = req.body;

    // Check if user exists in company
    const existingUser = await User.findOne({ email, company: req.user.company });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists in company' });
    }

    // Generate employee ID if role is employee
    let employeeId = null;
    if (role === 'employee') {
      const count = await User.countDocuments({ company: req.user.company, role: 'employee' });
      employeeId = `EMP-${String(count + 1).padStart(4, '0')}`;
    }

    const user = await User.create({
      firstName,
      lastName,
      email,
      password,
      phone: phone || '',
      role,
      employeeFunction: employeeFunction || 'none',
      employeeId,
      baseSalary: baseSalary || 0,
      company: req.user.company
    });

    // Log audit
    await AuditLog.create({
      action: 'USER_CREATE',
      entityType: 'User',
      entityId: user._id,
      entityName: `${user.firstName} ${user.lastName}`,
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
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        employeeFunction: user.employeeFunction,
        employeeId: user.employeeId,
        baseSalary: user.baseSalary
      }
    });
  } catch (error) {
    logger.error('Create user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/:id
// @desc    Get single user
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Only allow viewing users from same company
    if (user.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this user' });
    }

    res.json({ success: true, user });
  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user
// @access  Private (Employer or self)
router.put('/:id', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Only employer or self can update
    if (req.user.role !== 'employer' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { firstName, lastName, phone, employeeFunction, baseSalary, isActive } = req.body;

    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (phone) updateData.phone = phone;
    if (req.user.role === 'employer') {
      if (employeeFunction) updateData.employeeFunction = employeeFunction;
      if (baseSalary !== undefined) updateData.baseSalary = baseSalary;
      if (isActive !== undefined) updateData.isActive = isActive;
    }
    updateData.updatedAt = Date.now();

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    ).select('-password');

    // Log audit
    await AuditLog.create({
      action: 'USER_UPDATE',
      entityType: 'User',
      entityId: updatedUser._id,
      entityName: `${updatedUser.firstName} ${updatedUser.lastName}`,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      changes: { after: updateData },
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    res.json({ success: true, user: updatedUser });
  } catch (error) {
    logger.error('Update user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/users/:id
// @desc    Deactivate user (soft delete)
// @access  Private (Employer)
router.delete('/:id', protect, authorize('employer'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = false;
    user.updatedAt = Date.now();
    await user.save();

    // Log audit
    await AuditLog.create({
      action: 'USER_DELETE',
      entityType: 'User',
      entityId: user._id,
      entityName: `${user.firstName} ${user.lastName}`,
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

    res.json({ success: true, message: 'User deactivated successfully' });
  } catch (error) {
    logger.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
