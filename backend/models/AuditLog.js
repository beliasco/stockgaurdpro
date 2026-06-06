/**
 * Audit Log Model
 * Complete audit trail for all system actions
 */

const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema({
  // Action details
  action: {
    type: String,
    required: [true, 'Action type is required'],
    enum: [
      'LOGIN', 'LOGOUT', 'CREATE', 'READ', 'UPDATE', 'DELETE',
      'WITHDRAWAL_REQUEST', 'WITHDRAWAL_APPROVE', 'WITHDRAWAL_REJECT',
      'WITHDRAWAL_COMPLETE', 'STOCK_IN', 'STOCK_OUT', 'STOCK_ADJUST',
      'ATTENDANCE_CLOCK_IN', 'ATTENDANCE_CLOCK_OUT', 'SALARY_PAY',
      'SALARY_DISPUTE', 'COMMUNICATION_SEND', 'COMMUNICATION_READ',
      'USER_CREATE', 'USER_UPDATE', 'USER_DELETE', 'ROLE_CHANGE',
      'SETTINGS_UPDATE', 'BACKUP', 'EXPORT', 'IMPORT'
    ]
  },

  // Entity affected
  entityType: {
    type: String,
    required: true,
    enum: ['User', 'Company', 'Inventory', 'Withdrawal', 'Attendance', 
           'Salary', 'Communication', 'Settings', 'System']
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId
  },
  entityName: {
    type: String
  },

  // Actor
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  performedByName: {
    type: String
  },
  performedByRole: {
    type: String
  },

  // Changes (for UPDATE actions)
  changes: {
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed,
    fieldsChanged: [String]
  },

  // Request details
  requestDetails: {
    ipAddress: String,
    userAgent: String,
    method: String,
    path: String,
    body: mongoose.Schema.Types.Mixed,
    query: mongoose.Schema.Types.Mixed,
    params: mongoose.Schema.Types.Mixed
  },

  // Result
  result: {
    success: { type: Boolean, default: true },
    statusCode: Number,
    errorMessage: String,
    errorStack: String
  },

  // Severity
  severity: {
    type: String,
    enum: ['info', 'warning', 'critical'],
    default: 'info'
  },

  // Company reference
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },

  // Timestamp
  timestamp: {
    type: Date,
    default: Date.now
  },

  // Retention
  retentionPeriod: {
    type: Number,
    default: 2555 // 7 years in days
  }
});

// Indexes for efficient querying
auditSchema.index({ company: 1, timestamp: -1 });
auditSchema.index({ action: 1, timestamp: -1 });
auditSchema.index({ performedBy: 1, timestamp: -1 });
auditSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('AuditLog', auditSchema);
