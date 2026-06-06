/**
 * Salary Record Model
 * Monthly salary calculation with deductions and advances
 */

const mongoose = require('mongoose');

const salarySchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  // Period
  month: {
    type: Number,
    required: true,
    min: 1,
    max: 12
  },
  year: {
    type: Number,
    required: true
  },
  period: {
    type: String,
    required: true
  }, // YYYY-MM format

  // Base salary
  baseSalary: {
    type: Number,
    required: true
  },

  // Attendance summary
  attendanceSummary: {
    totalDays: { type: Number, default: 0 },
    presentDays: { type: Number, default: 0 },
    absentDays: { type: Number, default: 0 },
    lateDays: { type: Number, default: 0 },
    halfDays: { type: Number, default: 0 },
    leaveDays: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 }
  },

  // Earnings
  earnings: {
    basePay: { type: Number, default: 0 },
    overtimePay: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    allowances: { type: Number, default: 0 },
    commission: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 }
  },

  // Deductions
  deductions: [{
    type: {
      type: String,
      enum: ['absence', 'late', 'advance', 'loan', 'tax', 'pension', 'insurance', 'other'],
      required: true
    },
    description: String,
    amount: { type: Number, required: true },
    percentage: { type: Number, default: 0 },
    date: { type: Date, default: Date.now },
    reference: String
  }],
  totalDeductions: {
    type: Number,
    default: 0
  },

  // Advances (already paid)
  advances: [{
    advanceId: { type: mongoose.Schema.Types.ObjectId },
    amount: { type: Number, required: true },
    date: { type: Date, required: true },
    reason: String,
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }],
  totalAdvances: {
    type: Number,
    default: 0
  },

  // Net calculation
  netSalary: {
    type: Number,
    default: 0
  },

  // Payment details
  payment: {
    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed', 'disputed'],
      default: 'pending'
    },
    paidAt: Date,
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'cash', 'check', 'mobile_money', 'other']
    },
    transactionReference: String,
    bankAccount: String,
    bankName: String
  },

  // Payslip
  payslip: {
    generatedAt: Date,
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    pdfUrl: String,
    sentToEmployee: { type: Boolean, default: false }
  },

  // Employee confirmation
  employeeConfirmation: {
    confirmed: { type: Boolean, default: false },
    confirmedAt: Date,
    disputes: [{
      issue: String,
      submittedAt: { type: Date, default: Date.now },
      status: { type: String, enum: ['open', 'resolved', 'rejected'], default: 'open' },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      resolution: String,
      resolvedAt: Date
    }]
  },

  notes: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index for unique salary per employee per month
salarySchema.index({ employee: 1, period: 1 }, { unique: true });

// Pre-save to calculate net salary
salarySchema.pre('save', function(next) {
  this.totalDeductions = this.deductions.reduce((sum, d) => sum + d.amount, 0);
  this.totalAdvances = this.advances.reduce((sum, a) => sum + a.amount, 0);
  this.netSalary = this.earnings.totalEarnings - this.totalDeductions - this.totalAdvances;
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Salary', salarySchema);
