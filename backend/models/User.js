/**
 * User Model (Employers & Employees)
 * Role-Based Access Control with employee functions
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['employer', 'employee'],
    required: [true, 'Role is required']
  },
  // Employee-specific fields
  employeeFunction: {
    type: String,
    enum: ['accounting', 'stock', 'sales_receipt', 'seller', 'buyer', 'manager', 'none'],
    default: 'none'
  },
  employeeId: {
    type: String,
    unique: true,
    sparse: true
  },
  baseSalary: {
    type: Number,
    default: 0
  },
  // Fingerprint data (hashed template ID from fingerprint device)
  fingerprintData: {
    templateId: { type: String, select: false },
    registeredAt: Date,
    deviceId: String
  },
  // Attendance tracking
  attendance: [{
    date: { type: Date, required: true },
    clockIn: Date,
    clockOut: Date,
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'on_leave', 'half_day'],
      default: 'absent'
    },
    fingerprintVerified: { type: Boolean, default: false },
    deviceId: String,
    location: {
      latitude: Number,
      longitude: Number
    },
    notes: String
  }],
  // Salary records
  salaryRecords: [{
    month: { type: String, required: true }, // YYYY-MM format
    year: { type: Number, required: true },
    baseSalary: { type: Number, required: true },
    daysWorked: { type: Number, default: 0 },
    daysAbsent: { type: Number, default: 0 },
    deductions: [{
      type: { type: String, enum: ['absence', 'advance', 'loan', 'other'] },
      amount: Number,
      reason: String,
      date: { type: Date, default: Date.now }
    }],
    advances: [{
      amount: Number,
      reason: String,
      date: { type: Date, default: Date.now },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
    }],
    netSalary: { type: Number, default: 0 },
    paidAt: Date,
    status: { type: String, enum: ['pending', 'paid', 'disputed'], default: 'pending' }
  }],
  // Company reference
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Company reference is required']
  },
  // Profile
  avatar: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Index for unique employee per company
userSchema.index({ email: 1, company: 1 }, { unique: true });
userSchema.index({ employeeId: 1, company: 1 }, { unique: true, sparse: true });

// Encrypt password
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Get full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Get current month attendance
userSchema.methods.getCurrentMonthAttendance = function() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  return this.attendance.filter(a => 
    a.date >= startOfMonth && a.date <= endOfMonth
  );
};

module.exports = mongoose.model('User', userSchema);
