/**
 * StockGuardPro Authentication Module
 * Handles login, logout, token management, and session
 */

class AuthManager {
    constructor() {
        this.token = null;
        this.user = null;
        this.company = null;
        this.isAuthenticated = false;
    }

    init() {
        // Check for existing session
        this.token = localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN);
        const userData = localStorage.getItem(CONFIG.STORAGE_KEYS.USER);
        const companyData = localStorage.getItem(CONFIG.STORAGE_KEYS.COMPANY);

        if (this.token && userData && companyData) {
            try {
                this.user = JSON.parse(userData);
                this.company = JSON.parse(companyData);
                this.isAuthenticated = true;
                return true;
            } catch (e) {
                this.clearSession();
                return false;
            }
        }
        return false;
    }

    async companyLogin(name, password) {
        try {
            const response = await fetch(`${CONFIG.API_BASE_URL}/auth/company/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, password })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Company login failed');
            }

            // Store company token temporarily
            this.company = data.company;
            localStorage.setItem(CONFIG.STORAGE_KEYS.COMPANY, JSON.stringify(data.company));

            return { success: true, company: data.company };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    async userLogin(email, password, role) {
        try {
            if (!this.company) {
                throw new Error('Company not selected');
            }

            const response = await fetch(`${CONFIG.API_BASE_URL}/auth/user/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    password,
                    companyId: this.company.id,
                    role
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Login failed');
            }

            this.token = data.token;
            this.user = data.user;
            this.isAuthenticated = true;

            // Store session
            localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, data.token);
            localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(data.user));

            return { success: true, user: data.user };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    async registerCompany(companyData) {
        try {
            const response = await fetch(`${CONFIG.API_BASE_URL}/auth/register-company`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(companyData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Registration failed');
            }

            this.token = data.token;
            this.user = data.employer;
            this.company = data.company;
            this.isAuthenticated = true;

            localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, data.token);
            localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(data.employer));
            localStorage.setItem(CONFIG.STORAGE_KEYS.COMPANY, JSON.stringify(data.company));

            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    logout() {
        this.clearSession();
        window.location.reload();
    }

    clearSession() {
        this.token = null;
        this.user = null;
        this.company = null;
        this.isAuthenticated = false;
        localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.COMPANY);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.SETTINGS);
    }

    getAuthHeaders() {
        return {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
        };
    }

    hasRole(role) {
        return this.user && this.user.role === role;
    }

    hasFunction(func) {
        return this.user && this.user.employeeFunction === func;
    }

    canAccess(page) {
        if (!this.user) return false;

        const { role, employeeFunction } = this.user;

        // Employer has access to everything
        if (role === 'employer') return true;

        // Employee access based on function
        const accessMap = {
            'dashboard': true,
            'inventory': ['stock', 'manager', 'accounting', 'seller', 'buyer'].includes(employeeFunction),
            'withdrawals': ['stock', 'manager', 'sales_receipt', 'seller'].includes(employeeFunction),
            'receipts': ['sales_receipt', 'seller', 'manager'].includes(employeeFunction),
            'attendance': true, // All employees can see their own
            'salary': true, // All employees can see their own
            'employees': ['manager'].includes(employeeFunction),
            'messages': true,
            'audit': false, // Only employer
            'settings': false // Only employer
        };

        return accessMap[page] || false;
    }
}

// Global instance
const auth = new AuthManager();
