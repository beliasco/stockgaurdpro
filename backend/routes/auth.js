/**
 * Authentication Routes
 * Company login, user login, fingerprint auth
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');

const Company = require('../models/Company');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// Generate JWT Token
const generateToken = (id, role, companyId) => {
  return jwt.sign(
    { id, role, companyId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// @route   POST /api/auth/company/login
// @desc    Company login
// @access  Public
router.post('/company/login', [
  body('name').notEmpty().withMessage('Company name is required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, password } = req.body;

    // Find company
    const company = await Company.findOne({ name }).select('+password');
    if (!company) {
      return res.status(401).json({ message: 'Invalid company credentials' });
    }

    if (!company.isActive) {
      return res.status(403).json({ message: 'Company account is deactivated' });
    }

    // Check password
    const isMatch = await company.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid company credentials' });
    }

    // Generate token
    const token = generateToken(company._id, 'company', company._id);

    // Log audit
    await AuditLog.create({
      action: 'LOGIN',
      entityType: 'Company',
      entityId: company._id,
      entityName: company.name,
      performedBy: company._id,
      performedByName: company.name,
      performedByRole: 'company',
      company: company._id,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      },
      result: { success: true, statusCode: 200 }
    });

    res.json({
      success: true,
      token,
      company: {
        id: company._id,
        name: company.name,
        email: company.email,
        settings: company.settings
      }
    });
  } catch (error) {
    logger.error('Company login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// @route   POST /api/auth/register-company
// @desc    Register new company
// @access  Public
router.post('/register-company', [
  body('name').notEmpty().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('phone').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, phone, address } = req.body;

    // Check if company exists
    const existingCompany = await Company.findOne({ 
      $or: [{ name }, { email }] 
    });

    if (existingCompany) {
      return res.status(400).json({ 
        message: 'Company with this name or email already exists' 
      });
    }

    // Create company
    const company = await Company.create({
      name,
      email,
      password,
      phone,
      address
    });

    // Create default employer user
    const employer = await User.create({
      firstName: 'Admin',
      lastName: 'User',
      email: email,
      phone: phone,
      password: password,
      role: 'employer',
      company: company._id,
      employeeFunction: 'none'
    });

    const token = generateToken(employer._id, 'employer', company._id);

    res.status(201).json({
      success: true,
      token,
      company: {
        id: company._id,
        name: company.name,
        email: company.email
      },
      employer: {
        id: employer._id,
        name: `${employer.firstName} ${employer.lastName}`,
        role: employer.role
      }
    });
  } catch (error) {
    logger.error('Company registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// @route   POST /api/auth/user/login
// @desc    User login (employer/employee)
// @access  Public
router.post('/user/login', [
  body('email').isEmail(),
  body('password').notEmpty(),
  body('companyId').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, companyId } = req.body;

    // Find user
    const user = await User.findOne({ email, company: companyId }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id, user.role, user.company);

    // Log audit
    await AuditLog.create({
      action: 'LOGIN',
      entityType: 'User',
      entityId: user._id,
      entityName: user.fullName || `${user.firstName} ${user.lastName}`,
      performedBy: user._id,
      performedByName: `${user.firstName} ${user.lastName}`,
      performedByRole: user.role,
      company: user.company,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      },
      result: { success: true, statusCode: 200 }
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        employeeFunction: user.employeeFunction,
        employeeId: user.employeeId,
        company: user.company
      }
    });
  } catch (error) {
    logger.error('User login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// @route   POST /api/auth/fingerprint/verify
// @desc    Verify fingerprint for attendance clock-in
// @access  Public (with device auth)
router.post('/fingerprint/verify', async (req, res) => {
  try {
    const { fingerprintTemplate, deviceId, companyId, employeeId } = req.body;

    // In production, this would integrate with actual fingerprint hardware/API
    // For demo, we simulate fingerprint verification

    const user = await User.findOne({ 
      company: companyId, 
      employeeId,
      'fingerprintData.templateId': fingerprintTemplate 
    });

    if (!user) {
      return res.status(401).json({ 
        message: 'Fingerprint not recognized or not registered',
        verified: false 
      });
    }

    res.json({
      success: true,
      verified: true,
      user: {
        id: user._id,
        name: `${user.firstName} ${user.lastName}`,
        employeeId: user.employeeId,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('Fingerprint verification error:', error);
    res.status(500).json({ message: 'Fingerprint verification failed' });
  }
});

// @route   POST /api/auth/fingerprint/register
// @desc    Register fingerprint for employee
// @access  Private (Employer only)
router.post('/fingerprint/register', async (req, res) => {
  try {
    const { employeeId, fingerprintTemplate, deviceId } = req.body;

    // In production, this would store the template securely
    // For demo, we store a hashed reference
    const hashedTemplate = await bcrypt.hash(fingerprintTemplate, 10);

    const user = await User.findByIdAndUpdate(employeeId, {
      fingerprintData: {
        templateId: hashedTemplate,
        registeredAt: new Date(),
        deviceId
      }
    }, { new: true });

    if (!user) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    res.json({
      success: true,
      message: 'Fingerprint registered successfully',
      employee: {
        id: user._id,
        name: `${user.firstName} ${user.lastName}`
      }
    });
  } catch (error) {
    logger.error('Fingerprint registration error:', error);
    res.status(500).json({ message: 'Fingerprint registration failed' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', async (req, res) => {
  try {
    // This would normally use the protect middleware
    // For now, return a placeholder
    res.json({ message: 'Get current user endpoint' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
