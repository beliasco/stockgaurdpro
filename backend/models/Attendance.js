/**
 * Attendance Model
 * Fingerprint-based daily attendance tracking
 */

const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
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
  date: {
    type: Date,
    required: true
  },
  // Clock-in details
  clockIn: {
    time: { type: Date },
    fingerprintVerified: { type: Boolean, default: false },
    deviceId: { type: String },
    location: {
      latitude: Number,
      longitude: Number
    },
    ipAddress: String,
    method: {
      type: String,
      enum: ['fingerprint', 'manual', 'mobile_app', 'web'],
      default: 'fingerprint'
    }
  },
  // Clock-out details
  clockOut: {
    time: { type: Date },
    fingerprintVerified: { type: Boolean, default: false },
    deviceId: { type: String },
    location: {
      latitude: Number,
      longitude: Number
    },
    ipAddress: String,
    method: {
      type: String,
      enum: ['fingerprint', 'manual', 'mobile_app', 'web'],
      default: 'fingerprint'
    }
  },
  // Status
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'on_leave', 'half_day', 'early_departure'],
    default: 'absent'
  },
  // Working hours calculation
  workingHours: {
    expectedStart: { type: String, default: '08:00' },
    expectedEnd: { type: String, default: '17:00' },
    actualStart: { type: String },
    actualEnd: { type: String },
    totalHours: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    lateMinutes: { type: Number, default: 0 },
    earlyDepartureMinutes: { type: Number, default: 0 }
  },
  // Absence justification
  absenceReason: {
    reason: String,
    documentUrl: String,
    submittedAt: Date,
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    reviewNotes: String,
    reviewedAt: Date
  },
  // Salary impact
  salaryImpact: {
    deductionAmount: { type: Number, default: 0 },
    deductionPercentage: { type: Number, default: 0 },
    applied: { type: Boolean, default: false }
  },
  // Notes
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

// Compound index for unique attendance per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

// Pre-save to calculate working hours
attendanceSchema.pre('save', function(next) {
  if (this.clockIn && this.clockIn.time && this.clockOut && this.clockOut.time) {
    const diffMs = this.clockOut.time - this.clockIn.time;
    this.workingHours.totalHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2));
  }
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Attendance', attendanceSchema);
