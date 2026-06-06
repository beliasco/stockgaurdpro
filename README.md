# StockGuardPro - Secure Stock Control System

A comprehensive web application for stock control and workforce management that merges two critical business needs:

1. **Secure Stock Withdrawal System** - Only authorized personnel can create withdrawal requests, with real-time stockhouse confirmation
2. **Workforce Management** - Fingerprint-based attendance, salary management, and private communication

## Features

### Stock Control
- Multi-tenant company architecture with encrypted data
- Role-based access control (Employer, Employee with sub-functions)
- Inventory management with low-stock alerts
- Secure withdrawal requests with authorization chain
- Automated withdrawal generation from sales receipts
- Real-time stock updates via Socket.IO
- Complete audit trail for all transactions

### Workforce Management
- Fingerprint-based daily attendance tracking
- Automatic absence detection and salary deduction
- Monthly salary generation with attendance-based calculations
- Salary advance requests and approval workflow
- Private employee-employer communication (complaints/requests)
- Employee profile and function management

### Security
- JWT-based authentication
- Company-level access isolation
- Fingerprint verification for attendance
- SHA-256 security hashes for withdrawal tamper-proofing
- Comprehensive audit logging
- Rate limiting and Helmet security headers

## Tech Stack

### Backend
- Node.js + Express
- MongoDB + Mongoose
- Socket.IO for real-time updates
- JWT authentication
- Winston logging
- Express Validator

### Frontend
- Vanilla JavaScript (no framework dependency)
- CSS Grid/Flexbox responsive design
- Font Awesome icons
- Inter font family

## Project Structure

```
stockguardpro/
├── backend/
│   ├── server.js              # Main entry point
│   ├── models/                # Database models
│   │   ├── Company.js
│   │   ├── User.js
│   │   ├── Inventory.js
│   │   ├── Withdrawal.js
│   │   ├── Receipt.js
│   │   ├── Attendance.js
│   │   ├── Salary.js
│   │   ├── Communication.js
│   │   └── AuditLog.js
│   ├── routes/                # API routes
│   │   ├── auth.js
│   │   ├── company.js
│   │   ├── users.js
│   │   ├── inventory.js
│   │   ├── withdrawals.js
│   │   ├── receipts.js
│   │   ├── attendance.js
│   │   ├── salary.js
│   │   ├── communication.js
│   │   ├── audit.js
│   │   └── dashboard.js
│   ├── middleware/            # Auth & error handling
│   │   ├── auth.js
│   │   └── errorHandler.js
│   └── utils/
│       └── logger.js
├── frontend/
│   ├── index.html             # Main HTML
│   ├── css/
│   │   └── styles.css         # Main stylesheet
│   └── js/
│       ├── config.js          # Configuration
│       ├── auth.js            # Authentication
│       ├── api.js             # API client
│       ├── ui.js              # UI utilities
│       ├── app.js             # Main app router
│       └── pages/
│           ├── dashboard.js
│           ├── inventory.js
│           ├── withdrawals.js
│           ├── receipts.js
│           ├── attendance.js
│           ├── salary.js
│           ├── employees.js
│           ├── messages.js
│           └── audit.js
└── README.md
```

## Setup Instructions

### Prerequisites
- Node.js 16+
- MongoDB 5.0+
- npm or yarn

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create .env file:
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/stockguardpro
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRE=7d
COMPANY_ENCRYPTION_KEY=your_32_char_encryption_key
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

4. Start the server:
```bash
npm run dev
```

### Frontend Setup

1. Serve the frontend directory using any static server:
```bash
# Using Python 3
python -m http.server 3000

# Or using Node.js npx
npx serve frontend

# Or using VS Code Live Server extension
```

2. Open http://localhost:3000 in your browser

## API Endpoints

### Authentication
- `POST /api/auth/company/login` - Company login
- `POST /api/auth/user/login` - User login
- `POST /api/auth/register-company` - Register new company
- `POST /api/auth/fingerprint/verify` - Verify fingerprint
- `POST /api/auth/fingerprint/register` - Register fingerprint

### Company
- `GET /api/company/profile` - Get company profile
- `PUT /api/company/settings` - Update settings
- `PUT /api/company/profile` - Update profile

### Users
- `GET /api/users` - Get all users
- `GET /api/users/employees` - Get all employees
- `POST /api/users` - Create user
- `GET /api/users/:id` - Get user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Deactivate user

### Inventory
- `GET /api/inventory` - Get inventory
- `GET /api/inventory/low-stock` - Get low stock items
- `POST /api/inventory` - Create item
- `PUT /api/inventory/:id` - Update item
- `POST /api/inventory/:id/adjust` - Adjust stock
- `DELETE /api/inventory/:id` - Deactivate item

### Withdrawals
- `GET /api/withdrawals` - Get withdrawals
- `POST /api/withdrawals` - Create withdrawal
- `PUT /api/withdrawals/:id/approve` - Approve
- `PUT /api/withdrawals/:id/confirm-stockhouse` - Stockhouse confirm
- `PUT /api/withdrawals/:id/complete` - Complete
- `PUT /api/withdrawals/:id/reject` - Reject

### Receipts
- `GET /api/receipts` - Get receipts
- `POST /api/receipts` - Create receipt (auto-generates withdrawal)
- `PUT /api/receipts/:id/cancel` - Cancel receipt

### Attendance
- `GET /api/attendance/today` - Today's attendance
- `GET /api/attendance/employee/:id` - Employee attendance
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `POST /api/attendance/absence-reason` - Submit absence reason
- `PUT /api/attendance/:id/review-absence` - Review absence
- `GET /api/attendance/report` - Attendance report

### Salary
- `GET /api/salary` - Get salaries
- `GET /api/salary/my-salary` - Get my salary
- `POST /api/salary/generate` - Generate salaries
- `POST /api/salary/advance` - Request advance
- `PUT /api/salary/:id/pay` - Pay salary
- `POST /api/salary/:id/dispute` - Submit dispute

### Communication
- `GET /api/communication/inbox` - Inbox
- `GET /api/communication/sent` - Sent messages
- `GET /api/communication/:id` - Get message
- `POST /api/communication` - Send message
- `POST /api/communication/:id/respond` - Respond
- `PUT /api/communication/:id/resolve` - Resolve

### Audit
- `GET /api/audit` - Get audit logs
- `GET /api/audit/summary` - Get summary
- `GET /api/audit/user/:id` - User logs
- `GET /api/audit/entity/:type/:id` - Entity logs

### Dashboard
- `GET /api/dashboard/overview` - Overview metrics
- `GET /api/dashboard/inventory-chart` - Inventory data
- `GET /api/dashboard/attendance-chart` - Attendance data
- `GET /api/dashboard/withdrawal-chart` - Withdrawal data
- `GET /api/dashboard/employee-dashboard` - Employee dashboard

## Role-Based Access

### Employer
- Full access to all features
- Can manage company settings
- Can approve withdrawals
- Can manage employees
- Can view audit trail

### Employee Functions
- **Accounting**: View inventory, manage salaries
- **Stock**: Full inventory management, withdrawal confirmation
- **Sales/Receipt**: Create receipts, manage withdrawals
- **Seller**: View inventory, create receipts
- **Buyer**: View inventory (read-only)
- **Manager**: Approve withdrawals, view employees

## Security Features

1. **Multi-layer Authentication**
   - Company login + User login
   - JWT tokens with expiration
   - Fingerprint verification for attendance

2. **Authorization**
   - Role-based access control
   - Function-based permissions
   - Company isolation

3. **Data Protection**
   - Password hashing with bcrypt
   - Encrypted fingerprint templates
   - Security hashes for withdrawals

4. **Audit & Compliance**
   - Complete audit trail
   - IP logging
   - Change tracking
   - Tamper-proof withdrawal records

## License

MIT License

## Support

For support, please contact the development team or open an issue in the repository.
