/**
 * StockGuardPro Dashboard Page
 * Overview analytics and metrics
 */

class DashboardPage {
    constructor() {
        this.data = null;
    }

    async render(container) {
        container.innerHTML = '<div class="loading-spinner" style="width: 40px; height: 40px; margin: 2rem auto;"></div>';

        try {
            const response = await api.getDashboardOverview();
            this.data = response.overview;
            this.buildDashboard(container);
        } catch (error) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-3x text-danger mb-3"></i>
                    <p class="text-danger">Failed to load dashboard: ${error.message}</p>
                    <button class="btn btn-primary mt-3" onclick="pageDashboard.render(document.getElementById('page-content'))">
                        <i class="fas fa-sync"></i> Retry
                    </button>
                </div>
            `;
        }
    }

    buildDashboard(container) {
        const { inventory, withdrawals, attendance, communication, salary } = this.data;

        container.innerHTML = `
            <div class="dashboard-page">
                <!-- Stats Grid -->
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon primary">
                            <i class="fas fa-boxes"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${inventory.totalItems}</div>
                            <div class="stat-label">Total Inventory Items</div>
                            <div class="stat-change ${inventory.lowStock > 0 ? 'negative' : 'positive'}">
                                <i class="fas fa-exclamation-triangle"></i>
                                ${inventory.lowStock} low stock items
                            </div>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon warning">
                            <i class="fas fa-dolly"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${withdrawals.pending}</div>
                            <div class="stat-label">Pending Withdrawals</div>
                            <div class="stat-change">
                                <i class="fas fa-clock"></i>
                                ${withdrawals.today} today
                            </div>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon success">
                            <i class="fas fa-users"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${attendance.presentToday}</div>
                            <div class="stat-label">Present Today</div>
                            <div class="stat-change ${attendance.attendanceRate >= 90 ? 'positive' : 'negative'}">
                                <i class="fas fa-chart-line"></i>
                                ${attendance.attendanceRate}% rate
                            </div>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon info">
                            <i class="fas fa-money-bill-wave"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${salary.pendingPayments}</div>
                            <div class="stat-label">Pending Salaries</div>
                            <div class="stat-change ${salary.disputed > 0 ? 'negative' : 'positive'}">
                                <i class="fas fa-exclamation-circle"></i>
                                ${salary.disputed} disputed
                            </div>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon danger">
                            <i class="fas fa-envelope"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${communication.unreadMessages}</div>
                            <div class="stat-label">Unread Messages</div>
                            <div class="stat-change">
                                <i class="fas fa-comment-dots"></i>
                                ${communication.pendingComplaints} complaints
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Charts Row -->
                <div class="grid-2 mt-4">
                    <div class="card">
                        <div class="card-header">
                            <h3><i class="fas fa-chart-bar"></i> Inventory Overview</h3>
                        </div>
                        <div class="card-body">
                            <div id="inventory-chart-container">
                                <canvas id="inventory-chart"></canvas>
                            </div>
                            <div class="mt-3">
                                <p class="text-sm text-secondary">
                                    <strong>Total Inventory Value:</strong> 
                                    <span class="text-primary font-bold">${ui.formatCurrency(inventory.totalValue)}</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <h3><i class="fas fa-chart-pie"></i> Attendance This Month</h3>
                        </div>
                        <div class="card-body">
                            <div id="attendance-chart-container">
                                <canvas id="attendance-chart"></canvas>
                            </div>
                            <div class="mt-3 grid-2 text-center">
                                <div>
                                    <p class="text-sm text-secondary">Total Employees</p>
                                    <p class="text-xl font-bold">${attendance.totalEmployees}</p>
                                </div>
                                <div>
                                    <p class="text-sm text-secondary">Absent Today</p>
                                    <p class="text-xl font-bold text-danger">${attendance.absentToday}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Recent Activity & Quick Actions -->
                <div class="grid-2 mt-4">
                    <div class="card">
                        <div class="card-header">
                            <h3><i class="fas fa-bolt"></i> Quick Actions</h3>
                        </div>
                        <div class="card-body">
                            <div class="grid-2 gap-3">
                                <button class="btn btn-primary" onclick="app.navigateTo('inventory')">
                                    <i class="fas fa-plus"></i> Add Inventory
                                </button>
                                <button class="btn btn-success" onclick="app.navigateTo('receipts')">
                                    <i class="fas fa-receipt"></i> New Receipt
                                </button>
                                <button class="btn btn-info" onclick="app.navigateTo('withdrawals')">
                                    <i class="fas fa-dolly"></i> View Withdrawals
                                </button>
                                <button class="btn btn-warning" onclick="app.navigateTo('attendance')">
                                    <i class="fas fa-fingerprint"></i> Attendance
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <h3><i class="fas fa-bell"></i> Alerts</h3>
                        </div>
                        <div class="card-body">
                            ${this.buildAlertsList()}
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.initCharts();
    }

    buildAlertsList() {
        const alerts = [];
        const { inventory, withdrawals, attendance, salary, communication } = this.data;

        if (inventory.lowStock > 0) {
            alerts.push({
                type: 'warning',
                icon: 'fa-exclamation-triangle',
                message: `${inventory.lowStock} items are running low on stock`,
                action: 'inventory'
            });
        }

        if (withdrawals.pending > 0) {
            alerts.push({
                type: 'info',
                icon: 'fa-dolly',
                message: `${withdrawals.pending} withdrawal requests pending approval`,
                action: 'withdrawals'
            });
        }

        if (attendance.absentToday > 0) {
            alerts.push({
                type: 'danger',
                icon: 'fa-user-times',
                message: `${attendance.absentToday} employees absent today`,
                action: 'attendance'
            });
        }

        if (salary.pendingPayments > 0) {
            alerts.push({
                type: 'warning',
                icon: 'fa-money-bill-wave',
                message: `${salary.pendingPayments} salaries pending payment`,
                action: 'salary'
            });
        }

        if (communication.pendingComplaints > 0) {
            alerts.push({
                type: 'danger',
                icon: 'fa-comment-dots',
                message: `${communication.pendingComplaints} complaints need attention`,
                action: 'messages'
            });
        }

        if (alerts.length === 0) {
            return '<p class="text-muted text-center"><i class="fas fa-check-circle text-success"></i> All systems operational. No alerts.</p>';
        }

        return alerts.map(alert => `
            <div class="alert-item flex items-center gap-3 p-3 mb-2 rounded-lg" 
                 style="background: var(--${alert.type}-light); border-left: 4px solid var(--${alert.type}-color);">
                <i class="fas ${alert.icon} text-${alert.type}"></i>
                <div class="flex-1">
                    <p class="text-sm" style="color: var(--${alert.type}-color);">${alert.message}</p>
                </div>
                <button class="btn btn-sm btn-${alert.type}" onclick="app.navigateTo('${alert.action}')">
                    View
                </button>
            </div>
        `).join('');
    }

    initCharts() {
        const inventoryContainer = document.getElementById('inventory-chart-container');
        if (inventoryContainer) {
            inventoryContainer.innerHTML = `
                <div class="simple-chart">
                    <div class="chart-bar" style="height: 60%; background: var(--primary-color);">
                        <span class="chart-label">Electronics</span>
                    </div>
                    <div class="chart-bar" style="height: 40%; background: var(--success-color);">
                        <span class="chart-label">Clothing</span>
                    </div>
                    <div class="chart-bar" style="height: 80%; background: var(--warning-color);">
                        <span class="chart-label">Food</span>
                    </div>
                    <div class="chart-bar" style="height: 30%; background: var(--info-color);">
                        <span class="chart-label">Tools</span>
                    </div>
                </div>
                <style>
                    .simple-chart { display: flex; align-items: flex-end; gap: 1rem; height: 200px; padding: 1rem; }
                    .chart-bar { flex: 1; border-radius: 4px 4px 0 0; position: relative; min-height: 20px; transition: height 0.5s ease; }
                    .chart-label { position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 0.75rem; white-space: nowrap; }
                </style>
            `;
        }

        const attendanceContainer = document.getElementById('attendance-chart-container');
        if (attendanceContainer && this.data) {
            const { attendance } = this.data;
            const total = attendance.presentToday + attendance.absentToday;
            const presentPct = total > 0 ? (attendance.presentToday / total) * 100 : 0;

            attendanceContainer.innerHTML = `
                <div class="pie-chart-container text-center">
                    <div class="pie-chart" style="
                        width: 150px; height: 150px; border-radius: 50%; 
                        background: conic-gradient(var(--success-color) 0% ${presentPct}%, var(--danger-color) ${presentPct}% 100%);
                        margin: 0 auto 1rem;
                    "></div>
                    <div class="flex justify-center gap-4">
                        <div class="flex items-center gap-2">
                            <div style="width: 12px; height: 12px; background: var(--success-color); border-radius: 2px;"></div>
                            <span class="text-sm">Present (${attendance.presentToday})</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <div style="width: 12px; height: 12px; background: var(--danger-color); border-radius: 2px;"></div>
                            <span class="text-sm">Absent (${attendance.absentToday})</span>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    async renderEmployeeDashboard(container) {
        container.innerHTML = '<div class="loading-spinner" style="width: 40px; height: 40px; margin: 2rem auto;"></div>';

        try {
            const response = await api.getEmployeeDashboard();
            const data = response;

            container.innerHTML = `
                <div class="dashboard-page">
                    <div class="stats-grid">
                        <div class="stat-card">
                            <div class="stat-icon primary">
                                <i class="fas fa-fingerprint"></i>
                            </div>
                            <div class="stat-content">
                                <div class="stat-value">${data.todayAttendance.status === 'present' || data.todayAttendance.status === 'late' ? '✓' : '✗'}</div>
                                <div class="stat-label">Today's Attendance</div>
                                <div class="stat-change ${data.todayAttendance.status === 'present' ? 'positive' : 'negative'}">
                                    ${data.todayAttendance.status === 'present' ? 'Clocked In' : 
                                      data.todayAttendance.status === 'late' ? 'Late' : 
                                      data.todayAttendance.status === 'not_clocked' ? 'Not Clocked In' : data.todayAttendance.status}
                                </div>
                            </div>
                        </div>

                        <div class="stat-card">
                            <div class="stat-icon success">
                                <i class="fas fa-clock"></i>
                            </div>
                            <div class="stat-content">
                                <div class="stat-value">${data.attendanceSummary.totalHours.toFixed(1)}</div>
                                <div class="stat-label">Hours This Month</div>
                                <div class="stat-change">
                                    ${data.attendanceSummary.present} present days
                                </div>
                            </div>
                        </div>

                        <div class="stat-card">
                            <div class="stat-icon info">
                                <i class="fas fa-money-bill-wave"></i>
                            </div>
                            <div class="stat-content">
                                <div class="stat-value">${data.currentSalary ? ui.formatCurrency(data.currentSalary.netSalary) : 'N/A'}</div>
                                <div class="stat-label">Net Salary</div>
                                <div class="stat-change">
                                    ${data.currentSalary ? data.currentSalary.payment.status : 'Not generated'}
                                </div>
                            </div>
                        </div>

                        <div class="stat-card">
                            <div class="stat-icon warning">
                                <i class="fas fa-envelope"></i>
                            </div>
                            <div class="stat-content">
                                <div class="stat-value">${data.unreadMessages}</div>
                                <div class="stat-label">Unread Messages</div>
                                <div class="stat-change">
                                    ${data.pendingAdvances} pending advances
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="grid-2 mt-4">
                        <div class="card">
                            <div class="card-header">
                                <h3><i class="fas fa-bolt"></i> Quick Actions</h3>
                            </div>
                            <div class="card-body">
                                <div class="grid-2 gap-3">
                                    <button class="btn btn-primary" onclick="pageAttendance.showClockInModal()">
                                        <i class="fas fa-fingerprint"></i> Clock In
                                    </button>
                                    <button class="btn btn-success" onclick="pageAttendance.showClockOutModal()">
                                        <i class="fas fa-sign-out-alt"></i> Clock Out
                                    </button>
                                    <button class="btn btn-info" onclick="app.navigateTo('messages')">
                                        <i class="fas fa-envelope"></i> Messages
                                    </button>
                                    <button class="btn btn-warning" onclick="app.navigateTo('salary')">
                                        <i class="fas fa-money-bill-wave"></i> My Salary
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header">
                                <h3><i class="fas fa-chart-line"></i> Monthly Attendance</h3>
                            </div>
                            <div class="card-body">
                                <div class="grid-2 text-center">
                                    <div class="p-3">
                                        <p class="text-sm text-secondary">Present</p>
                                        <p class="text-2xl font-bold text-success">${data.attendanceSummary.present}</p>
                                    </div>
                                    <div class="p-3">
                                        <p class="text-sm text-secondary">Absent</p>
                                        <p class="text-2xl font-bold text-danger">${data.attendanceSummary.absent}</p>
                                    </div>
                                    <div class="p-3">
                                        <p class="text-sm text-secondary">Late</p>
                                        <p class="text-2xl font-bold text-warning">${data.attendanceSummary.late}</p>
                                    </div>
                                    <div class="p-3">
                                        <p class="text-sm text-secondary">On Leave</p>
                                        <p class="text-2xl font-bold text-info">${data.attendanceSummary.onLeave}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } catch (error) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-3x text-danger mb-3"></i>
                    <p class="text-danger">Failed to load dashboard: ${error.message}</p>
                </div>
            `;
        }
    }
}

const pageDashboard = new DashboardPage();
