/**
 * StockGuardPro Employees Page
 * Employee management and registration
 */

class EmployeesPage {
    constructor() {
        this.employees = [];
        this.currentPage = 1;
        this.totalPages = 1;
    }

    async render(container) {
        container.innerHTML = `
            <div class="employees-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-users"></i> Employee Management</h3>
                        <button class="btn btn-primary" onclick="pageEmployees.showAddModal()">
                            <i class="fas fa-user-plus"></i> Add Employee
                        </button>
                    </div>
                    <div class="card-body">
                        <div id="employees-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading employees...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadEmployees();
    }

    async loadEmployees() {
        try {
            const response = await api.getEmployees();
            this.employees = response.employees;
            this.renderTable();
        } catch (error) {
            document.getElementById('employees-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load employees: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('employees-table-container');

        if (this.employees.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-users fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No employees found</p>
                    <button class="btn btn-primary mt-3" onclick="pageEmployees.showAddModal()">
                        <i class="fas fa-user-plus"></i> Add First Employee
                    </button>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'employeeId', label: 'Employee ID' },
            { key: 'firstName', label: 'First Name' },
            { key: 'lastName', label: 'Last Name' },
            { key: 'email', label: 'Email' },
            { key: 'employeeFunction', label: 'Function', format: (v) => v ? v.charAt(0).toUpperCase() + v.slice(1).replace('_', ' ') : 'None' },
            { key: 'baseSalary', label: 'Base Salary', format: (v) => ui.formatCurrency(v) },
            { key: 'isActive', label: 'Status', format: (v) => v ? '<span class="status-badge completed">Active</span>' : '<span class="status-badge rejected">Inactive</span>' }
        ];

        const actions = [
            { icon: 'fa-edit', title: 'Edit', class: 'text-primary', handler: 'pageEmployees.showEditModal' },
            { icon: 'fa-fingerprint', title: 'Register Fingerprint', class: 'text-info', handler: 'pageEmployees.showFingerprintModal' },
            { icon: 'fa-trash', title: 'Deactivate', class: 'text-danger', handler: 'pageEmployees.confirmDeactivate' }
        ];

        container.innerHTML = ui.generateTable(headers, this.employees, { actions });
    }

    showAddModal() {
        const content = `
            <form id="add-employee-form">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>First Name *</label>
                        <input type="text" id="add-emp-firstname" required>
                    </div>
                    <div class="form-group">
                        <label>Last Name *</label>
                        <input type="text" id="add-emp-lastname" required>
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Email *</label>
                        <input type="email" id="add-emp-email" required>
                    </div>
                    <div class="form-group">
                        <label>Phone</label>
                        <input type="tel" id="add-emp-phone">
                    </div>
                </div>
                <div class="form-group">
                    <label>Password *</label>
                    <input type="password" id="add-emp-password" required minlength="6">
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Role *</label>
                        <select id="add-emp-role" required>
                            <option value="employee">Employee</option>
                            <option value="employer">Employer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Function</label>
                        <select id="add-emp-function">
                            <option value="none">None</option>
                            <option value="accounting">Accounting</option>
                            <option value="stock">Stock</option>
                            <option value="sales_receipt">Sales/Receipt</option>
                            <option value="seller">Seller</option>
                            <option value="buyer">Buyer</option>
                            <option value="manager">Manager</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Base Salary</label>
                    <input type="number" id="add-emp-salary" min="0" step="0.01" placeholder="0.00">
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageEmployees.addEmployee()">
                <i class="fas fa-user-plus"></i> Add Employee
            </button>
        `;

        ui.showModal('Add New Employee', content, footer);
    }

    async addEmployee() {
        if (!ui.validateForm('add-employee-form')) return;

        const data = {
            firstName: document.getElementById('add-emp-firstname').value,
            lastName: document.getElementById('add-emp-lastname').value,
            email: document.getElementById('add-emp-email').value,
            phone: document.getElementById('add-emp-phone').value,
            password: document.getElementById('add-emp-password').value,
            role: document.getElementById('add-emp-role').value,
            employeeFunction: document.getElementById('add-emp-function').value,
            baseSalary: parseFloat(document.getElementById('add-emp-salary').value) || 0
        };

        try {
            await api.createUser(data);
            ui.closeModal();
            ui.showToast('success', 'Success', 'Employee added successfully');
            this.loadEmployees();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showEditModal(index) {
        const employee = this.employees[index];
        if (!employee) return;

        const content = `
            <form id="edit-employee-form">
                <input type="hidden" id="edit-emp-id" value="${employee._id}">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>First Name</label>
                        <input type="text" id="edit-emp-firstname" value="${employee.firstName}">
                    </div>
                    <div class="form-group">
                        <label>Last Name</label>
                        <input type="text" id="edit-emp-lastname" value="${employee.lastName}">
                    </div>
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="edit-emp-email" value="${employee.email}" readonly>
                </div>
                <div class="form-group">
                    <label>Phone</label>
                    <input type="tel" id="edit-emp-phone" value="${employee.phone || ''}">
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Function</label>
                        <select id="edit-emp-function">
                            <option value="none" ${employee.employeeFunction === 'none' ? 'selected' : ''}>None</option>
                            <option value="accounting" ${employee.employeeFunction === 'accounting' ? 'selected' : ''}>Accounting</option>
                            <option value="stock" ${employee.employeeFunction === 'stock' ? 'selected' : ''}>Stock</option>
                            <option value="sales_receipt" ${employee.employeeFunction === 'sales_receipt' ? 'selected' : ''}>Sales/Receipt</option>
                            <option value="seller" ${employee.employeeFunction === 'seller' ? 'selected' : ''}>Seller</option>
                            <option value="buyer" ${employee.employeeFunction === 'buyer' ? 'selected' : ''}>Buyer</option>
                            <option value="manager" ${employee.employeeFunction === 'manager' ? 'selected' : ''}>Manager</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Base Salary</label>
                        <input type="number" id="edit-emp-salary" value="${employee.baseSalary}" min="0" step="0.01">
                    </div>
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="edit-emp-status">
                        <option value="true" ${employee.isActive ? 'selected' : ''}>Active</option>
                        <option value="false" ${!employee.isActive ? 'selected' : ''}>Inactive</option>
                    </select>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageEmployees.updateEmployee()">
                <i class="fas fa-save"></i> Save Changes
            </button>
        `;

        ui.showModal('Edit Employee', content, footer);
    }

    async updateEmployee() {
        const id = document.getElementById('edit-emp-id').value;
        const data = {
            firstName: document.getElementById('edit-emp-firstname').value,
            lastName: document.getElementById('edit-emp-lastname').value,
            phone: document.getElementById('edit-emp-phone').value,
            employeeFunction: document.getElementById('edit-emp-function').value,
            baseSalary: parseFloat(document.getElementById('edit-emp-salary').value) || 0,
            isActive: document.getElementById('edit-emp-status').value === 'true'
        };

        try {
            await api.updateUser(id, data);
            ui.closeModal();
            ui.showToast('success', 'Success', 'Employee updated successfully');
            this.loadEmployees();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showFingerprintModal(index) {
        const employee = this.employees[index];
        if (!employee) return;

        const content = `
            <div class="text-center p-4">
                <div class="fingerprint-registration mb-4">
                    <i class="fas fa-fingerprint fa-5x text-primary" style="animation: pulse 2s infinite;"></i>
                </div>
                <h4 class="mb-2">Register Fingerprint</h4>
                <p class="text-muted mb-4">Employee: <strong>${employee.firstName} ${employee.lastName}</strong></p>
                <p class="text-sm text-muted">Place the employee's finger on the scanner 3 times to complete registration.</p>
                <div id="fingerprint-status" class="mt-4 text-sm text-muted">Ready to scan...</div>
                <div class="mt-4">
                    <div class="flex justify-center gap-2">
                        <div class="p-2 rounded" style="width: 30px; height: 30px; border: 2px solid var(--primary-color); border-radius: 50%;"></div>
                        <div class="p-2 rounded" style="width: 30px; height: 30px; border: 2px solid var(--border-color); border-radius: 50%;"></div>
                        <div class="p-2 rounded" style="width: 30px; height: 30px; border: 2px solid var(--border-color); border-radius: 50%;"></div>
                    </div>
                    <p class="text-xs text-muted mt-2">Scan 1 of 3</p>
                </div>
            </div>
            <style>
                @keyframes pulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.7; transform: scale(1.1); }
                }
            </style>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageEmployees.registerFingerprint('${employee._id}')">
                <i class="fas fa-fingerprint"></i> Start Registration
            </button>
        `;

        ui.showModal('Fingerprint Registration', content, footer);
    }

    async registerFingerprint(employeeId) {
        const statusEl = document.getElementById('fingerprint-status');
        statusEl.textContent = 'Scanning fingerprint...';
        statusEl.className = 'mt-4 text-sm text-warning';

        try {
            // Simulate fingerprint registration
            await new Promise(resolve => setTimeout(resolve, 2000));

            // In production, this would integrate with actual fingerprint hardware
            const mockTemplate = 'fp_template_' + Math.random().toString(36).substring(7);

            await fetch(`${CONFIG.API_BASE_URL}/auth/fingerprint/register`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({
                    employeeId,
                    fingerprintTemplate: mockTemplate,
                    deviceId: 'FP_DEVICE_001'
                })
            });

            ui.closeModal();
            ui.showToast('success', 'Registered', 'Fingerprint registered successfully');
        } catch (error) {
            statusEl.textContent = 'Registration failed: ' + error.message;
            statusEl.className = 'mt-4 text-sm text-danger';
        }
    }

    confirmDeactivate(index) {
        const employee = this.employees[index];
        if (!employee) return;

        ui.confirm(
            'Deactivate Employee',
            `Are you sure you want to deactivate ${employee.firstName} ${employee.lastName}? They will no longer be able to access the system.`,
            async () => {
                try {
                    await api.deleteUser(employee._id);
                    ui.showToast('success', 'Deactivated', 'Employee has been deactivated');
                    this.loadEmployees();
                } catch (error) {
                    ui.showToast('error', 'Error', error.message);
                }
            }
        );
    }
}

const pageEmployees = new EmployeesPage();
