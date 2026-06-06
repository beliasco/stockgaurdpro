/**
 * Attendance Routes
 * Fingerprint-based daily attendance tracking
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Company = require('../models/Company');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');
const cron = require('node-cron');

// @route   GET /api/attendance/today
// @desc    Get today's attendance for company
// @access  Private (Employer)
router.get('/today', protect, authorize('employer'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendances = await Attendance.find({
      company: req.user.company,
      date: {
        $gte: today,
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
      }
    }).populate('employee', 'firstName lastName employeeId baseSalary');

    // Get all active employees to show who hasn't clocked in
    const allEmployees = await User.find({
      company: req.user.company,
      role: 'employee',
      isActive: true
    }).select('firstName lastName employeeId baseSalary');

    const presentEmployeeIds = attendances.map(a => a.employee.toString());
    const absentEmployees = allEmployees.filter(e => !presentEmployeeIds.includes(e._id.toString()));

    res.json({
      success: true,
      present: attendances.filter(a => a.status === 'present' || a.status === 'late'),
      late: attendances.filter(a => a.status === 'late'),
      absent: attendances.filter(a => a.status === 'absent'),
      onLeave: attendances.filter(a => a.status === 'on_leave'),
      notYetClocked: absentEmployees,
      totalEmployees: allEmployees.length
    });
  } catch (error) {
    logger.error('Get today attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/employee/:employeeId
// @desc    Get attendance for specific employee
// @access  Private (Employer or self)
router.get('/employee/:employeeId', protect, async (req, res) => {
  try {
    const { month, year } = req.query;

    // Check authorization
    if (req.user.role !== 'employer' && req.user._id.toString() !== req.params.employeeId) {
      return res.status(403).json({ message: 'Not authorized to view this attendance' });
    }

    let query = { employee: req.params.employeeId };

    if (month && year) {
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0);
      query.date = { $gte: startDate, $lte: endDate };
    }

    const attendances = await Attendance.find(query)
      .sort({ date: -1 })
      .populate('employee', 'firstName lastName employeeId');

    // Calculate summary
    const summary = {
      totalDays: attendances.length,
      present: attendances.filter(a => a.status === 'present').length,
      absent: attendances.filter(a => a.status === 'absent').length,
      late: attendances.filter(a => a.status === 'late').length,
      onLeave: attendances.filter(a => a.status === 'on_leave').length,
      halfDay: attendances.filter(a => a.status === 'half_day').length,
      totalWorkingHours: attendances.reduce((sum, a) => sum + (a.workingHours.totalHours || 0), 0),
      totalLateMinutes: attendances.reduce((sum, a) => sum + (a.workingHours.lateMinutes || 0), 0)
    };

    res.json({ success: true, attendances, summary });
  } catch (error) {
    logger.error('Get employee attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/attendance/clock-in
// @desc    Clock in with fingerprint
// @access  Public (with device verification)
router.post('/clock-in', [
  body('employeeId').notEmpty(),
  body('companyId').notEmpty(),
  body('fingerprintVerified').isBoolean(),
  body('deviceId').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { employeeId, companyId, fingerprintVerified, deviceId, location, method } = req.body;

    // Verify employee exists and is active
    const employee = await User.findOne({
      _id: employeeId,
      company: companyId,
      role: 'employee',
      isActive: true
    });

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found or inactive' });
    }

    // Get company settings
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    // Check if already clocked in today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let attendance = await Attendance.findOne({
      employee: employeeId,
      company: companyId,
      date: {
        $gte: today,
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
      }
    });

    if (attendance && attendance.clockIn && attendance.clockIn.time) {
      return res.status(400).json({ 
        message: 'Already clocked in today',
        clockInTime: attendance.clockIn.time 
      });
    }

    // Determine status based on time
    const now = new Date();
    const expectedStart = company.settings.workingHours.start;
    const [expectedHour, expectedMinute] = expectedStart.split(':').map(Number);
    const expectedTime = new Date(now);
    expectedTime.setHours(expectedHour, expectedMinute, 0, 0);

    let status = 'present';
    let lateMinutes = 0;

    if (now > expectedTime) {
      lateMinutes = Math.floor((now - expectedTime) / (1000 * 60));
      if (lateMinutes > 15) {
        status = 'late';
      }
    }

    // Create or update attendance
    if (!attendance) {
      attendance = new Attendance({
        employee: employeeId,
        company: companyId,
        date: today,
        status
      });
    }

    attendance.clockIn = {
      time: now,
      fingerprintVerified: fingerprintVerified || false,
      deviceId,
      location: location || {},
      ipAddress: req.ip,
      method: method || 'fingerprint'
    };
    attendance.status = status;
    attendance.workingHours = {
      expectedStart: company.settings.workingHours.start,
      expectedEnd: company.settings.workingHours.end,
      actualStart: now.toTimeString().slice(0, 5),
      lateMinutes
    };

    await attendance.save();

    // Log audit
    await AuditLog.create({
      action: 'ATTENDANCE_CLOCK_IN',
      entityType: 'Attendance',
      entityId: attendance._id,
      entityName: `${employee.firstName} ${employee.lastName}`,
      performedBy: employeeId,
      performedByName: `${employee.firstName} ${employee.lastName}`,
      performedByRole: 'employee',
      company: companyId,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    res.json({
      success: true,
      attendance: {
        id: attendance._id,
        status: attendance.status,
        clockIn: attendance.clockIn,
        lateMinutes,
        message: status === 'late' ? `You are ${lateMinutes} minutes late` : 'Clocked in successfully'
      }
    });
  } catch (error) {
    logger.error('Clock in error:', error);
    res.status(500).json({ message: 'Server error during clock-in' });
  }
});

// @route   POST /api/attendance/clock-out
// @desc    Clock out
// @access  Public (with device verification)
router.post('/clock-out', [
  body('employeeId').notEmpty(),
  body('companyId').notEmpty(),
  body('fingerprintVerified').isBoolean(),
  body('deviceId').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { employeeId, companyId, fingerprintVerified, deviceId, location, method } = req.body;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendance = await Attendance.findOne({
      employee: employeeId,
      company: companyId,
      date: {
        $gte: today,
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
      }
    });

    if (!attendance) {
      return res.status(400).json({ message: 'No clock-in record found for today' });
    }

    if (attendance.clockOut && attendance.clockOut.time) {
      return res.status(400).json({ message: 'Already clocked out today' });
    }

    const now = new Date();
    const company = await Company.findById(companyId);
    const [expectedEndHour, expectedEndMinute] = company.settings.workingHours.end.split(':').map(Number);
    const expectedEndTime = new Date(now);
    expectedEndTime.setHours(expectedEndHour, expectedEndMinute, 0, 0);

    let earlyDepartureMinutes = 0;
    if (now < expectedEndTime) {
      earlyDepartureMinutes = Math.floor((expectedEndTime - now) / (1000 * 60));
    }

    attendance.clockOut = {
      time: now,
      fingerprintVerified: fingerprintVerified || false,
      deviceId,
      location: location || {},
      ipAddress: req.ip,
      method: method || 'fingerprint'
    };
    attendance.workingHours.actualEnd = now.toTimeString().slice(0, 5);
    attendance.workingHours.earlyDepartureMinutes = earlyDepartureMinutes;

    // Calculate total hours
    if (attendance.clockIn && attendance.clockIn.time) {
      const diffMs = now - attendance.clockIn.time;
      attendance.workingHours.totalHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2));
    }

    await attendance.save();

    // Log audit
    await AuditLog.create({
      action: 'ATTENDANCE_CLOCK_OUT',
      entityType: 'Attendance',
      entityId: attendance._id,
      entityName: `Employee ${employeeId}`,
      performedBy: employeeId,
      performedByName: `Employee ${employeeId}`,
      performedByRole: 'employee',
      company: companyId,
      requestDetails: {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        method: req.method,
        path: req.path
      }
    });

    res.json({
      success: true,
      attendance: {
        id: attendance._id,
        clockIn: attendance.clockIn,
        clockOut: attendance.clockOut,
        totalHours: attendance.workingHours.totalHours,
        earlyDepartureMinutes,
        message: earlyDepartureMinutes > 0 ? `Early departure by ${earlyDepartureMinutes} minutes` : 'Clocked out successfully'
      }
    });
  } catch (error) {
    logger.error('Clock out error:', error);
    res.status(500).json({ message: 'Server error during clock-out' });
  }
});

// @route   POST /api/attendance/absence-reason
// @desc    Submit absence reason
// @access  Private (Employee - self)
router.post('/absence-reason', protect, async (req, res) => {
  try {
    const { date, reason, documentUrl } = req.body;

    // Only employees can submit absence reasons for themselves
    if (req.user.role !== 'employee') {
      return res.status(403).json({ message: 'Only employees can submit absence reasons' });
    }

    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    let attendance = await Attendance.findOne({
      employee: req.user._id,
      company: req.user.company,
      date: attendanceDate
    });

    if (!attendance) {
      attendance = new Attendance({
        employee: req.user._id,
        company: req.user.company,
        date: attendanceDate,
        status: 'absent'
      });
    }

    attendance.absenceReason = {
      reason,
      documentUrl: documentUrl || '',
      submittedAt: new Date(),
      reviewStatus: 'pending'
    };

    await attendance.save();

    res.json({
      success: true,
      message: 'Absence reason submitted successfully',
      attendance
    });
  } catch (error) {
    logger.error('Submit absence reason error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/attendance/:id/review-absence
// @desc    Review absence reason (Employer)
// @access  Private (Employer)
router.put('/:id/review-absence', protect, authorize('employer'), async (req, res) => {
  try {
    const { status, notes } = req.body;

    const attendance = await Attendance.findById(req.params.id);
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    if (attendance.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    attendance.absenceReason.reviewStatus = status;
    attendance.absenceReason.reviewNotes = notes;
    attendance.absenceReason.reviewedBy = req.user._id;
    attendance.absenceReason.reviewedAt = new Date();

    // If approved, change status to on_leave
    if (status === 'approved') {
      attendance.status = 'on_leave';
    }

    await attendance.save();

    res.json({
      success: true,
      message: `Absence reason ${status}`,
      attendance
    });
  } catch (error) {
    logger.error('Review absence error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/report
// @desc    Get attendance report
// @access  Private (Employer)
router.get('/report', protect, authorize('employer'), async (req, res) => {
  try {
    const { month, year } = req.query;

    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(month), 0);

    const attendances = await Attendance.find({
      company: req.user.company,
      date: { $gte: startDate, $lte: endDate }
    }).populate('employee', 'firstName lastName employeeId baseSalary');

    // Generate report summary
    const report = {
      period: `${month}/${year}`,
      totalRecords: attendances.length,
      present: attendances.filter(a => a.status === 'present').length,
      absent: attendances.filter(a => a.status === 'absent').length,
      late: attendances.filter(a => a.status === 'late').length,
      onLeave: attendances.filter(a => a.status === 'on_leave').length,
      halfDay: attendances.filter(a => a.status === 'half_day').length,
      employeeBreakdown: {}
    };

    // Breakdown by employee
    attendances.forEach(a => {
      const empId = a.employee._id.toString();
      if (!report.employeeBreakdown[empId]) {
        report.employeeBreakdown[empId] = {
          name: `${a.employee.firstName} ${a.employee.lastName}`,
          employeeId: a.employee.employeeId,
          present: 0, absent: 0, late: 0, onLeave: 0, halfDay: 0,
          totalHours: 0
        };
      }
      report.employeeBreakdown[empId][a.status.replace('_', '')]++;
      report.employeeBreakdown[empId].totalHours += a.workingHours.totalHours || 0;
    });

    res.json({ success: true, report });
  } catch (error) {
    logger.error('Get attendance report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Auto-process absent employees at end of day (runs at 23:59)
cron.schedule('59 23 * * *', async () => {
  try {
    logger.info('Running daily attendance auto-processing');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const companies = await Company.find({ isActive: true });

    for (const company of companies) {
      const employees = await User.find({
        company: company._id,
        role: 'employee',
        isActive: true
      });

      for (const employee of employees) {
        const attendance = await Attendance.findOne({
          employee: employee._id,
          company: company._id,
          date: {
            $gte: today,
            $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
          }
        });

        // If no attendance record or no clock-in, mark as absent
        if (!attendance || !attendance.clockIn || !attendance.clockIn.time) {
          if (!attendance) {
            await Attendance.create({
              employee: employee._id,
              company: company._id,
              date: today,
              status: 'absent'
            });
          } else if (!attendance.clockIn || !attendance.clockIn.time) {
            attendance.status = 'absent';
            await attendance.save();
          }
        }
      }
    }

    logger.info('Daily attendance auto-processing completed');
  } catch (error) {
    logger.error('Auto-process attendance error:', error);
  }
});

module.exports = router;
