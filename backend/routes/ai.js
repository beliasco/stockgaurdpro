/**
 * AI Assistant Routes - FREE VERSION
 * Uses built-in Local AI — no OpenAI API key needed!
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const localAI = require('../utils/localAI');
const Inventory = require('../models/Inventory');
const logger = require('../utils/logger');

// @route   POST /api/ai/insights
// @desc    Get AI-generated business insights (Employer only) - FREE
// @access  Private (Employer)
router.post('/insights', protect, authorize('employer'), async (req, res) => {
  try {
    const { companyData } = req.body;

    const insights = localAI.generateInsights(companyData);

    res.json({
      success: true,
      insights,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Insights Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

// @route   POST /api/ai/stock-query
// @desc    Natural language stock query (Employee) - FREE
// @access  Private (Employee)
router.post('/stock-query', protect, async (req, res) => {
  try {
    const { query } = req.body;

    const inventoryItems = await Inventory.find({
      company: req.user.company,
      isActive: true
    }).select('name itemCode quantity unit location minStockLevel reorderPoint');

    const result = localAI.processStockQuery(query, inventoryItems);

    res.json({
      success: true,
      result,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Stock Query Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

// @route   POST /api/ai/assist-input
// @desc    AI-assisted stock input validation - FREE
// @access  Private (Stock, Manager)
router.post('/assist-input', protect, async (req, res) => {
  try {
    const { inputData } = req.body;

    const existingItems = await Inventory.find({
      company: req.user.company,
      isActive: true
    }).select('name itemCode category');

    const assistance = localAI.assistStockInput(inputData, existingItems);

    res.json({
      success: true,
      assistance,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Assist Input Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

// @route   POST /api/ai/voice-command
// @desc    Process voice/natural language commands - FREE
// @access  Private
router.post('/voice-command', protect, async (req, res) => {
  try {
    const { transcript } = req.body;

    const command = localAI.processVoiceCommand(transcript);

    res.json({
      success: true,
      command,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Voice Command Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

// @route   POST /api/ai/predict
// @desc    Predict inventory needs - FREE
// @access  Private (Employer, Manager)
router.post('/predict', protect, async (req, res) => {
  try {
    const { historicalData } = req.body;

    const predictions = localAI.predictInventoryNeeds(historicalData);

    res.json({
      success: true,
      predictions,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Prediction Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

// @route   POST /api/ai/report
// @desc    Generate AI report - FREE
// @access  Private (Employer)
router.post('/report', protect, authorize('employer'), async (req, res) => {
  try {
    const { reportType, data, period } = req.body;

    const report = localAI.generateReport(reportType, data, period);

    res.json({
      success: true,
      report,
      aiVersion: 'StockGuardPro Local AI v1.0',
      free: true
    });
  } catch (error) {
    logger.error('AI Report Error:', error);
    res.status(500).json({ message: 'AI service error' });
  }
});

module.exports = router;
