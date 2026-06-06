/**
 * Company Routes
 * Company profile, settings, and management
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Company = require('../models/Company');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/company/profile
// @desc    Get company profile
// @access  Private (Employer)
router.get('/profile', protect, authorize('employer'), async (req, res) => {
  try {
    const company = await Company.findById(req.user.company);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json({ success: true, company });
  } catch (error) {
    logger.error('Get company profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/company/settings
// @desc    Update company settings
// @access  Private (Employer)
router.put('/settings', protect, authorize('employer'), async (req, res) => {
  try {
    const { settings } = req.body;

    const company = await Company.findByIdAndUpdate(
      req.user.company,
      { settings, updatedAt: Date.now() },
      { new: true }
    );

    // Log audit
    await AuditLog.create({
      action: 'SETTINGS_UPDATE',
      entityType: 'Company',
      entityId: company._id,
      entityName: company.name,
      performedBy: req.user._id,
      performedByName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      performedByRole: req.user.role,
      company: req.user.company,
      changes: { after: settings },
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    res.json({ success: true, company });
  } catch (error) {
    logger.error('Update company settings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/company/profile
// @desc    Update company profile
// @access  Private (Employer)
router.put('/profile', protect, authorize('employer'), async (req, res) => {
  try {
    const { name, email, phone, address } = req.body;

    const company = await Company.findByIdAndUpdate(
      req.user.company,
      { name, email, phone, address, updatedAt: Date.now() },
      { new: true }
    );

    res.json({ success: true, company });
  } catch (error) {
    logger.error('Update company profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
