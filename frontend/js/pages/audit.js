/**
 * StockGuardPro Audit Trail Page
 * Complete audit log for accountability
 */

class AuditPage {
    constructor() {
        this.logs = [];
        this.currentPage = 1;
        this.totalPages = 1;
        this.filterAction = '';
        this.filterEntity = '';
    }

    async render(container) {
        container.innerHTML = `
            <div class="audit-page">
                <!-- Summary Cards -->
                <div id="audit-summary" class="stats-grid mb-4">
                    <div class="text-center p-5">
                        <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-clipboard-list"></i> Audit Trail</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-secondary" onclick="pageAudit.exportAudit()">
                                <i class="fas fa-download"></i> Export
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <!-- Filters -->
                        <div class="flex gap-3 mb-4">
                            <select id="audit-action-filter" onchange="pageAudit.handleFilter()">
                                <option value="">All Actions</option>
                                <option value="LOGIN">Login</option>
                                <option value="LOGOUT">Logout</option>
                                <option value="CREATE">Create</option>
                                <option value="UPDATE">Update</option>
                                <option value="DELETE">Delete</option>
                                <option value="WITHDRAWAL_REQUEST">Withdrawal Request</option>
                                <option value="WITHDRAWAL_APPROVE">Withdrawal Approve</option>
                                <option value="STOCK_IN">Stock In</option>
                                <option value="STOCK_OUT">Stock Out</option>
                                <option value="ATTENDANCE_CLOCK_IN">Clock In</option>
                                <option value="ATTENDANCE_CLOCK_OUT">Clock Out</option>
                                <option value="SALARY_PAY">Salary Payment</option>
                                <option value="COMMUNICATION_SEND">Message</option>
                            </select>
                            <select id="audit-entity-filter" onchange="pageAudit.handleFilter()">
                                <option value="">All Entities</option>
                                <option value="User">User</option>
                                <option value="Company">Company</option>
                                <option value="Inventory">Inventory</option>
                                <option value="Withdrawal">Withdrawal</option>
                                <option value="Attendance">Attendance</option>
                                <option value="Salary">Salary</option>
                                <option value="Communication">Communication</option>
                            </select>
                            <input type="date" id="audit-start-date" onchange="pageAudit.handleFilter()">
                            <input type="date" id="audit-end-date" onchange="pageAudit.handleFilter()">
                        </div>

                        <div id="audit-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading audit logs...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadSummary();
        await this.loadLogs();
    }

    async loadSummary() {
        try {
            const response = await api.getAuditSummary({ days: 30 });
            const { summary, actionsByType, actionsByUser } = response;

            document.getElementById('audit-summary').innerHTML = `
                <div class="stat-card">
                    <div class="stat-icon primary">
                        <i class="fas fa-list"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-value">${summary.totalActions || 0}</div>
                        <div class="stat-label">Total Actions (30 days)</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon success">
                        <i class="fas fa-check-circle"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-value">${summary.successfulActions || 0}</div>
                        <div class="stat-label">Successful</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon danger">
                        <i class="fas fa-times-circle"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-value">${summary.failedActions || 0}</div>
                        <div class="stat-label">Failed</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon warning">
                        <i class="fas fa-exclamation-triangle"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-value">${summary.criticalActions || 0}</div>
                        <div class="stat-label">Critical</div>
                    </div>
                </div>
            `;
        } catch (error) {
            console.error('Failed to load audit summary:', error);
        }
    }

    async loadLogs() {
        try {
            const action = document.getElementById('audit-action-filter')?.value;
            const entityType = document.getElementById('audit-entity-filter')?.value;
            const startDate = document.getElementById('audit-start-date')?.value;
            const endDate = document.getElementById('audit-end-date')?.value;

            const params = {
                page: this.currentPage,
                limit: 50,
                ...(action && { action }),
                ...(entityType && { entityType }),
                ...(startDate && { startDate }),
                ...(endDate && { endDate })
            };

            const response = await api.getAuditLogs(params);
            this.logs = response.logs;
            this.totalPages = response.pages;
            this.renderTable();
        } catch (error) {
            document.getElementById('audit-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load audit logs: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('audit-table-container');

        if (this.logs.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-clipboard-check fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No audit logs found</p>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'timestamp', label: 'Timestamp', format: (v) => ui.formatDate(v, 'long') },
            { key: 'action', label: 'Action', format: (v) => `<span class="font-semibold text-sm">${v.replace(/_/g, ' ')}</span>` },
            { key: 'entityType', label: 'Entity', format: (v) => `<span class="text-xs">${v}</span>` },
            { key: 'entityName', label: 'Name', format: (v) => v || '-' },
            { key: 'performedByName', label: 'User', format: (v) => v || 'System' },
            { key: 'performedByRole', label: 'Role', format: (v) => `<span class="text-xs capitalize">${v || 'system'}</span>` },
            { key: 'result', label: 'Result', format: (v) => v?.success ? 
                '<i class="fas fa-check-circle text-success"></i>' : 
                '<i class="fas fa-times-circle text-danger"></i>' }
        ];

        const actions = [
            { icon: 'fa-eye', title: 'View Details', class: 'text-primary', handler: 'pageAudit.showDetailModal' }
        ];

        container.innerHTML = ui.generateTable(headers, this.logs, { actions });

        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageAudit.goToPage');
        }
    }

    handleFilter() {
        this.currentPage = 1;
        this.loadLogs();
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadLogs();
    }

    showDetailModal(index) {
        const log = this.logs[index];
        if (!log) return;

        const changesHtml = log.changes ? `
            <div class="mt-4">
                <h4 class="mb-2">Changes</h4>
                <div class="grid-2 gap-3">
                    <div class="p-3 rounded" style="background: var(--danger-light);">
                        <p class="text-sm font-semibold text-danger mb-2">Before</p>
                        <pre class="text-xs" style="overflow-x: auto;">${JSON.stringify(log.changes.before, null, 2)}</pre>
                    </div>
                    <div class="p-3 rounded" style="background: var(--success-light);">
                        <p class="text-sm font-semibold text-success mb-2">After</p>
                        <pre class="text-xs" style="overflow-x: auto;">${JSON.stringify(log.changes.after, null, 2)}</pre>
                    </div>
                </div>
            </div>
        ` : '';

        const requestDetailsHtml = log.requestDetails ? `
            <div class="mt-4">
                <h4 class="mb-2">Request Details</h4>
                <div class="p-3 rounded" style="background: var(--bg-primary);">
                    <p class="text-sm"><strong>IP:</strong> ${log.requestDetails.ipAddress || 'N/A'}</p>
                    <p class="text-sm"><strong>Method:</strong> ${log.requestDetails.method || 'N/A'}</p>
                    <p class="text-sm"><strong>Path:</strong> ${log.requestDetails.path || 'N/A'}</p>
                    <p class="text-sm"><strong>User Agent:</strong> ${log.requestDetails.userAgent?.substring(0, 100) || 'N/A'}...</p>
                </div>
            </div>
        ` : '';

        const content = `
            <div class="audit-detail">
                <div class="grid-2 gap-3 mb-4">
                    <div>
                        <p class="text-sm text-secondary">Timestamp</p>
                        <p class="font-semibold">${ui.formatDate(log.timestamp, 'long')}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Action</p>
                        <p class="font-semibold">${log.action.replace(/_/g, ' ')}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Entity</p>
                        <p class="font-semibold">${log.entityType} - ${log.entityName || 'N/A'}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Performed By</p>
                        <p class="font-semibold">${log.performedByName || 'System'} (${log.performedByRole || 'system'})</p>
                    </div>
                </div>

                <div class="grid-2 gap-3 mb-4">
                    <div class="p-3 rounded" style="background: ${log.result?.success ? 'var(--success-light)' : 'var(--danger-light)'};">
                        <p class="text-sm text-secondary">Result</p>
                        <p class="font-semibold ${log.result?.success ? 'text-success' : 'text-danger'}">
                            ${log.result?.success ? 'Success' : 'Failed'}
                        </p>
                        ${log.result?.errorMessage ? `<p class="text-sm text-danger">${log.result.errorMessage}</p>` : ''}
                    </div>
                    <div class="p-3 rounded" style="background: var(--bg-primary);">
                        <p class="text-sm text-secondary">Severity</p>
                        <p class="font-semibold capitalize">${log.severity || 'info'}</p>
                    </div>
                </div>

                ${changesHtml}
                ${requestDetailsHtml}
            </div>
        `;

        ui.showModal(`Audit Log: ${log.action}`, content);
    }

    exportAudit() {
        const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity Name', 'User', 'Role', 'Result', 'Severity'];
        const rows = this.logs.map(log => [
            log.timestamp,
            log.action,
            log.entityType,
            log.entityName || '',
            log.performedByName || 'System',
            log.performedByRole || 'system',
            log.result?.success ? 'Success' : 'Failed',
            log.severity || 'info'
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(cell => `"${cell}"`).join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_export_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);

        ui.showToast('success', 'Export Complete', 'Audit logs exported to CSV');
    }
}

const pageAudit = new AuditPage();
