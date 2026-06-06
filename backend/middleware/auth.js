/**
 * Authentication & Authorization Middleware
 * JWT verification + Role-Based Access Control (RBAC)
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

// Verify JWT Token
const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({ message: 'User not found' });
    }

    if (!req.user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    next();
  } catch (error) {
    logger.error('Auth middleware error:', error);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Role ${req.user.role} is not authorized to access this resource` 
      });
    }
    next();
  };
};

// Function-based authorization (for employee sub-roles)
const authorizeFunction = (...functions) => {
  return (req, res, next) => {
    if (req.user.role !== 'employee') {
      return next(); // Employers bypass function checks
    }

    if (!functions.includes(req.user.employeeFunction)) {
      return res.status(403).json({
        message: `Function ${req.user.employeeFunction} is not authorized for this action`
      });
    }
    next();
  };
};

// Company context verification
const verifyCompany = async (req, res, next) => {
  try {
    const companyId = req.params.companyId || req.body.companyId || req.query.companyId;

    if (!companyId) {
      return res.status(400).json({ message: 'Company ID required' });
    }

    if (req.user.company.toString() !== companyId) {
      return res.status(403).json({ message: 'Not authorized for this company' });
    }

    next();
  } catch (error) {
    return res.status(500).json({ message: 'Company verification failed' });
  }
};

module.exports = { protect, authorize, authorizeFunction, verifyCompany };
