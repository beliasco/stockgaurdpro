/**
 * StockGuardPro Main Application
 * Entry point and router - Updated with AI & WhatsApp
 */

class StockGuardProApp {
    constructor() {
        this.currentPage = 'dashboard';
        this.socket = null;
    }

    async init() {
        const hasSession = auth.init();

        setTimeout(() => {
            document.getElementById('loading-screen').classList.add('hidden');

            if (hasSession) {
                this.showDashboard();
                this.initSocket();
            } else {
                this.showLogin();
            }
        }, 1500);

        this.setupEventListeners();
        ui.initSidebar();
    }

    setupEventListeners() {
        document.getElementById('company-login-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleCompanyLogin();
        });

        document.getElementById('user-login-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleUserLogin();
        });

        document.getElementById('register-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        document.getElementById('back-to-company')?.addEventListener('click', () => {
            document.getElementById('user-login-step').classList.add('hidden');
            document.getElementById('company-login-step').classList.remove('hidden');
        });

        document.getElementById('show-register')?.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('company-login-step').classList.add('hidden');
            document.getElementById('register-step').classList.remove('hidden');
        });

        document.getElementById('back-to-login')?.addEventListener('click', () => {
            document.getElementById('register-step').classList.add('hidden');
            document.getElementById('company-login-step').classList.remove('hidden');
        });

        document.querySelectorAll('.role-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                if (page) {
                    this.navigateTo(page);
                }
            });
        });

        document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
            ui.toggleSidebar();
        });

        document.getElementById('logout-btn')?.addEventListener('click', () => {
            auth.logout();
        });
    }

    async handleCompanyLogin() {
        const name = document.getElementById('company-name').value;
        const password = document.getElementById('company-password').value;

        const result = await auth.companyLogin(name, password);

        if (result.success) {
            document.getElementById('company-login-step').classList.add('hidden');
            document.getElementById('user-login-step').classList.remove('hidden');
            document.querySelector('#selected-company-display span').textContent = result.company.name;
        } else {
            ui.showToast('error', 'Login Failed', result.error);
        }
    }

    async handleUserLogin() {
        const email = document.getElementById('user-email').value;
        const password = document.getElementById('user-password').value;
        const role = document.querySelector('.role-btn.active')?.dataset.role || 'employee';

        const result = await auth.userLogin(email, password, role);

        if (result.success) {
            this.showDashboard();
            this.initSocket();
        } else {
            ui.showToast('error', 'Login Failed', result.error);
        }
    }

    async handleRegister() {
        const data = {
            name: document.getElementById('reg-company-name').value,
            email: document.getElementById('reg-email').value,
            phone: document.getElementById('reg-phone').value,
            password: document.getElementById('reg-password').value,
            address: {
                street: document.getElementById('reg-address').value
            }
        };

        const result = await auth.registerCompany(data);

        if (result.success) {
            ui.showToast('success', 'Registration Successful', 'Your company has been registered.');
            this.showDashboard();
            this.initSocket();
        } else {
            ui.showToast('error', 'Registration Failed', result.error);
        }
    }

    showLogin() {
        document.getElementById('login-screen').classList.remove('hidden');
        document.getElementById('main-dashboard').classList.add('hidden');
    }

    showDashboard() {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-dashboard').classList.remove('hidden');

        if (auth.user) {
            document.getElementById('sidebar-user-name').textContent = 
                `${auth.user.firstName} ${auth.user.lastName}`;
            document.getElementById('sidebar-user-role').textContent = 
                auth.user.role === 'employer' ? 'Employer' : auth.user.employeeFunction;
        }

        if (auth.company) {
            document.getElementById('company-name-display').textContent = auth.company.name;
        }

        this.setupNavigation();
        this.navigateTo('dashboard');
    }

    setupNavigation() {
        if (!auth.user) return;

        const { role, employeeFunction } = auth.user;

        const stockNav = document.getElementById('stock-nav');
        const hrNav = document.getElementById('hr-nav');
        const adminNav = document.getElementById('admin-nav');
        const communicationNav = document.getElementById('communication-nav');
        const aiNav = document.getElementById('ai-nav');

        if (role === 'employer') {
            stockNav?.classList.remove('hidden');
            hrNav?.classList.remove('hidden');
            adminNav?.classList.remove('hidden');
            communicationNav?.classList.remove('hidden');
            aiNav?.classList.remove('hidden');
        } else {
            stockNav?.classList.remove('hidden');
            hrNav?.classList.remove('hidden');
            communicationNav?.classList.remove('hidden');
            aiNav?.classList.remove('hidden');
            adminNav?.classList.add('hidden');

            const inventoryLink = document.querySelector('[data-page="inventory"]');
            const withdrawalsLink = document.querySelector('[data-page="withdrawals"]');
            const receiptsLink = document.querySelector('[data-page="receipts"]');
            const employeesLink = document.querySelector('[data-page="employees"]');

            if (!['stock', 'manager', 'accounting', 'seller', 'buyer'].includes(employeeFunction)) {
                inventoryLink?.parentElement.classList.add('hidden');
            }

            if (!['stock', 'manager', 'sales_receipt', 'seller'].includes(employeeFunction)) {
                withdrawalsLink?.parentElement.classList.add('hidden');
                receiptsLink?.parentElement.classList.add('hidden');
            }

            if (employeeFunction !== 'manager') {
                employeesLink?.parentElement.classList.add('hidden');
            }
        }
    }

    navigateTo(page) {
        if (!auth.canAccess(page) && page !== 'ai') {
            ui.showToast('warning', 'Access Denied', 'You do not have permission to access this page.');
            return;
        }

        this.currentPage = page;

        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.dataset.page === page) {
                link.classList.add('active');
            }
        });

        const titles = {
            'dashboard': 'Dashboard',
            'ai': 'AI Assistant',
            'inventory': 'Inventory Management',
            'withdrawals': 'Withdrawal Requests',
            'receipts': 'Sales Receipts',
            'low-stock': 'Low Stock Alerts',
            'attendance': 'Attendance Tracking',
            'salary': 'Salary Management',
            'employees': 'Employee Management',
            'messages': 'Messages',
            'audit': 'Audit Trail',
            'settings': 'Settings'
        };
        document.getElementById('page-title').textContent = titles[page] || page;

        const pageContent = document.getElementById('page-content');
        pageContent.innerHTML = '<div class="text-center p-5"><div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div><p class="text-muted">Loading...</p></div>';

        switch(page) {
            case 'dashboard':
                if (auth.user?.role === 'employee') {
                    pageDashboard.renderEmployeeDashboard(pageContent);
                } else {
                    pageDashboard.render(pageContent);
                }
                break;
            case 'ai':
                pageAI.render(pageContent);
                break;
            case 'inventory':
                pageInventory.render(pageContent);
                break;
            case 'withdrawals':
                pageWithdrawals.render(pageContent);
                break;
            case 'receipts':
                pageReceipts.render(pageContent);
                break;
            case 'low-stock':
                pageInventory.renderLowStock(pageContent);
                break;
            case 'attendance':
                pageAttendance.render(pageContent);
                break;
            case 'salary':
                if (auth.user?.role === 'employee') {
                    pageSalary.renderEmployeeSalary(pageContent);
                } else {
                    pageSalary.render(pageContent);
                }
                break;
            case 'employees':
                pageEmployees.render(pageContent);
                break;
            case 'messages':
                pageMessages.render(pageContent);
                break;
            case 'audit':
                pageAudit.render(pageContent);
                break;
            case 'settings':
                this.renderSettings(pageContent);
                break;
            default:
                pageContent.innerHTML = '<div class="text-center p-5"><h3>Page Not Found</h3></div>';
        }
    }

    initSocket() {
        if (!auth.token || !auth.company) return;

        try {
            this.socket = io(CONFIG.SOCKET_URL, {
                auth: { token: auth.token }
            });

            this.socket.emit('join-company', auth.company.id);

            this.socket.on('new_withdrawal', (data) => {
                ui.showToast('info', 'New Withdrawal', `Request ${data.withdrawalId} from ${data.storeLocation}`);
                this.updateBadge('notif-badge', 1);
            });

            this.socket.on('withdrawal_approved', (data) => {
                ui.showToast('success', 'Withdrawal Approved', `Request ${data.withdrawalId} approved by ${data.approvedBy}`);
            });

            this.socket.on('withdrawal_dispatched', (data) => {
                ui.showToast('info', 'Withdrawal Dispatched', `Request ${data.withdrawalId} confirmed by stockhouse`);
            });

            this.socket.on('new_message', (data) => {
                if (data.recipient === auth.user?.id) {
                    ui.showToast('info', 'New Message', `From ${data.sender}: ${data.subject}`);
                    this.updateBadge('msg-badge', 1);
                }
            });

            this.socket.on('message_response', (data) => {
                if (data.responder !== auth.user?.fullName) {
                    ui.showToast('info', 'Message Response', `Response to ${data.subject}`);
                }
            });
        } catch (error) {
            console.error('Socket initialization failed:', error);
        }
    }

    updateBadge(badgeId, increment = 1) {
        const badge = document.getElementById(badgeId);
        if (badge) {
            const current = parseInt(badge.textContent) || 0;
            badge.textContent = current + increment;
            badge.classList.remove('hidden');
        }
    }

    renderSettings(container) {
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <h3><i class="fas fa-cog"></i> Company Settings</h3>
                </div>
                <div class="card-body">
                    <div class="grid-2">
                        <div class="card">
                            <div class="card-header">
                                <h4><i class="fas fa-robot"></i> AI Configuration</h4>
                            </div>
                            <div class="card-body">
                                <p class="text-sm text-secondary">AI Assistant is ${process.env.OPENAI_API_KEY ? 'Enabled' : 'Disabled'}</p>
                                <p class="text-sm text-secondary mt-2">Model: GPT-4o</p>
                            </div>
                        </div>
                        <div class="card">
                            <div class="card-header">
                                <h4><i class="fab fa-whatsapp"></i> WhatsApp Integration</h4>
                            </div>
                            <div class="card-body">
                                <p class="text-sm text-secondary">WhatsApp Business API</p>
                                <p class="text-sm text-secondary mt-2">Auto-send receipts: Enabled</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new StockGuardProApp();
    window.app.init();
});
