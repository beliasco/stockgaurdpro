/**
 * Salary Routes
 * Monthly salary calculation, deductions, advances, and payslips
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const Salary = require('../models/Salary');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Company = require('../models/Company');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @route   GET /api/salary
// @desc    Get all salary records for company
// @access  Private (Employer, Accounting)
router.get('/', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'accounting') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { month, year, status, page = 1, limit = 20 } = req.query;

    let query = { company: req.user.company };
    if (month) query.month = parseInt(month);
    if (year) query.year = parseInt(year);
    if (status) query['payment.status'] = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const salaries = await Salary.find(query)
      .populate('employee', 'firstName lastName employeeId baseSalary')
      .sort({ year: -1, month: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Salary.countDocuments(query);

    res.json({
      success: true,
      count: salaries.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      salaries
    });
  } catch (error) {
    logger.error('Get salaries error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/salary/my-salary
// @desc    Get own salary records (Employee)
// @access  Private (Employee)
router.get('/my-salary', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employee') {
      return res.status(403).json({ message: 'Only employees can view their salary' });
    }

    const { year } = req.query;

    let query = { employee: req.user._id };
    if (year) query.year = parseInt(year);

    const salaries = await Salary.find(query)
      .sort({ year: -1, month: -1 });

    res.json({ success: true, salaries });
  } catch (error) {
    logger.error('Get my salary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/salary/:id
// @desc    Get single salary record
// @access  Private (Employer, Accounting, or self)
router.get('/:id', protect, async (req, res) => {
  try {
    const salary = await Salary.findById(req.params.id)
      .populate('employee', 'firstName lastName employeeId baseSalary phone email')
      .populate('payment.paidBy', 'firstName lastName')
      .populate('employeeConfirmation.disputes.resolvedBy', 'firstName lastName');

    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    // Check authorization
    if (req.user.role !== 'employer' && 
        req.user.employeeFunction !== 'accounting' &&
        req.user._id.toString() !== salary.employee.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ success: true, salary });
  } catch (error) {
    logger.error('Get salary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/salary/generate
// @desc    Generate monthly salary for all employees
// @access  Private (Employer, Accounting)
router.post('/generate', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'accounting') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { month, year } = req.body;
    const period = `${year}-${String(month).padStart(2, '0')}`;

    const company = await Company.findById(req.user.company);
    const employees = await User.find({
      company: req.user.company,
      role: 'employee',
      isActive: true
    });

    const generatedSalaries = [];
    const errors = [];

    for (const employee of employees) {
      try {
        // Check if salary already exists for this period
        const existingSalary = await Salary.findOne({
          employee: employee._id,
          period
        });

        if (existingSalary) {
          errors.push({ employee: employee.fullName, error: 'Salary already exists for this period' });
          continue;
        }

        // Get attendance for the month
        const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        const endDate = new Date(parseInt(year), parseInt(month), 0);

        const attendances = await Attendance.find({
          employee: employee._id,
          company: req.user.company,
          date: { $gte: startDate, $lte: endDate }
        });

        // Calculate attendance summary
        const presentDays = attendances.filter(a => a.status === 'present').length;
        const absentDays = attendances.filter(a => a.status === 'absent').length;
        const lateDays = attendances.filter(a => a.status === 'late').length;
        const halfDays = attendances.filter(a => a.status === 'half_day').length;
        const leaveDays = attendances.filter(a => a.status === 'on_leave').length;
        const totalDays = attendances.length;
        const overtimeHours = attendances.reduce((sum, a) => sum + (a.workingHours.overtimeHours || 0), 0);

        // Calculate working days in month (excluding weekends based on company settings)
        const workingDaysInMonth = getWorkingDaysInMonth(parseInt(year), parseInt(month), company.settings.workingDays);

        // Calculate base pay (pro-rated for absences)
        const dailyRate = employee.baseSalary / workingDaysInMonth;
        const daysWorked = presentDays + (halfDays * 0.5) + leaveDays;
        const basePay = Math.round(dailyRate * daysWorked);

        // Calculate overtime pay (1.5x hourly rate)
        const hourlyRate = employee.baseSalary / (workingDaysInMonth * 8); // Assuming 8-hour days
        const overtimePay = Math.round(overtimeHours * hourlyRate * 1.5);

        // Calculate deductions
        const deductions = [];
        let totalDeductions = 0;

        // Absence deduction
        if (absentDays > 0 && company.settings.autoDeductAbsence) {
          const absenceDeduction = Math.round(dailyRate * absentDays * company.settings.absenceDeductionRate);
          deductions.push({
            type: 'absence',
            description: `Absence deduction for ${absentDays} day(s)`,
            amount: absenceDeduction,
            percentage: company.settings.absenceDeductionRate * 100
          });
          totalDeductions += absenceDeduction;
        }

        // Late deduction (if applicable)
        const totalLateMinutes = attendances.reduce((sum, a) => sum + (a.workingHours.lateMinutes || 0), 0);
        if (totalLateMinutes > 60) {
          const lateHours = Math.floor(totalLateMinutes / 60);
          const lateDeduction = Math.round(lateHours * hourlyRate);
          deductions.push({
            type: 'late',
            description: `Late deduction for ${totalLateMinutes} minutes`,
            amount: lateDeduction
          });
          totalDeductions += lateDeduction;
        }

        // Get approved advances for this month
        const advances = employee.salaryRecords
          ?.find(sr => sr.period === period)?.advances
          ?.filter(a => a.status === 'approved') || [];

        const totalAdvances = advances.reduce((sum, a) => sum + a.amount, 0);

        // Total earnings
        const totalEarnings = basePay + overtimePay;

        // Net salary
        const netSalary = totalEarnings - totalDeductions - totalAdvances;

        const salary = await Salary.create({
          employee: employee._id,
          company: req.user.company,
          month: parseInt(month),
          year: parseInt(year),
          period,
          baseSalary: employee.baseSalary,
          attendanceSummary: {
            totalDays,
            presentDays,
            absentDays,
            lateDays,
            halfDays,
            leaveDays,
            overtimeHours
          },
          earnings: {
            basePay,
            overtimePay,
            bonus: 0,
            allowances: 0,
            commission: 0,
            totalEarnings
          },
          deductions,
          totalDeductions,
          advances: advances.map(a => ({
            advanceId: a._id,
            amount: a.amount,
            date: a.date,
            reason: a.reason,
            approvedBy: a.approvedBy
          })),
          totalAdvances,
          netSalary
        });

        generatedSalaries.push(salary);
      } catch (empError) {
        errors.push({ employee: employee.fullName, error: empError.message });
      }
    }

    // Log audit
    await AuditLog.create({
      action: 'SALARY_PAY',
      entityType: 'Salary',
      entityName: `Salary generation for ${period}`,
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

    res.json({
      success: true,
      generated: generatedSalaries.length,
      errors: errors.length > 0 ? errors : undefined,
      salaries: generatedSalaries
    });
  } catch (error) {
    logger.error('Generate salary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/salary/advance
// @desc    Request salary advance
// @access  Private (Employee - self)
router.post('/advance', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employee') {
      return res.status(403).json({ message: 'Only employees can request advances' });
    }

    const { amount, reason } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid advance amount required' });
    }

    if (amount > req.user.baseSalary * 0.5) {
      return res.status(400).json({ message: 'Advance cannot exceed 50% of base salary' });
    }

    // Add advance to user's salary records
    const now = new Date();
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let salaryRecord = req.user.salaryRecords?.find(sr => sr.period === period);
    if (!salaryRecord) {
      salaryRecord = {
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        baseSalary: req.user.baseSalary,
        advances: []
      };
      req.user.salaryRecords = req.user.salaryRecords || [];
      req.user.salaryRecords.push(salaryRecord);
    }

    salaryRecord.advances.push({
      amount: parseFloat(amount),
      reason: reason || 'Salary advance',
      date: new Date(),
      status: 'pending'
    });

    await req.user.save();

    res.json({
      success: true,
      message: 'Advance request submitted successfully',
      advance: {
        amount: parseFloat(amount),
        reason,
        status: 'pending',
        date: new Date()
      }
    });
  } catch (error) {
    logger.error('Request advance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/salary/:id/approve-advance
// @desc    Approve salary advance
// @access  Private (Employer)
router.put('/:id/approve-advance', protect, authorize('employer'), async (req, res) => {
  try {
    const { advanceIndex, status } = req.body;

    const salary = await Salary.findById(req.params.id);
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    if (salary.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (salary.advances[advanceIndex]) {
      salary.advances[advanceIndex].status = status;
      salary.advances[advanceIndex].approvedBy = req.user._id;
      salary.markModified('advances');
      await salary.save();
    }

    res.json({
      success: true,
      message: `Advance ${status}`,
      salary
    });
  } catch (error) {
    logger.error('Approve advance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/salary/:id/pay
// @desc    Mark salary as paid
// @access  Private (Employer, Accounting)
router.put('/:id/pay', protect, async (req, res) => {
  try {
    if (req.user.role !== 'employer' && req.user.employeeFunction !== 'accounting') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { paymentMethod, transactionReference, bankAccount, bankName } = req.body;

    const salary = await Salary.findById(req.params.id);
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    if (salary.company.toString() !== req.user.company.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    salary.payment.status = 'paid';
    salary.payment.paidAt = new Date();
    salary.payment.paidBy = req.user._id;
    salary.payment.paymentMethod = paymentMethod || 'bank_transfer';
    salary.payment.transactionReference = transactionReference;
    salary.payment.bankAccount = bankAccount;
    salary.payment.bankName = bankName;

    await salary.save();

    // Log audit
    await AuditLog.create({
      action: 'SALARY_PAY',
      entityType: 'Salary',
      entityId: salary._id,
      entityName: `Salary payment for ${salary.period}`,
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

    res.json({
      success: true,
      message: 'Salary marked as paid',
      salary
    });
  } catch (error) {
    logger.error('Pay salary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/salary/:id/dispute
// @desc    Submit salary dispute
// @access  Private (Employee - self)
router.post('/:id/dispute', protect, async (req, res) => {
  try {
    const { issue } = req.body;

    const salary = await Salary.findById(req.params.id);
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    if (req.user._id.toString() !== salary.employee.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    salary.employeeConfirmation.disputes.push({
      issue,
      submittedAt: new Date(),
      status: 'open'
    });
    salary.employeeConfirmation.confirmed = false;
    salary.payment.status = 'disputed';

    await salary.save();

    res.json({
      success: true,
      message: 'Dispute submitted successfully',
      salary
    });
  } catch (error) {
    logger.error('Salary dispute error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to calculate working days in a month
function getWorkingDaysInMonth(year, month, workingDays) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDaysCount = 0;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const dayName = dayNames[date.getDay()];
    if (workingDays.includes(dayName)) {
      workingDaysCount++;
    }
  }

  return workingDaysCount;
}

module.exports = router;
