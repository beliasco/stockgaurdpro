/**
 * StockGuardPro UI Utilities
 * Toast notifications, modals, tables, and common UI components
 */

class UIManager {
    constructor() {
        this.toastContainer = document.getElementById('toast-container');
        this.modalContainer = document.getElementById('modal-container');
        this.modalContent = document.getElementById('modal-content');
    }

    // Toast Notifications
    showToast(type, title, message, duration = 4000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };

        toast.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        this.toastContainer.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            if (toast.parentElement) {
                toast.style.animation = 'slideInRight 0.3s ease reverse';
                setTimeout(() => toast.remove(), 300);
            }
        }, duration);
    }

    // Modal
    showModal(title, content, footer = '') {
        this.modalContent.innerHTML = `
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close" onclick="ui.closeModal()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">${content}</div>
            ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        `;
        this.modalContainer.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    closeModal() {
        this.modalContainer.classList.add('hidden');
        document.body.style.overflow = '';
    }

    // Confirm Dialog
    confirm(title, message, onConfirm, onCancel = null) {
        const content = `<p>${message}</p>`;
        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-danger" id="confirm-btn">Confirm</button>
        `;

        this.showModal(title, content, footer);

        document.getElementById('confirm-btn').addEventListener('click', () => {
            this.closeModal();
            onConfirm();
        });
    }

    // Table Generator
    generateTable(headers, rows, options = {}) {
        const { actions = [], emptyMessage = 'No data available', className = '' } = options;

        if (!rows || rows.length === 0) {
            return `<div class="text-center p-5 text-muted">${emptyMessage}</div>`;
        }

        let html = `<div class="table-container"><table class="${className}"><thead><tr>`;

        headers.forEach(header => {
            html += `<th>${header.label}</th>`;
        });

        if (actions.length > 0) {
            html += `<th>Actions</th>`;
        }

        html += '</tr></thead><tbody>';

        rows.forEach((row, index) => {
            html += '<tr>';
            headers.forEach(header => {
                const value = header.format ? header.format(row[header.key], row) : (row[header.key] || '-');
                html += `<td>${value}</td>`;
            });

            if (actions.length > 0) {
                html += '<td><div class="flex gap-2">';
                actions.forEach(action => {
                    if (action.condition && !action.condition(row)) return;
                    html += `
                        <button class="btn btn-icon ${action.class || ''}" 
                                onclick="${action.handler}(${index})" 
                                title="${action.title}">
                            <i class="fas ${action.icon}"></i>
                        </button>
                    `;
                });
                html += '</div></td>';
            }

            html += '</tr>';
        });

        html += '</tbody></table></div>';
        return html;
    }

    // Pagination
    generatePagination(currentPage, totalPages, onPageChange) {
        if (totalPages <= 1) return '';

        let html = '<div class="pagination flex items-center gap-2 mt-4">';

        html += `
            <button class="btn btn-sm btn-secondary" 
                    ${currentPage === 1 ? 'disabled' : ''} 
                    onclick="${onPageChange}(${currentPage - 1})">
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
                html += `
                    <button class="btn btn-sm ${i === currentPage ? 'btn-primary' : 'btn-secondary'}" 
                            onclick="${onPageChange}(${i})">
                        ${i}
                    </button>
                `;
            } else if (i === currentPage - 2 || i === currentPage + 2) {
                html += '<span class="text-muted">...</span>';
            }
        }

        html += `
            <button class="btn btn-sm btn-secondary" 
                    ${currentPage === totalPages ? 'disabled' : ''} 
                    onclick="${onPageChange}(${currentPage + 1})">
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        html += '</div>';
        return html;
    }

    // Loading State
    showLoading(elementId, message = 'Loading...') {
        const element = document.getElementById(elementId);
        if (element) {
            element.innerHTML = `
                <div class="text-center p-5">
                    <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                    <p class="text-muted">${message}</p>
                </div>
            `;
        }
    }

    // Empty State
    showEmpty(elementId, message = 'No data available', icon = 'fa-inbox') {
        const element = document.getElementById(elementId);
        if (element) {
            element.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas ${icon} fa-3x text-muted mb-3"></i>
                    <p class="text-muted">${message}</p>
                </div>
            `;
        }
    }

    // Format Currency
    formatCurrency(amount, currency = '₦') {
        if (amount === null || amount === undefined) return '-';
        return `${currency}${parseFloat(amount).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    // Format Date
    formatDate(dateString, format = 'short') {
        if (!dateString) return '-';
        const date = new Date(dateString);

        if (format === 'short') {
            return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
        } else if (format === 'long') {
            return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        } else if (format === 'time') {
            return date.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
        }
        return date.toLocaleDateString('en-NG');
    }

    // Format Number
    formatNumber(num) {
        if (num === null || num === undefined) return '-';
        return parseFloat(num).toLocaleString('en-NG');
    }

    // Generate Status Badge
    statusBadge(status, customClass = '') {
        const statusMap = {
            'pending': { class: 'pending', label: 'Pending' },
            'approved_by_manager': { class: 'approved', label: 'Approved (Manager)' },
            'approved_by_employer': { class: 'approved', label: 'Approved (Employer)' },
            'rejected': { class: 'rejected', label: 'Rejected' },
            'in_transit': { class: 'warning', label: 'In Transit' },
            'completed': { class: 'completed', label: 'Completed' },
            'cancelled': { class: 'rejected', label: 'Cancelled' },
            'present': { class: 'present', label: 'Present' },
            'absent': { class: 'absent', label: 'Absent' },
            'late': { class: 'late', label: 'Late' },
            'on_leave': { class: 'approved', label: 'On Leave' },
            'paid': { class: 'paid', label: 'Paid' },
            'unread': { class: 'pending', label: 'Unread' },
            'read': { class: 'completed', label: 'Read' },
            'resolved': { class: 'completed', label: 'Resolved' }
        };

        const mapped = statusMap[status] || { class: 'pending', label: status };
        return `<span class="status-badge ${mapped.class} ${customClass}">${mapped.label}</span>`;
    }

    // Form Validation
    validateForm(formId) {
        const form = document.getElementById(formId);
        if (!form) return false;

        const requiredFields = form.querySelectorAll('[required]');
        let isValid = true;

        requiredFields.forEach(field => {
            if (!field.value.trim()) {
                isValid = false;
                field.style.borderColor = 'var(--danger-color)';

                // Add error message
                let errorMsg = field.parentElement.querySelector('.error-message');
                if (!errorMsg) {
                    errorMsg = document.createElement('div');
                    errorMsg.className = 'error-message';
                    errorMsg.style.cssText = 'color: var(--danger-color); font-size: 0.75rem; margin-top: 0.25rem;';
                    field.parentElement.appendChild(errorMsg);
                }
                errorMsg.textContent = 'This field is required';
            } else {
                field.style.borderColor = '';
                const errorMsg = field.parentElement.querySelector('.error-message');
                if (errorMsg) errorMsg.remove();
            }
        });

        return isValid;
    }

    // Debounce function
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Toggle Sidebar
    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('collapsed');

        // Save preference
        const isCollapsed = sidebar.classList.contains('collapsed');
        localStorage.setItem('sidebar_collapsed', isCollapsed);
    }

    // Initialize sidebar state
    initSidebar() {
        const sidebar = document.getElementById('sidebar');
        const isCollapsed = localStorage.getItem('sidebar_collapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
        }
    }
}

// Global instance
const ui = new UIManager();

// Close modal on overlay click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        ui.closeModal();
    }
});

// Close modal on Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        ui.closeModal();
    }
});
