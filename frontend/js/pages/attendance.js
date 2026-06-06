/**
 * StockGuardPro Attendance Page
 * Fingerprint-based attendance tracking
 */

class AttendancePage {
    constructor() {
        this.attendance = [];
        this.currentPage = 1;
        this.employees = [];
    }

    async render(container) {
        if (auth.user?.role === 'employer') {
            await this.renderEmployerView(container);
        } else {
            await this.renderEmployeeView(container);
        }
    }

    async renderEmployerView(container) {
        container.innerHTML = `
            <div class="attendance-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-fingerprint"></i> Today's Attendance</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageAttendance.showReportModal()">
                                <i class="fas fa-chart-bar"></i> Report
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="attendance-summary" class="mb-4">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading attendance...</p>
                            </div>
                        </div>

                        <div id="attendance-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadTodayAttendance();
    }

    async renderEmployeeView(container) {
        container.innerHTML = `
            <div class="attendance-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-fingerprint"></i> My Attendance</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageAttendance.showClockInModal()">
                                <i class="fas fa-fingerprint"></i> Clock In
                            </button>
                            <button class="btn btn-success" onclick="pageAttendance.showClockOutModal()">
                                <i class="fas fa-sign-out-alt"></i> Clock Out
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div id="employee-attendance-summary" class="mb-4">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                            </div>
                        </div>

                        <div id="employee-attendance-table">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadEmployeeAttendance();
    }

    async loadTodayAttendance() {
        try {
            const response = await api.getTodayAttendance();
            const { present, late, absent, onLeave, notYetClocked, totalEmployees } = response;

            // Summary cards
            document.getElementById('attendance-summary').innerHTML = `
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon success">
                            <i class="fas fa-user-check"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${present.length}</div>
                            <div class="stat-label">Present</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon warning">
                            <i class="fas fa-user-clock"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${late.length}</div>
                            <div class="stat-label">Late</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon danger">
                            <i class="fas fa-user-times"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${absent.length}</div>
                            <div class="stat-label">Absent</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon info">
                            <i class="fas fa-umbrella-beach"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${onLeave.length}</div>
                            <div class="stat-label">On Leave</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon secondary">
                            <i class="fas fa-question-circle"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${notYetClocked.length}</div>
                            <div class="stat-label">Not Yet Clocked</div>
                        </div>
                    </div>
                </div>
            `;

            // Attendance table
            const allAttendance = [...present, ...late, ...absent, ...onLeave];

            if (allAttendance.length === 0 && notYetClocked.length === 0) {
                document.getElementById('attendance-table-container').innerHTML = `
                    <div class="text-center p-5">
                        <i class="fas fa-calendar-day fa-3x text-muted mb-3"></i>
                        <p class="text-muted">No attendance records for today</p>
                    </div>
                `;
                return;
            }

            const headers = [
                { key: 'employee', label: 'Employee', format: (v) => v ? `${v.firstName} ${v.lastName}` : 'Unknown' },
                { key: 'status', label: 'Status', format: (v) => ui.statusBadge(v) },
                { key: 'clockIn', label: 'Clock In', format: (v) => v?.time ? ui.formatDate(v.time, 'time') : '-' },
                { key: 'clockOut', label: 'Clock Out', format: (v) => v?.time ? ui.formatDate(v.time, 'time') : '-' },
                { key: 'workingHours', label: 'Hours', format: (v) => v?.totalHours ? v.totalHours.toFixed(2) : '-' },
                { key: 'fingerprintVerified', label: 'Verified', format: (v) => v ? '<i class="fas fa-check text-success"></i>' : '<i class="fas fa-times text-danger"></i>' }
            ];

            const actions = [
                { icon: 'fa-edit', title: 'Review', class: 'text-primary', handler: 'pageAttendance.showReviewModal' }
            ];

            document.getElementById('attendance-table-container').innerHTML = 
                ui.generateTable(headers, allAttendance, { actions, emptyMessage: 'No attendance records' });

        } catch (error) {
            document.getElementById('attendance-summary').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load attendance: ${error.message}</p>
                </div>
            `;
        }
    }

    async loadEmployeeAttendance() {
        try {
            const now = new Date();
            const response = await api.getEmployeeAttendance(auth.user._id, {
                month: now.getMonth() + 1,
                year: now.getFullYear()
            });

            const { attendances, summary } = response;

            document.getElementById('employee-attendance-summary').innerHTML = `
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon success">
                            <i class="fas fa-check-circle"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${summary.present}</div>
                            <div class="stat-label">Present Days</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon danger">
                            <i class="fas fa-times-circle"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${summary.absent}</div>
                            <div class="stat-label">Absent Days</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon warning">
                            <i class="fas fa-clock"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${summary.late}</div>
                            <div class="stat-label">Late Days</div>
                        </div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon info">
                            <i class="fas fa-hourglass-half"></i>
                        </div>
                        <div class="stat-content">
                            <div class="stat-value">${summary.totalWorkingHours.toFixed(1)}</div>
                            <div class="stat-label">Total Hours</div>
                        </div>
                    </div>
                </div>
            `;

            const headers = [
                { key: 'date', label: 'Date', format: (v) => ui.formatDate(v) },
                { key: 'status', label: 'Status', format: (v) => ui.statusBadge(v) },
                { key: 'clockIn', label: 'Clock In', format: (v) => v?.time ? ui.formatDate(v.time, 'time') : '-' },
                { key: 'clockOut', label: 'Clock Out', format: (v) => v?.time ? ui.formatDate(v.time, 'time') : '-' },
                { key: 'workingHours', label: 'Hours', format: (v) => v?.totalHours ? v.totalHours.toFixed(2) : '-' },
                { key: 'workingHours', label: 'Late (min)', format: (v) => v?.lateMinutes || '-' }
            ];

            document.getElementById('employee-attendance-table').innerHTML = 
                ui.generateTable(headers, attendances, { emptyMessage: 'No attendance records this month' });

        } catch (error) {
            document.getElementById('employee-attendance-summary').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load: ${error.message}</p>
                </div>
            `;
        }
    }

    showClockInModal() {
        const content = `
            <div class="text-center p-4">
                <div class="fingerprint-scanner mb-4">
                    <i class="fas fa-fingerprint fa-5x text-primary" style="animation: pulse 2s infinite;"></i>
                </div>
                <h4 class="mb-2">Clock In</h4>
                <p class="text-muted mb-4">Place your finger on the scanner to verify identity</p>
                <div id="clock-in-status" class="text-sm text-muted">Waiting for fingerprint...</div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <p class="text-sm"><strong>Employee:</strong> ${auth.user.firstName} ${auth.user.lastName}</p>
                    <p class="text-sm"><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                    <p class="text-sm"><strong>Time:</strong> ${new Date().toLocaleTimeString()}</p>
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
            <button class="btn btn-primary" onclick="pageAttendance.clockIn()">
                <i class="fas fa-fingerprint"></i> Verify & Clock In
            </button>
        `;

        ui.showModal('Clock In', content, footer);
    }

    async clockIn() {
        const statusEl = document.getElementById('clock-in-status');
        statusEl.textContent = 'Verifying fingerprint...';
        statusEl.className = 'text-sm text-warning';

        try {
            // Simulate fingerprint verification (in production, this would use actual fingerprint hardware)
            await new Promise(resolve => setTimeout(resolve, 1500));

            const response = await api.clockIn({
                employeeId: auth.user._id,
                companyId: auth.user.company,
                fingerprintVerified: true,
                deviceId: 'WEB_BROWSER_' + navigator.userAgent.slice(0, 50),
                method: 'fingerprint'
            });

            ui.closeModal();
            ui.showToast('success', 'Clocked In', `You clocked in at ${ui.formatDate(response.attendance.clockIn.time, 'time')}`);

            if (auth.user.role === 'employer') {
                this.loadTodayAttendance();
            } else {
                this.loadEmployeeAttendance();
            }
        } catch (error) {
            statusEl.textContent = 'Verification failed: ' + error.message;
            statusEl.className = 'text-sm text-danger';
        }
    }

    showClockOutModal() {
        const content = `
            <div class="text-center p-4">
                <div class="fingerprint-scanner mb-4">
                    <i class="fas fa-fingerprint fa-5x text-success" style="animation: pulse 2s infinite;"></i>
                </div>
                <h4 class="mb-2">Clock Out</h4>
                <p class="text-muted mb-4">Place your finger on the scanner to verify identity</p>
                <div id="clock-out-status" class="text-sm text-muted">Waiting for fingerprint...</div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <p class="text-sm"><strong>Employee:</strong> ${auth.user.firstName} ${auth.user.lastName}</p>
                    <p class="text-sm"><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                    <p class="text-sm"><strong>Time:</strong> ${new Date().toLocaleTimeString()}</p>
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
            <button class="btn btn-success" onclick="pageAttendance.clockOut()">
                <i class="fas fa-fingerprint"></i> Verify & Clock Out
            </button>
        `;

        ui.showModal('Clock Out', content, footer);
    }

    async clockOut() {
        const statusEl = document.getElementById('clock-out-status');
        statusEl.textContent = 'Verifying fingerprint...';
        statusEl.className = 'text-sm text-warning';

        try {
            await new Promise(resolve => setTimeout(resolve, 1500));

            const response = await api.clockOut({
                employeeId: auth.user._id,
                companyId: auth.user.company,
                fingerprintVerified: true,
                deviceId: 'WEB_BROWSER_' + navigator.userAgent.slice(0, 50),
                method: 'fingerprint'
            });

            ui.closeModal();
            ui.showToast('success', 'Clocked Out', `Total hours: ${response.attendance.totalHours}`);

            if (auth.user.role === 'employer') {
                this.loadTodayAttendance();
            } else {
                this.loadEmployeeAttendance();
            }
        } catch (error) {
            statusEl.textContent = 'Verification failed: ' + error.message;
            statusEl.className = 'text-sm text-danger';
        }
    }

    showReviewModal(index) {
        // For employer to review attendance
        ui.showToast('info', 'Coming Soon', 'Attendance review feature will be available soon');
    }

    showReportModal() {
        const now = new Date();
        const content = `
            <form id="attendance-report-form">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Month</label>
                        <select id="report-month">
                            ${Array.from({length: 12}, (_, i) => `
                                <option value="${i + 1}" ${i === now.getMonth() ? 'selected' : ''}>
                                    ${new Date(2024, i, 1).toLocaleString('default', { month: 'long' })}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Year</label>
                        <input type="number" id="report-year" value="${now.getFullYear()}">
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageAttendance.generateReport()">
                <i class="fas fa-chart-bar"></i> Generate Report
            </button>
        `;

        ui.showModal('Attendance Report', content, footer);
    }

    async generateReport() {
        const month = document.getElementById('report-month').value;
        const year = document.getElementById('report-year').value;

        try {
            const response = await api.getAttendanceReport({ month, year });
            const report = response.report;

            const breakdownHtml = Object.values(report.employeeBreakdown).map(emp => `
                <tr>
                    <td>${emp.name}</td>
                    <td>${emp.employeeId}</td>
                    <td>${emp.present}</td>
                    <td>${emp.absent}</td>
                    <td>${emp.late}</td>
                    <td>${emp.onLeave}</td>
                    <td>${emp.totalHours.toFixed(1)}</td>
                </tr>
            `).join('');

            const content = `
                <div class="mb-4">
                    <h4>Period: ${report.period}</h4>
                    <div class="grid-3 gap-3 mt-3">
                        <div class="p-3 rounded text-center" style="background: var(--success-light);">
                            <p class="text-sm text-secondary">Present</p>
                            <p class="text-2xl font-bold text-success">${report.present}</p>
                        </div>
                        <div class="p-3 rounded text-center" style="background: var(--danger-light);">
                            <p class="text-sm text-secondary">Absent</p>
                            <p class="text-2xl font-bold text-danger">${report.absent}</p>
                        </div>
                        <div class="p-3 rounded text-center" style="background: var(--warning-light);">
                            <p class="text-sm text-secondary">Late</p>
                            <p class="text-2xl font-bold text-warning">${report.late}</p>
                        </div>
                    </div>
                </div>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr><th>Employee</th><th>ID</th><th>Present</th><th>Absent</th><th>Late</th><th>Leave</th><th>Hours</th></tr>
                        </thead>
                        <tbody>${breakdownHtml}</tbody>
                    </table>
                </div>
            `;

            ui.showModal(`Attendance Report - ${report.period}`, content);
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }
}

const pageAttendance = new AttendancePage();
