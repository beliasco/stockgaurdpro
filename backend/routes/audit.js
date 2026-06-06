/**
 * Audit Log Routes
 * Complete audit trail for accountability and transparency
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/audit
// @desc    Get all audit logs for company
// @access  Private (Employer)
router.get('/', protect, authorize('employer'), async (req, res) => {
  try {
    const { 
      action, 
      entityType, 
      performedBy, 
      startDate, 
      endDate, 
      severity,
      page = 1, 
      limit = 50 
    } = req.query;

    let query = { company: req.user.company };

    if (action) query.action = action;
    if (entityType) query.entityType = entityType;
    if (performedBy) query.performedBy = performedBy;
    if (severity) query.severity = severity;
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const logs = await AuditLog.find(query)
      .populate('performedBy', 'firstName lastName role employeeFunction')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await AuditLog.countDocuments(query);

    // Summary statistics
    const stats = await AuditLog.aggregate([
      { $match: { company: req.user.company } },
      { $group: {
        _id: '$action',
        count: { $sum: 1 }
      }}
    ]);

    res.json({
      success: true,
      count: logs.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      stats,
      logs
    });
  } catch (error) {
    logger.error('Get audit logs error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/audit/user/:userId
// @desc    Get audit logs for specific user
// @access  Private (Employer)
router.get('/user/:userId', protect, authorize('employer'), async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const logs = await AuditLog.find({
      company: req.user.company,
      performedBy: req.params.userId
    })
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await AuditLog.countDocuments({
      company: req.user.company,
      performedBy: req.params.userId
    });

    res.json({
      success: true,
      count: logs.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      logs
    });
  } catch (error) {
    logger.error('Get user audit logs error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/audit/entity/:entityType/:entityId
// @desc    Get audit logs for specific entity
// @access  Private (Employer)
router.get('/entity/:entityType/:entityId', protect, authorize('employer'), async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const logs = await AuditLog.find({
      company: req.user.company,
      entityType: req.params.entityType,
      entityId: req.params.entityId
    })
      .populate('performedBy', 'firstName lastName role')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await AuditLog.countDocuments({
      company: req.user.company,
      entityType: req.params.entityType,
      entityId: req.params.entityId
    });

    res.json({
      success: true,
      count: logs.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      logs
    });
  } catch (error) {
    logger.error('Get entity audit logs error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/audit/summary
// @desc    Get audit summary dashboard data
// @access  Private (Employer)
router.get('/summary', protect, authorize('employer'), async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const summary = await AuditLog.aggregate([
      {
        $match: {
          company: req.user.company,
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalActions: { $sum: 1 },
          successfulActions: {
            $sum: { $cond: [{ $eq: ['$result.success', true] }, 1, 0] }
          },
          failedActions: {
            $sum: { $cond: [{ $eq: ['$result.success', false] }, 1, 0] }
          },
          criticalActions: {
            $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] }
          }
        }
      }
    ]);

    // Actions by type
    const actionsByType = await AuditLog.aggregate([
      {
        $match: {
          company: req.user.company,
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$action',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Actions by user
    const actionsByUser = await AuditLog.aggregate([
      {
        $match: {
          company: req.user.company,
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$performedBy',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Populate user names
    const userIds = actionsByUser.map(a => a._id).filter(id => id);
    const users = await require('../models/User').find({
      _id: { $in: userIds }
    }).select('firstName lastName');

    const userMap = {};
    users.forEach(u => {
      userMap[u._id.toString()] = `${u.firstName} ${u.lastName}`;
    });

    const actionsByUserWithNames = actionsByUser.map(a => ({
      userId: a._id,
      userName: userMap[a._id?.toString()] || 'Unknown',
      count: a.count
    }));

    res.json({
      success: true,
      summary: summary[0] || {
        totalActions: 0,
        successfulActions: 0,
        failedActions: 0,
        criticalActions: 0
      },
      actionsByType,
      actionsByUser: actionsByUserWithNames
    });
  } catch (error) {
    logger.error('Get audit summary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
