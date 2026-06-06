/**
 * StockGuardPro Configuration
 */

const CONFIG = {
    API_BASE_URL: 'http://localhost:5000/api',
    SOCKET_URL: 'http://localhost:5000',
    APP_VERSION: '1.0.0',

    // Fingerprint settings
    FINGERPRINT: {
        ENABLED: true,
        DEVICE_TIMEOUT: 30000, // 30 seconds
        MAX_ATTEMPTS: 3
    },

    // Pagination
    DEFAULT_PAGE_SIZE: 20,
    MAX_PAGE_SIZE: 100,

    // Date formats
    DATE_FORMAT: 'YYYY-MM-DD',
    DATETIME_FORMAT: 'YYYY-MM-DD HH:mm:ss',

    // Currency
    CURRENCY: 'NGN',
    CURRENCY_SYMBOL: '₦',

    // Roles and permissions
    ROLES: {
        EMPLOYER: 'employer',
        EMPLOYEE: 'employee'
    },

    EMPLOYEE_FUNCTIONS: {
        ACCOUNTING: 'accounting',
        STOCK: 'stock',
        SALES_RECEIPT: 'sales_receipt',
        SELLER: 'seller',
        BUYER: 'buyer',
        MANAGER: 'manager',
        NONE: 'none'
    },

    // Withdrawal statuses
    WITHDRAWAL_STATUS: {
        PENDING: 'pending',
        APPROVED_MANAGER: 'approved_by_manager',
        APPROVED_EMPLOYER: 'approved_by_employer',
        REJECTED: 'rejected',
        IN_TRANSIT: 'in_transit',
        COMPLETED: 'completed',
        CANCELLED: 'cancelled'
    },

    // Attendance statuses
    ATTENDANCE_STATUS: {
        PRESENT: 'present',
        ABSENT: 'absent',
        LATE: 'late',
        ON_LEAVE: 'on_leave',
        HALF_DAY: 'half_day'
    },

    // Local storage keys
    STORAGE_KEYS: {
        TOKEN: 'sgp_token',
        USER: 'sgp_user',
        COMPANY: 'sgp_company',
        SETTINGS: 'sgp_settings'
    }
};

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}
