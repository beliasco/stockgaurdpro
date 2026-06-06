/**
 * Withdrawal Request Model
 * Secure stock withdrawal with authorization chain
 */

const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema({
  withdrawalId: {
    type: String,
    unique: true,
    required: true
  },
  // Requester info (store staff)
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  requesterName: {
    type: String,
    required: true
  },
  requesterRole: {
    type: String,
    required: true
  },
  // Store info
  storeLocation: {
    type: String,
    required: [true, 'Store location is required']
  },
  // Items being withdrawn
  items: [{
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true
    },
    itemName: { type: String, required: true },
    itemCode: { type: String, required: true },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1']
    },
    unit: { type: String, required: true },
    unitCost: { type: Number },
    totalCost: { type: Number }
  }],
  totalItems: {
    type: Number,
    default: 0
  },
  totalCost: {
    type: Number,
    default: 0
  },
  // Authorization chain
  status: {
    type: String,
    enum: ['pending', 'approved_by_manager', 'approved_by_employer', 'rejected', 'in_transit', 'completed', 'cancelled'],
    default: 'pending'
  },
  // Approval workflow
  approvals: [{
    level: {
      type: String,
      enum: ['manager', 'employer', 'stock_controller']
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approverName: String,
    approvedAt: Date,
    comments: String,
    signature: String // digital signature hash
  }],
  // Stockhouse confirmation
  stockhouse: {
    name: { type: String, required: true },
    location: { type: String, required: true },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    confirmedAt: Date,
    confirmationMethod: {
      type: String,
      enum: ['fingerprint', 'password', 'otp', 'digital_signature']
    }
  },
  // Collection authorization
  authorizedCollector: {
    name: { type: String, required: true },
    employeeId: { type: String, required: true },
    phone: String,
    idVerified: { type: Boolean, default: false },
    verificationMethod: String,
    collectedAt: Date
  },
  // Receipt reference
  receiptReference: {
    receiptId: String,
    generatedAt: Date,
    customerName: String,
    customerPhone: String
  },
  // Priority
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },
  // Notes
  notes: {
    requesterNotes: String,
    approverNotes: String,
    stockhouseNotes: String
  },
  // Real-time tracking
  tracking: {
    requestedAt: { type: Date, default: Date.now },
    approvedAt: Date,
    dispatchedAt: Date,
    receivedAt: Date,
    completedAt: Date
  },
  // Security & Audit
  ipAddress: String,
  userAgent: String,
  securityHash: String, // SHA256 hash of the request for tamper-proofing
  // Company reference
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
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

// Generate withdrawal ID
withdrawalSchema.pre('save', async function(next) {
  if (!this.withdrawalId) {
    const date = new Date();
    const prefix = 'WD';
    const timestamp = date.getFullYear().toString().substr(-2) +
                      String(date.getMonth() + 1).padStart(2, '0') +
                      String(date.getDate()).padStart(2, '0');
    const random = Math.floor(1000 + Math.random() * 9000);
    this.withdrawalId = `${prefix}-${timestamp}-${random}`;
  }

  // Calculate totals
  if (this.items && this.items.length > 0) {
    this.totalItems = this.items.reduce((sum, item) => sum + item.quantity, 0);
    this.totalCost = this.items.reduce((sum, item) => sum + (item.totalCost || 0), 0);
  }

  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Withdrawal', withdrawalSchema);
