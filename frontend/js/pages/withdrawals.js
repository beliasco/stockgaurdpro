/**
 * StockGuardPro Withdrawals Page
 * Secure stock withdrawal management
 */

class WithdrawalsPage {
    constructor() {
        this.withdrawals = [];
        this.currentPage = 1;
        this.totalPages = 1;
        this.statusFilter = '';
    }

    async render(container) {
        container.innerHTML = `
            <div class="withdrawals-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-dolly"></i> Withdrawal Requests</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageWithdrawals.showCreateModal()">
                                <i class="fas fa-plus"></i> New Request
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <!-- Filters -->
                        <div class="flex gap-3 mb-4">
                            <select id="status-filter" onchange="pageWithdrawals.handleStatusFilter(this.value)">
                                <option value="">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="approved_by_manager">Approved (Manager)</option>
                                <option value="approved_by_employer">Approved (Employer)</option>
                                <option value="in_transit">In Transit</option>
                                <option value="completed">Completed</option>
                                <option value="rejected">Rejected</option>
                            </select>
                        </div>

                        <div id="withdrawals-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading withdrawals...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadWithdrawals();
    }

    async loadWithdrawals() {
        try {
            const params = {
                page: this.currentPage,
                limit: 20,
                status: this.statusFilter
            };

            const response = await api.getWithdrawals(params);
            this.withdrawals = response.withdrawals;
            this.totalPages = response.pages;

            this.renderTable();
        } catch (error) {
            document.getElementById('withdrawals-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load withdrawals: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('withdrawals-table-container');

        if (this.withdrawals.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-clipboard-list fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No withdrawal requests found</p>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'withdrawalId', label: 'Withdrawal ID' },
            { key: 'requesterName', label: 'Requested By' },
            { key: 'storeLocation', label: 'Store' },
            { key: 'totalItems', label: 'Items' },
            { key: 'totalCost', label: 'Total Cost', format: (v) => ui.formatCurrency(v) },
            { key: 'status', label: 'Status', format: (v) => ui.statusBadge(v) },
            { key: 'createdAt', label: 'Date', format: (v) => ui.formatDate(v) }
        ];

        const actions = [
            { icon: 'fa-eye', title: 'View', class: 'text-primary', handler: 'pageWithdrawals.showDetailModal' },
            { icon: 'fa-check', title: 'Approve', class: 'text-success', 
              condition: (row) => row.status === 'pending' && auth.user.role === 'employer',
              handler: 'pageWithdrawals.showApproveModal' },
            { icon: 'fa-warehouse', title: 'Confirm', class: 'text-info',
              condition: (row) => ['approved_by_manager', 'approved_by_employer'].includes(row.status),
              handler: 'pageWithdrawals.showConfirmModal' },
            { icon: 'fa-times', title: 'Reject', class: 'text-danger',
              condition: (row) => row.status === 'pending',
              handler: 'pageWithdrawals.confirmReject' }
        ];

        container.innerHTML = ui.generateTable(headers, this.withdrawals, { actions });

        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageWithdrawals.goToPage');
        }
    }

    handleStatusFilter(value) {
        this.statusFilter = value;
        this.currentPage = 1;
        this.loadWithdrawals();
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadWithdrawals();
    }

    showCreateModal() {
        const content = `
            <form id="create-withdrawal-form">
                <div class="form-group">
                    <label>Store Location *</label>
                    <input type="text" id="withdrawal-store" required placeholder="e.g., Main Store, Branch A">
                </div>
                <div class="form-group">
                    <label>Stockhouse Name *</label>
                    <input type="text" id="withdrawal-stockhouse-name" required placeholder="e.g., Central Warehouse">
                </div>
                <div class="form-group">
                    <label>Stockhouse Location *</label>
                    <input type="text" id="withdrawal-stockhouse-location" required placeholder="e.g., Industrial District">
                </div>
                <div id="withdrawal-items">
                    <div class="withdrawal-item-row grid-3 gap-2 mb-2">
                        <div class="form-group">
                            <label>Item</label>
                            <select class="withdrawal-item-select">
                                <option value="">Select Item</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Quantity</label>
                            <input type="number" class="withdrawal-item-qty" min="1" value="1">
                        </div>
                        <div class="form-group">
                            <label>&nbsp;</label>
                            <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.withdrawal-item-row').remove()">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="pageWithdrawals.addItemRow()">
                    <i class="fas fa-plus"></i> Add Item
                </button>
                <div class="form-group mt-3">
                    <label>Priority</label>
                    <select id="withdrawal-priority">
                        <option value="low">Low</option>
                        <option value="normal" selected>Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Notes</label>
                    <textarea id="withdrawal-notes" rows="2" placeholder="Any additional notes..."></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageWithdrawals.createWithdrawal()">
                <i class="fas fa-paper-plane"></i> Submit Request
            </button>
        `;

        ui.showModal('Create Withdrawal Request', content, footer);
        this.loadItemsForSelect();
    }

    async loadItemsForSelect() {
        try {
            const response = await api.getInventory({ limit: 1000 });
            const items = response.items;

            document.querySelectorAll('.withdrawal-item-select').forEach(select => {
                select.innerHTML = '<option value="">Select Item</option>' + 
                    items.map(item => `<option value="${item._id}" data-unit="${item.unit}" data-cost="${item.unitCost}">${item.name} (${item.itemCode}) - Stock: ${item.quantity}</option>`).join('');
            });
        } catch (error) {
            console.error('Failed to load items:', error);
        }
    }

    addItemRow() {
        const container = document.getElementById('withdrawal-items');
        const newRow = document.createElement('div');
        newRow.className = 'withdrawal-item-row grid-3 gap-2 mb-2';
        newRow.innerHTML = `
            <div class="form-group">
                <label>Item</label>
                <select class="withdrawal-item-select">
                    <option value="">Select Item</option>
                </select>
            </div>
            <div class="form-group">
                <label>Quantity</label>
                <input type="number" class="withdrawal-item-qty" min="1" value="1">
            </div>
            <div class="form-group">
                <label>&nbsp;</label>
                <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.withdrawal-item-row').remove()">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(newRow);
        this.loadItemsForSelect();
    }

    async createWithdrawal() {
        const storeLocation = document.getElementById('withdrawal-store').value;
        const stockhouseName = document.getElementById('withdrawal-stockhouse-name').value;
        const stockhouseLocation = document.getElementById('withdrawal-stockhouse-location').value;
        const priority = document.getElementById('withdrawal-priority').value;
        const notes = document.getElementById('withdrawal-notes').value;

        const items = [];
        document.querySelectorAll('.withdrawal-item-row').forEach(row => {
            const itemId = row.querySelector('.withdrawal-item-select').value;
            const quantity = parseInt(row.querySelector('.withdrawal-item-qty').value);
            if (itemId && quantity > 0) {
                items.push({ inventoryItem: itemId, quantity });
            }
        });

        if (!storeLocation || !stockhouseName || items.length === 0) {
            ui.showToast('warning', 'Validation', 'Please fill all required fields and add at least one item');
            return;
        }

        try {
            await api.createWithdrawal({
                items,
                storeLocation,
                stockhouse: { name: stockhouseName, location: stockhouseLocation },
                priority,
                notes
            });
            ui.closeModal();
            ui.showToast('success', 'Success', 'Withdrawal request created successfully');
            this.loadWithdrawals();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showDetailModal(index) {
        const withdrawal = this.withdrawals[index];
        if (!withdrawal) return;

        const itemsHtml = withdrawal.items.map(item => `
            <tr>
                <td>${item.itemName}</td>
                <td>${item.itemCode}</td>
                <td>${item.quantity} ${item.unit}</td>
                <td>${ui.formatCurrency(item.unitCost)}</td>
                <td>${ui.formatCurrency(item.totalCost)}</td>
            </tr>
        `).join('');

        const approvalsHtml = withdrawal.approvals?.map(approval => `
            <div class="p-2 mb-2 rounded" style="background: var(--primary-light);">
                <p class="text-sm"><strong>${approval.level === 'employer' ? 'Employer' : 'Manager'}:</strong> ${approval.approverName}</p>
                <p class="text-xs text-muted">${ui.formatDate(approval.approvedAt, 'long')}</p>
                <p class="text-sm">${approval.comments}</p>
            </div>
        `).join('') || '<p class="text-muted">No approvals yet</p>';

        const content = `
            <div class="withdrawal-detail">
                <div class="grid-2 gap-3 mb-4">
                    <div>
                        <p class="text-sm text-secondary">Withdrawal ID</p>
                        <p class="font-semibold">${withdrawal.withdrawalId}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Status</p>
                        <p>${ui.statusBadge(withdrawal.status)}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Store Location</p>
                        <p class="font-semibold">${withdrawal.storeLocation}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Stockhouse</p>
                        <p class="font-semibold">${withdrawal.stockhouse?.name || 'N/A'} (${withdrawal.stockhouse?.location || 'N/A'})</p>
                    </div>
                </div>

                <h4 class="mb-3">Items</h4>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr><th>Item</th><th>Code</th><th>Quantity</th><th>Unit Cost</th><th>Total</th></tr>
                        </thead>
                        <tbody>${itemsHtml}</tbody>
                    </table>
                </div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <div class="flex justify-between">
                        <span class="font-semibold">Total Items:</span>
                        <span>${withdrawal.totalItems}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="font-semibold">Total Cost:</span>
                        <span class="text-primary font-bold">${ui.formatCurrency(withdrawal.totalCost)}</span>
                    </div>
                </div>

                <h4 class="mt-4 mb-3">Approval History</h4>
                ${approvalsHtml}

                ${withdrawal.authorizedCollector ? `
                    <h4 class="mt-4 mb-3">Authorized Collector</h4>
                    <div class="p-3 rounded" style="background: var(--success-light);">
                        <p class="text-sm"><strong>Name:</strong> ${withdrawal.authorizedCollector.name}</p>
                        <p class="text-sm"><strong>Employee ID:</strong> ${withdrawal.authorizedCollector.employeeId}</p>
                        <p class="text-sm"><strong>Phone:</strong> ${withdrawal.authorizedCollector.phone || 'N/A'}</p>
                        <p class="text-sm"><strong>Verified:</strong> ${withdrawal.authorizedCollector.idVerified ? 'Yes' : 'No'}</p>
                    </div>
                ` : ''}
            </div>
        `;

        ui.showModal(`Withdrawal ${withdrawal.withdrawalId}`, content);
    }

    showApproveModal(index) {
        const withdrawal = this.withdrawals[index];
        if (!withdrawal) return;

        const content = `
            <form id="approve-form">
                <input type="hidden" id="approve-withdrawal-id" value="${withdrawal._id}">
                <p class="mb-3">Are you sure you want to approve withdrawal <strong>${withdrawal.withdrawalId}</strong>?</p>
                <div class="form-group">
                    <label>Comments (optional)</label>
                    <textarea id="approve-comments" rows="2" placeholder="Add approval notes..."></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-success" onclick="pageWithdrawals.approve()">
                <i class="fas fa-check"></i> Approve
            </button>
        `;

        ui.showModal('Approve Withdrawal', content, footer);
    }

    async approve() {
        const id = document.getElementById('approve-withdrawal-id').value;
        const comments = document.getElementById('approve-comments').value;

        try {
            await api.approveWithdrawal(id, { comments });
            ui.closeModal();
            ui.showToast('success', 'Approved', 'Withdrawal request approved');
            this.loadWithdrawals();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showConfirmModal(index) {
        const withdrawal = this.withdrawals[index];
        if (!withdrawal) return;

        const content = `
            <form id="confirm-form">
                <input type="hidden" id="confirm-withdrawal-id" value="${withdrawal._id}">
                <p class="mb-3">Confirm withdrawal <strong>${withdrawal.withdrawalId}</strong> for dispatch from stockhouse?</p>
                <div class="form-group">
                    <label>Confirmation Method</label>
                    <select id="confirm-method">
                        <option value="password">Password</option>
                        <option value="otp">OTP</option>
                        <option value="digital_signature">Digital Signature</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Authorized Collector Name *</label>
                    <input type="text" id="collector-name" required>
                </div>
                <div class="form-group">
                    <label>Collector Employee ID *</label>
                    <input type="text" id="collector-emp-id" required>
                </div>
                <div class="form-group">
                    <label>Collector Phone</label>
                    <input type="tel" id="collector-phone">
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-info" onclick="pageWithdrawals.confirmStockhouse()">
                <i class="fas fa-warehouse"></i> Confirm & Dispatch
            </button>
        `;

        ui.showModal('Stockhouse Confirmation', content, footer);
    }

    async confirmStockhouse() {
        const id = document.getElementById('confirm-withdrawal-id').value;
        const confirmationMethod = document.getElementById('confirm-method').value;
        const collectorName = document.getElementById('collector-name').value;
        const collectorEmployeeId = document.getElementById('collector-emp-id').value;
        const collectorPhone = document.getElementById('collector-phone').value;

        if (!collectorName || !collectorEmployeeId) {
            ui.showToast('warning', 'Validation', 'Please fill all required fields');
            return;
        }

        try {
            await api.confirmStockhouse(id, {
                confirmationMethod,
                collectorName,
                collectorEmployeeId,
                collectorPhone
            });
            ui.closeModal();
            ui.showToast('success', 'Confirmed', 'Withdrawal confirmed and dispatched');
            this.loadWithdrawals();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    confirmReject(index) {
        const withdrawal = this.withdrawals[index];
        if (!withdrawal) return;

        const content = `
            <form id="reject-form">
                <input type="hidden" id="reject-withdrawal-id" value="${withdrawal._id}">
                <p class="mb-3">Reject withdrawal <strong>${withdrawal.withdrawalId}</strong>?</p>
                <div class="form-group">
                    <label>Reason *</label>
                    <textarea id="reject-reason" required rows="2" placeholder="Why are you rejecting this request?"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-danger" onclick="pageWithdrawals.reject()">
                <i class="fas fa-times"></i> Reject
            </button>
        `;

        ui.showModal('Reject Withdrawal', content, footer);
    }

    async reject() {
        const id = document.getElementById('reject-withdrawal-id').value;
        const reason = document.getElementById('reject-reason').value;

        if (!reason) {
            ui.showToast('warning', 'Validation', 'Please provide a reason');
            return;
        }

        try {
            await api.rejectWithdrawal(id, reason);
            ui.closeModal();
            ui.showToast('success', 'Rejected', 'Withdrawal request rejected');
            this.loadWithdrawals();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }
}

const pageWithdrawals = new WithdrawalsPage();
