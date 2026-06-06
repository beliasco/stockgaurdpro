/**
 * StockGuardPro Salary Page
 * Salary management, deductions, and payslips
 */

class SalaryPage {
    constructor() {
        this.salaries = [];
        this.currentPage = 1;
        this.totalPages = 1;
    }

    async render(container) {
        container.innerHTML = `
            <div class="salary-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-money-bill-wave"></i> Salary Management</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageSalary.showGenerateModal()">
                                <i class="fas fa-calculator"></i> Generate Salaries
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="flex gap-3 mb-4">
                            <select id="salary-month-filter" onchange="pageSalary.handleFilter()">
                                <option value="">All Months</option>
                                ${Array.from({length: 12}, (_, i) => `
                                    <option value="${i + 1}">${new Date(2024, i, 1).toLocaleString('default', { month: 'long' })}</option>
                                `).join('')}
                            </select>
                            <select id="salary-year-filter" onchange="pageSalary.handleFilter()">
                                <option value="">All Years</option>
                                <option value="2024">2024</option>
                                <option value="2025">2025</option>
                                <option value="2026">2026</option>
                            </select>
                            <select id="salary-status-filter" onchange="pageSalary.handleFilter()">
                                <option value="">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="paid">Paid</option>
                                <option value="disputed">Disputed</option>
                            </select>
                        </div>

                        <div id="salary-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading salaries...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadSalaries();
    }

    async renderEmployeeSalary(container) {
        container.innerHTML = `
            <div class="salary-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-money-bill-wave"></i> My Salary</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageSalary.showAdvanceModal()">
                                <i class="fas fa-hand-holding-usd"></i> Request Advance
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="my-salary-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading salary records...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadMySalary();
    }

    async loadSalaries() {
        try {
            const month = document.getElementById('salary-month-filter')?.value;
            const year = document.getElementById('salary-year-filter')?.value;
            const status = document.getElementById('salary-status-filter')?.value;

            const params = {
                page: this.currentPage,
                limit: 20,
                ...(month && { month }),
                ...(year && { year }),
                ...(status && { status })
            };

            const response = await api.getSalaries(params);
            this.salaries = response.salaries;
            this.totalPages = response.pages;
            this.renderTable();
        } catch (error) {
            document.getElementById('salary-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load salaries: ${error.message}</p>
                </div>
            `;
        }
    }

    async loadMySalary() {
        try {
            const response = await api.getMySalary();
            const salaries = response.salaries;

            const container = document.getElementById('my-salary-container');

            if (salaries.length === 0) {
                container.innerHTML = `
                    <div class="text-center p-5">
                        <i class="fas fa-file-invoice-dollar fa-3x text-muted mb-3"></i>
                        <p class="text-muted">No salary records found</p>
                    </div>
                `;
                return;
            }

            const headers = [
                { key: 'period', label: 'Period' },
                { key: 'baseSalary', label: 'Base Salary', format: (v) => ui.formatCurrency(v) },
                { key: 'earnings', label: 'Earnings', format: (v) => ui.formatCurrency(v?.totalEarnings || 0) },
                { key: 'totalDeductions', label: 'Deductions', format: (v) => ui.formatCurrency(v) },
                { key: 'netSalary', label: 'Net Salary', format: (v) => `<span class="font-bold text-primary">${ui.formatCurrency(v)}</span>` },
                { key: 'payment', label: 'Status', format: (v) => ui.statusBadge(v?.status || 'pending') }
            ];

            const actions = [
                { icon: 'fa-eye', title: 'View', class: 'text-primary', handler: 'pageSalary.showSalaryDetail' },
                { icon: 'fa-exclamation-circle', title: 'Dispute', class: 'text-warning',
                  condition: (row) => row.payment?.status !== 'paid',
                  handler: 'pageSalary.showDisputeModal' }
            ];

            container.innerHTML = ui.generateTable(headers, salaries, { actions });
        } catch (error) {
            document.getElementById('my-salary-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('salary-table-container');

        if (this.salaries.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-file-invoice-dollar fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No salary records found</p>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'employee', label: 'Employee', format: (v) => v ? `${v.firstName} ${v.lastName}` : 'Unknown' },
            { key: 'period', label: 'Period' },
            { key: 'baseSalary', label: 'Base Salary', format: (v) => ui.formatCurrency(v) },
            { key: 'earnings', label: 'Earnings', format: (v) => ui.formatCurrency(v?.totalEarnings || 0) },
            { key: 'totalDeductions', label: 'Deductions', format: (v) => ui.formatCurrency(v) },
            { key: 'netSalary', label: 'Net Salary', format: (v) => `<span class="font-bold text-primary">${ui.formatCurrency(v)}</span>` },
            { key: 'payment', label: 'Status', format: (v) => ui.statusBadge(v?.status || 'pending') }
        ];

        const actions = [
            { icon: 'fa-eye', title: 'View', class: 'text-primary', handler: 'pageSalary.showSalaryDetail' },
            { icon: 'fa-check', title: 'Pay', class: 'text-success',
              condition: (row) => row.payment?.status === 'pending',
              handler: 'pageSalary.showPayModal' },
            { icon: 'fa-file-pdf', title: 'Payslip', class: 'text-secondary', handler: 'pageSalary.generatePayslip' }
        ];

        container.innerHTML = ui.generateTable(headers, this.salaries, { actions });

        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageSalary.goToPage');
        }
    }

    handleFilter() {
        this.currentPage = 1;
        this.loadSalaries();
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadSalaries();
    }

    showGenerateModal() {
        const now = new Date();
        const content = `
            <form id="generate-salary-form">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Month *</label>
                        <select id="gen-salary-month" required>
                            ${Array.from({length: 12}, (_, i) => `
                                <option value="${i + 1}" ${i === now.getMonth() ? 'selected' : ''}>
                                    ${new Date(2024, i, 1).toLocaleString('default', { month: 'long' })}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Year *</label>
                        <input type="number" id="gen-salary-year" value="${now.getFullYear()}" required>
                    </div>
                </div>
                <div class="p-3 rounded mt-3" style="background: var(--warning-light);">
                    <p class="text-sm text-warning">
                        <i class="fas fa-exclamation-triangle"></i> 
                        This will generate salary records for all active employees based on their attendance.
                    </p>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageSalary.generateSalaries()">
                <i class="fas fa-calculator"></i> Generate
            </button>
        `;

        ui.showModal('Generate Monthly Salaries', content, footer);
    }

    async generateSalaries() {
        const month = document.getElementById('gen-salary-month').value;
        const year = document.getElementById('gen-salary-year').value;

        try {
            const response = await api.generateSalaries({ month, year });
            ui.closeModal();
            ui.showToast('success', 'Generated', `${response.generated} salary records generated successfully`);
            this.loadSalaries();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showPayModal(index) {
        const salary = this.salaries[index];
        if (!salary) return;

        const content = `
            <form id="pay-salary-form">
                <input type="hidden" id="pay-salary-id" value="${salary._id}">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Employee</label>
                        <input type="text" value="${salary.employee?.firstName || ''} ${salary.employee?.lastName || ''}" readonly>
                    </div>
                    <div class="form-group">
                        <label>Net Salary</label>
                        <input type="text" value="${ui.formatCurrency(salary.netSalary)}" readonly class="font-bold text-primary">
                    </div>
                </div>
                <div class="form-group">
                    <label>Payment Method *</label>
                    <select id="pay-method" required>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="cash">Cash</option>
                        <option value="mobile_money">Mobile Money</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Transaction Reference</label>
                    <input type="text" id="pay-reference" placeholder="Transaction ID or reference number">
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Bank Account</label>
                        <input type="text" id="pay-account" placeholder="Account number">
                    </div>
                    <div class="form-group">
                        <label>Bank Name</label>
                        <input type="text" id="pay-bank" placeholder="Bank name">
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-success" onclick="pageSalary.paySalary()">
                <i class="fas fa-check"></i> Mark as Paid
            </button>
        `;

        ui.showModal('Process Salary Payment', content, footer);
    }

    async paySalary() {
        const id = document.getElementById('pay-salary-id').value;
        const paymentMethod = document.getElementById('pay-method').value;
        const transactionReference = document.getElementById('pay-reference').value;
        const bankAccount = document.getElementById('pay-account').value;
        const bankName = document.getElementById('pay-bank').value;

        try {
            await api.paySalary(id, {
                paymentMethod,
                transactionReference,
                bankAccount,
                bankName
            });
            ui.closeModal();
            ui.showToast('success', 'Paid', 'Salary marked as paid successfully');
            this.loadSalaries();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showAdvanceModal() {
        const content = `
            <form id="advance-form">
                <div class="form-group">
                    <label>Advance Amount *</label>
                    <input type="number" id="advance-amount" required min="1" step="0.01"
                           placeholder="Max 50% of base salary">
                    <small class="text-muted">Maximum: ${ui.formatCurrency(auth.user.baseSalary * 0.5)}</small>
                </div>
                <div class="form-group">
                    <label>Reason</label>
                    <textarea id="advance-reason" rows="2" placeholder="Why do you need this advance?"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageSalary.requestAdvance()">
                <i class="fas fa-hand-holding-usd"></i> Submit Request
            </button>
        `;

        ui.showModal('Request Salary Advance', content, footer);
    }

    async requestAdvance() {
        const amount = parseFloat(document.getElementById('advance-amount').value);
        const reason = document.getElementById('advance-reason').value;

        if (!amount || amount <= 0) {
            ui.showToast('warning', 'Validation', 'Please enter a valid amount');
            return;
        }

        if (amount > auth.user.baseSalary * 0.5) {
            ui.showToast('warning', 'Validation', 'Advance cannot exceed 50% of base salary');
            return;
        }

        try {
            await api.requestAdvance({ amount, reason });
            ui.closeModal();
            ui.showToast('success', 'Submitted', 'Advance request submitted for approval');
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showSalaryDetail(index) {
        const salary = this.salaries[index] || (Array.isArray(this.salaries) ? this.salaries[index] : null);
        if (!salary) return;

        const deductionsHtml = salary.deductions?.map(d => `
            <tr>
                <td>${d.type}</td>
                <td>${d.description}</td>
                <td>${ui.formatCurrency(d.amount)}</td>
            </tr>
        `).join('') || '<tr><td colspan="3" class="text-muted">No deductions</td></tr>';

        const content = `
            <div class="salary-detail">
                <div class="grid-2 gap-3 mb-4">
                    <div>
                        <p class="text-sm text-secondary">Employee</p>
                        <p class="font-semibold">${salary.employee?.firstName || ''} ${salary.employee?.lastName || ''}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Period</p>
                        <p class="font-semibold">${salary.period}</p>
                    </div>
                </div>

                <div class="grid-2 gap-3 mb-4">
                    <div class="p-3 rounded" style="background: var(--success-light);">
                        <p class="text-sm text-secondary">Base Salary</p>
                        <p class="font-bold">${ui.formatCurrency(salary.baseSalary)}</p>
                    </div>
                    <div class="p-3 rounded" style="background: var(--primary-light);">
                        <p class="text-sm text-secondary">Net Salary</p>
                        <p class="font-bold text-primary">${ui.formatCurrency(salary.netSalary)}</p>
                    </div>
                </div>

                <h4 class="mb-3">Earnings Breakdown</h4>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr><th>Type</th><th>Amount</th></tr>
                        </thead>
                        <tbody>
                            <tr><td>Base Pay</td><td>${ui.formatCurrency(salary.earnings?.basePay || 0)}</td></tr>
                            <tr><td>Overtime</td><td>${ui.formatCurrency(salary.earnings?.overtimePay || 0)}</td></tr>
                            <tr><td>Bonus</td><td>${ui.formatCurrency(salary.earnings?.bonus || 0)}</td></tr>
                            <tr><td class="font-bold">Total Earnings</td><td class="font-bold">${ui.formatCurrency(salary.earnings?.totalEarnings || 0)}</td></tr>
                        </tbody>
                    </table>
                </div>

                <h4 class="mt-4 mb-3">Deductions</h4>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr><th>Type</th><th>Description</th><th>Amount</th></tr>
                        </thead>
                        <tbody>${deductionsHtml}</tbody>
                    </table>
                </div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <div class="flex justify-between">
                        <span class="font-bold">Total Deductions:</span>
                        <span class="font-bold text-danger">${ui.formatCurrency(salary.totalDeductions)}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="font-bold">Total Advances:</span>
                        <span class="font-bold text-warning">${ui.formatCurrency(salary.totalAdvances)}</span>
                    </div>
                </div>
            </div>
        `;

        ui.showModal(`Salary Details - ${salary.period}`, content);
    }

    showDisputeModal(index) {
        const salary = this.salaries[index];
        if (!salary) return;

        const content = `
            <form id="dispute-form">
                <input type="hidden" id="dispute-salary-id" value="${salary._id}">
                <p class="mb-3">Submit a dispute for salary <strong>${salary.period}</strong></p>
                <div class="form-group">
                    <label>Issue Description *</label>
                    <textarea id="dispute-issue" required rows="3" placeholder="Describe the issue with your salary..."></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-warning" onclick="pageSalary.submitDispute()">
                <i class="fas fa-exclamation-circle"></i> Submit Dispute
            </button>
        `;

        ui.showModal('Salary Dispute', content, footer);
    }

    async submitDispute() {
        const id = document.getElementById('dispute-salary-id').value;
        const issue = document.getElementById('dispute-issue').value;

        if (!issue) {
            ui.showToast('warning', 'Validation', 'Please describe the issue');
            return;
        }

        try {
            await api.submitSalaryDispute(id, { issue });
            ui.closeModal();
            ui.showToast('success', 'Submitted', 'Dispute submitted successfully');
            this.loadMySalary();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    generatePayslip(index) {
        const salary = this.salaries[index];
        if (!salary) return;

        ui.showToast('info', 'Coming Soon', 'Payslip generation will be available in the next update');
    }
}

const pageSalary = new SalaryPage();
