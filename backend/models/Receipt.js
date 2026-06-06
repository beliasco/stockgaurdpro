/**
 * Receipt Model
 * Store receipts that trigger withdrawal requests
 */

const mongoose = require('mongoose');

const receiptSchema = new mongoose.Schema({
  receiptId: {
    type: String,
    unique: true,
    required: true
  },

  // Store/Location info
  storeLocation: {
    type: String,
    required: [true, 'Store location is required']
  },

  // Items sold (trigger withdrawal)
  items: [{
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true
    },
    itemName: { type: String, required: true },
    itemCode: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    unitCost: { type: Number },
    totalPrice: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 }
  }],

  // Financial summary
  subtotal: { type: Number, required: true },
  totalDiscount: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },

  // Payment
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'bank_transfer', 'mobile_money', 'credit', 'mixed'],
    required: true
  },
  paymentDetails: {
    transactionId: String,
    bankName: String,
    cardLast4: String,
    mobileMoneyProvider: String,
    mobileMoneyNumber: String
  },

  // Customer info
  customer: {
    name: { type: String, default: 'Walk-in Customer' },
    phone: String,
    email: String,
    address: String,
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },

  // Sales person
  soldBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  soldByName: { type: String, required: true },

  // Linked withdrawal request
  withdrawalRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Withdrawal'
  },
  withdrawalStatus: {
    type: String,
    enum: ['not_required', 'pending', 'approved', 'completed', 'failed'],
    default: 'not_required'
  },

  // Receipt status
  status: {
    type: String,
    enum: ['draft', 'finalized', 'cancelled', 'refunded'],
    default: 'finalized'
  },

  // Refund info
  refund: {
    refundedAt: Date,
    refundedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    refundAmount: Number,
    itemsRefunded: [{
      item: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Inventory'
      },
      quantity: Number,
      refundAmount: Number
    }]
  },

  // Print/Digital copy
  printed: { type: Boolean, default: false },
  printedAt: Date,
  digitalCopy: String, // URL to PDF

  // Company
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Generate receipt ID
receiptSchema.pre('save', async function(next) {
  if (!this.receiptId) {
    const date = new Date();
    const prefix = 'RCP';
    const timestamp = date.getFullYear().toString().substr(-2) +
                      String(date.getMonth() + 1).padStart(2, '0') +
                      String(date.getDate()).padStart(2, '0');
    const random = Math.floor(10000 + Math.random() * 90000);
    this.receiptId = `${prefix}-${timestamp}-${random}`;
  }
  next();
});

module.exports = mongoose.model('Receipt', receiptSchema);
