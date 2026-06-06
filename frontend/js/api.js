/**
 * StockGuardPro API Client
 * Handles all HTTP requests to the backend
 */

class APIClient {
    constructor() {
        this.baseURL = CONFIG.API_BASE_URL;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;

        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json'
            }
        };

        // Add auth token if available
        if (auth.token) {
            defaultOptions.headers['Authorization'] = `Bearer ${auth.token}`;
        }

        const mergedOptions = {
            ...defaultOptions,
            ...options,
            headers: {
                ...defaultOptions.headers,
                ...options.headers
            }
        };

        try {
            const response = await fetch(url, mergedOptions);
            const data = await response.json();

            if (!response.ok) {
                // Handle auth errors
                if (response.status === 401) {
                    auth.logout();
                    throw new Error('Session expired. Please login again.');
                }
                throw new Error(data.message || data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                throw new Error('Network error. Please check your connection.');
            }
            throw error;
        }
    }

    // Auth endpoints
    async companyLogin(name, password) {
        return this.request('/auth/company/login', {
            method: 'POST',
            body: JSON.stringify({ name, password })
        });
    }

    async userLogin(email, password, companyId) {
        return this.request('/auth/user/login', {
            method: 'POST',
            body: JSON.stringify({ email, password, companyId })
        });
    }

    async registerCompany(data) {
        return this.request('/auth/register-company', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // Company endpoints
    async getCompanyProfile() {
        return this.request('/company/profile');
    }

    async updateCompanySettings(settings) {
        return this.request('/company/settings', {
            method: 'PUT',
            body: JSON.stringify({ settings })
        });
    }

    // User endpoints
    async getUsers() {
        return this.request('/users');
    }

    async getEmployees() {
        return this.request('/users/employees');
    }

    async createUser(userData) {
        return this.request('/users', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    }

    async updateUser(userId, userData) {
        return this.request(`/users/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(userData)
        });
    }

    async deleteUser(userId) {
        return this.request(`/users/${userId}`, {
            method: 'DELETE'
        });
    }

    // Inventory endpoints
    async getInventory(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/inventory?${queryString}`);
    }

    async getLowStock() {
        return this.request('/inventory/low-stock');
    }

    async getInventoryItem(id) {
        return this.request(`/inventory/${id}`);
    }

    async createInventoryItem(data) {
        return this.request('/inventory', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async updateInventoryItem(id, data) {
        return this.request(`/inventory/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async adjustStock(id, adjustment, reason) {
        return this.request(`/inventory/${id}/adjust`, {
            method: 'POST',
            body: JSON.stringify({ adjustment, reason })
        });
    }

    async deleteInventoryItem(id) {
        return this.request(`/inventory/${id}`, {
            method: 'DELETE'
        });
    }

    // Withdrawal endpoints
    async getWithdrawals(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/withdrawals?${queryString}`);
    }

    async getWithdrawal(id) {
        return this.request(`/withdrawals/${id}`);
    }

    async createWithdrawal(data) {
        return this.request('/withdrawals', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async approveWithdrawal(id, data) {
        return this.request(`/withdrawals/${id}/approve`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async confirmStockhouse(id, data) {
        return this.request(`/withdrawals/${id}/confirm-stockhouse`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async completeWithdrawal(id) {
        return this.request(`/withdrawals/${id}/complete`, {
            method: 'PUT'
        });
    }

    async rejectWithdrawal(id, reason) {
        return this.request(`/withdrawals/${id}/reject`, {
            method: 'PUT',
            body: JSON.stringify({ reason })
        });
    }

    // Receipt endpoints
    async getReceipts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/receipts?${queryString}`);
    }

    async getReceipt(id) {
        return this.request(`/receipts/${id}`);
    }

    async createReceipt(data) {
        return this.request('/receipts', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async cancelReceipt(id, reason) {
        return this.request(`/receipts/${id}/cancel`, {
            method: 'PUT',
            body: JSON.stringify({ reason })
        });
    }

    // Attendance endpoints
    async getTodayAttendance() {
        return this.request('/attendance/today');
    }

    async getEmployeeAttendance(employeeId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/attendance/employee/${employeeId}?${queryString}`);
    }

    async clockIn(data) {
        return this.request('/attendance/clock-in', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async clockOut(data) {
        return this.request('/attendance/clock-out', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async submitAbsenceReason(data) {
        return this.request('/attendance/absence-reason', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async reviewAbsence(id, data) {
        return this.request(`/attendance/${id}/review-absence`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async getAttendanceReport(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/attendance/report?${queryString}`);
    }

    // Salary endpoints
    async getSalaries(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/salary?${queryString}`);
    }

    async getMySalary(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/salary/my-salary?${queryString}`);
    }

    async getSalary(id) {
        return this.request(`/salary/${id}`);
    }

    async generateSalaries(data) {
        return this.request('/salary/generate', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async requestAdvance(data) {
        return this.request('/salary/advance', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async approveAdvance(id, data) {
        return this.request(`/salary/${id}/approve-advance`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async paySalary(id, data) {
        return this.request(`/salary/${id}/pay`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async submitSalaryDispute(id, data) {
        return this.request(`/salary/${id}/dispute`, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // Communication endpoints
    async getInbox(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/communication/inbox?${queryString}`);
    }

    async getSentMessages(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/communication/sent?${queryString}`);
    }

    async getMessage(id) {
        return this.request(`/communication/${id}`);
    }

    async sendMessage(data) {
        return this.request('/communication', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async respondToMessage(id, data) {
        return this.request(`/communication/${id}/respond`, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async resolveMessage(id, data) {
        return this.request(`/communication/${id}/resolve`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    // Audit endpoints
    async getAuditLogs(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/audit?${queryString}`);
    }

    async getAuditSummary(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/audit/summary?${queryString}`);
    }

    // Dashboard endpoints
    async getDashboardOverview() {
        return this.request('/dashboard/overview');
    }

    async getInventoryChart(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/dashboard/inventory-chart?${queryString}`);
    }

    async getAttendanceChart(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/dashboard/attendance-chart?${queryString}`);
    }

    async getWithdrawalChart(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.request(`/dashboard/withdrawal-chart?${queryString}`);
    }

    async getEmployeeDashboard() {
        return this.request('/dashboard/employee-dashboard');
    }
}

// Global instance
const api = new APIClient();
