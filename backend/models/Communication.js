/**
 * Communication Model
 * Private employee-employer communication (complaints, requests)
 */

const mongoose = require('mongoose');

const communicationSchema = new mongoose.Schema({
  // Thread reference
  threadId: {
    type: String,
    required: true
  },

  // Sender
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderName: {
    type: String,
    required: true
  },
  senderRole: {
    type: String,
    enum: ['employer', 'employee'],
    required: true
  },

  // Recipient
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipientName: {
    type: String,
    required: true
  },

  // Message content
  type: {
    type: String,
    enum: ['complaint', 'request', 'general', 'urgent', 'feedback', 'salary_dispute', 'leave_request'],
    required: true
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    maxlength: [200, 'Subject cannot exceed 200 characters']
  },
  message: {
    type: String,
    required: [true, 'Message is required'],
    maxlength: [5000, 'Message cannot exceed 5000 characters']
  },

  // Attachments
  attachments: [{
    filename: String,
    url: String,
    size: Number,
    mimeType: String,
    uploadedAt: { type: Date, default: Date.now }
  }],

  // Status
  status: {
    type: String,
    enum: ['unread', 'read', 'in_progress', 'resolved', 'closed', 'escalated'],
    default: 'unread'
  },

  // Priority
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },

  // Response tracking
  responses: [{
    responder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    responderName: { type: String, required: true },
    responderRole: { type: String, required: true },
    message: { type: String, required: true },
    attachments: [{
      filename: String,
      url: String
    }],
    timestamp: { type: Date, default: Date.now },
    isInternal: { type: Boolean, default: false } // For employer internal notes
  }],

  // Resolution
  resolution: {
    resolvedAt: Date,
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    resolution: String,
    actionTaken: String,
    satisfaction: {
      type: String,
      enum: ['satisfied', 'unsatisfied', 'pending']
    }
  },

  // Confidentiality
  isPrivate: {
    type: Boolean,
    default: true
  },
  allowedViewers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  // Company reference
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },

  // Timestamps
  readAt: Date,
  readBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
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

// Index for thread queries
communicationSchema.index({ threadId: 1, createdAt: 1 });
communicationSchema.index({ recipient: 1, status: 1 });
communicationSchema.index({ sender: 1, createdAt: -1 });

module.exports = mongoose.model('Communication', communicationSchema);
