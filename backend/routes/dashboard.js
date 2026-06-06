/**
 * Dashboard Routes
 * Analytics, metrics, and overview data
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Inventory = require('../models/Inventory');
const Withdrawal = require('../models/Withdrawal');
const Attendance = require('../models/Attendance');
const Salary = require('../models/Salary');
const User = require('../models/User');
const Communication = require('../models/Communication');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/dashboard/overview
// @desc    Get dashboard overview metrics
// @access  Private (Employer, Manager, Accounting)
router.get('/overview', protect, async (req, res) => {
  try {
    // Check authorization
    if (req.user.role !== 'employer' && 
        !['manager', 'accounting', 'stock'].includes(req.user.employeeFunction)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const companyId = req.user.company;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Inventory metrics
    const totalInventory = await Inventory.countDocuments({ company: companyId, isActive: true });
    const lowStockItems = await Inventory.countDocuments({
      company: companyId,
      isActive: true,
      $expr: { $lte: ['$quantity', '$reorderPoint'] }
    });
    const totalInventoryValue = await Inventory.aggregate([
      { $match: { company: companyId, isActive: true } },
      { $group: { _id: null, total: { $sum: { $multiply: ['$quantity', '$unitCost'] } } } }
    ]);

    // Withdrawal metrics
    const pendingWithdrawals = await Withdrawal.countDocuments({
      company: companyId,
      status: { $in: ['pending', 'approved_by_manager', 'approved_by_employer'] }
    });
    const todayWithdrawals = await Withdrawal.countDocuments({
      company: companyId,
      createdAt: { $gte: today }
    });
    const monthWithdrawals = await Withdrawal.countDocuments({
      company: companyId,
      createdAt: { $gte: startOfMonth }
    });

    // Attendance metrics
    const todayAttendance = await Attendance.countDocuments({
      company: companyId,
      date: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
      status: { $in: ['present', 'late'] }
    });
    const todayAbsent = await Attendance.countDocuments({
      company: companyId,
      date: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
      status: 'absent'
    });
    const totalEmployees = await User.countDocuments({
      company: companyId,
      role: 'employee',
      isActive: true
    });

    // Communication metrics
    const unreadMessages = await Communication.countDocuments({
      company: companyId,
      recipient: req.user._id,
      status: 'unread'
    });
    const pendingComplaints = await Communication.countDocuments({
      company: companyId,
      type: 'complaint',
      status: { $in: ['unread', 'in_progress'] }
    });

    // Salary metrics
    const pendingSalaries = await Salary.countDocuments({
      company: companyId,
      'payment.status': 'pending'
    });
    const disputedSalaries = await Salary.countDocuments({
      company: companyId,
      'payment.status': 'disputed'
    });

    res.json({
      success: true,
      overview: {
        inventory: {
          totalItems: totalInventory,
          lowStock: lowStockItems,
          totalValue: totalInventoryValue[0]?.total || 0
        },
        withdrawals: {
          pending: pendingWithdrawals,
          today: todayWithdrawals,
          thisMonth: monthWithdrawals
        },
        attendance: {
          presentToday: todayAttendance,
          absentToday: todayAbsent,
          totalEmployees,
          attendanceRate: totalEmployees > 0 ? ((todayAttendance / totalEmployees) * 100).toFixed(1) : 0
        },
        communication: {
          unreadMessages,
          pendingComplaints
        },
        salary: {
          pendingPayments: pendingSalaries,
          disputed: disputedSalaries
        }
      }
    });
  } catch (error) {
    logger.error('Get dashboard overview error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/dashboard/inventory-chart
// @desc    Get inventory data for charts
// @access  Private (Employer, Stock, Manager)
router.get('/inventory-chart', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employer' && 
        !['manager', 'stock'].includes(req.user.employeeFunction)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const companyId = req.user.company;

    // Inventory by category
    const byCategory = await Inventory.aggregate([
      { $match: { company: companyId, isActive: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalValue: { $sum: { $multiply: ['$quantity', '$unitCost'] } },
          totalQuantity: { $sum: '$quantity' }
        }
      }
    ]);

    // Stock movement trends (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const movementTrend = await Inventory.aggregate([
      { $match: { company: companyId } },
      { $unwind: '$movements' },
      { $match: { 'movements.timestamp': { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$movements.timestamp' } },
            type: '$movements.type'
          },
          totalQuantity: { $sum: '$movements.quantity' }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    res.json({
      success: true,
      byCategory,
      movementTrend
    });
  } catch (error) {
    logger.error('Get inventory chart error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/dashboard/attendance-chart
// @desc    Get attendance data for charts
// @access  Private (Employer)
router.get('/attendance-chart', protect, authorize('employer'), async (req, res) => {
  try {
    const companyId = req.user.company;
    const { days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const attendanceData = await Attendance.aggregate([
      {
        $match: {
          company: companyId,
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    // Attendance by employee function
    const byFunction = await Attendance.aggregate([
      {
        $match: {
          company: companyId,
          date: { $gte: startDate }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeData'
        }
      },
      { $unwind: '$employeeData' },
      {
        $group: {
          _id: '$employeeData.employeeFunction',
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          },
          absent: {
            $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] }
          },
          late: {
            $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] }
          }
        }
      }
    ]);

    res.json({
      success: true,
      attendanceData,
      byFunction
    });
  } catch (error) {
    logger.error('Get attendance chart error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/dashboard/withdrawal-chart
// @desc    Get withdrawal data for charts
// @access  Private (Employer, Manager)
router.get('/withdrawal-chart', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'manager') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const companyId = req.user.company;
    const { days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Withdrawals by status
    const byStatus = await Withdrawal.aggregate([
      {
        $match: {
          company: companyId,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$totalCost' }
        }
      }
    ]);

    // Daily withdrawal trend
    const dailyTrend = await Withdrawal.aggregate([
      {
        $match: {
          company: companyId,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          totalValue: { $sum: '$totalCost' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Top items withdrawn
    const topItems = await Withdrawal.aggregate([
      {
        $match: {
          company: companyId,
          createdAt: { $gte: startDate }
        }
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.itemName',
          totalQuantity: { $sum: '$items.quantity' },
          totalValue: { $sum: '$items.totalCost' },
          count: { $sum: 1 }
        }
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      byStatus,
      dailyTrend,
      topItems
    });
  } catch (error) {
    logger.error('Get withdrawal chart error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/dashboard/employee-dashboard
// @desc    Get employee-specific dashboard data
// @access  Private (Employee)
router.get('/employee-dashboard', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employee') {
      return res.status(403).json({ message: 'Employee access only' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Today's attendance
    const todayAttendance = await Attendance.findOne({
      employee: req.user._id,
      company: req.user.company,
      date: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) }
    });

    // Month attendance summary
    const monthAttendance = await Attendance.find({
      employee: req.user._id,
      company: req.user.company,
      date: { $gte: startOfMonth }
    });

    const attendanceSummary = {
      present: monthAttendance.filter(a => a.status === 'present').length,
      absent: monthAttendance.filter(a => a.status === 'absent').length,
      late: monthAttendance.filter(a => a.status === 'late').length,
      onLeave: monthAttendance.filter(a => a.status === 'on_leave').length,
      totalHours: monthAttendance.reduce((sum, a) => sum + (a.workingHours.totalHours || 0), 0)
    };

    // Current month salary
    const period = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const currentSalary = await Salary.findOne({
      employee: req.user._id,
      period
    });

    // Unread messages
    const unreadMessages = await Communication.countDocuments({
      recipient: req.user._id,
      company: req.user.company,
      status: 'unread'
    });

    // Pending advance requests
    const pendingAdvances = req.user.salaryRecords?.reduce((count, sr) => {
      return count + (sr.advances?.filter(a => a.status === 'pending').length || 0);
    }, 0) || 0;

    res.json({
      success: true,
      todayAttendance: todayAttendance || { status: 'not_clocked' },
      attendanceSummary,
      currentSalary: currentSalary || null,
      unreadMessages,
      pendingAdvances,
      baseSalary: req.user.baseSalary
    });
  } catch (error) {
    logger.error('Get employee dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
