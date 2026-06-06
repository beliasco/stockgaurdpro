/**
 * Inventory/Stock Model
 * Tracks all items across warehouses/stockhouses
 */

const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
  itemCode: {
    type: String,
    required: [true, 'Item code is required'],
    trim: true
  },
  name: {
    type: String,
    required: [true, 'Item name is required'],
    trim: true,
    maxlength: [200, 'Name cannot exceed 200 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['electronics', 'clothing', 'food', 'furniture', 'tools', 'raw_materials', 'finished_goods', 'other']
  },
  unit: {
    type: String,
    required: [true, 'Unit of measurement is required'],
    enum: ['pieces', 'kg', 'liters', 'meters', 'boxes', 'cartons', 'bags', 'dozens']
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [0, 'Quantity cannot be negative'],
    default: 0
  },
  minStockLevel: {
    type: Number,
    default: 10,
    min: 0
  },
  maxStockLevel: {
    type: Number,
    default: 1000
  },
  reorderPoint: {
    type: Number,
    default: 20
  },
  unitCost: {
    type: Number,
    required: [true, 'Unit cost is required'],
    min: [0, 'Cost cannot be negative']
  },
  sellingPrice: {
    type: Number,
    min: [0, 'Price cannot be negative']
  },
  location: {
    warehouse: { type: String, required: true },
    shelf: String,
    bin: String
  },
  supplier: {
    name: String,
    contact: String,
    email: String
  },
  images: [String],
  barcode: String,
  sku: {
    type: String,
    unique: true,
    sparse: true
  },
  // Stock movement history
  movements: [{
    type: {
      type: String,
      enum: ['in', 'out', 'adjustment', 'transfer', 'return'],
      required: true
    },
    quantity: { type: Number, required: true },
    previousQuantity: Number,
    newQuantity: Number,
    reference: String, // withdrawal ID, receipt ID, etc.
    reason: String,
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    timestamp: { type: Date, default: Date.now }
  }],
  // Company reference
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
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

// Compound index for unique items per company
inventorySchema.index({ itemCode: 1, company: 1 }, { unique: true });
inventorySchema.index({ sku: 1, company: 1 }, { unique: true, sparse: true });

// Pre-save to update timestamp
inventorySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Inventory', inventorySchema);
