/**
 * StockGuardPro Messages Page
 * Private employee-employer communication
 */

class MessagesPage {
    constructor() {
        this.messages = [];
        this.currentPage = 1;
        this.totalPages = 1;
        this.activeTab = 'inbox';
    }

    async render(container) {
        container.innerHTML = `
            <div class="messages-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-envelope"></i> Messages</h3>
                        <button class="btn btn-primary" onclick="pageMessages.showComposeModal()">
                            <i class="fas fa-pen"></i> New Message
                        </button>
                    </div>
                    <div class="card-body">
                        <!-- Tabs -->
                        <div class="flex gap-2 mb-4 border-bottom">
                            <button class="btn btn-text ${this.activeTab === 'inbox' ? 'text-primary font-bold' : ''}" 
                                    onclick="pageMessages.switchTab('inbox')">
                                <i class="fas fa-inbox"></i> Inbox
                                <span class="badge" id="inbox-badge">0</span>
                            </button>
                            <button class="btn btn-text ${this.activeTab === 'sent' ? 'text-primary font-bold' : ''}" 
                                    onclick="pageMessages.switchTab('sent')">
                                <i class="fas fa-paper-plane"></i> Sent
                            </button>
                        </div>

                        <div id="messages-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading messages...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadMessages();
    }

    async loadMessages() {
        try {
            let response;
            if (this.activeTab === 'inbox') {
                response = await api.getInbox({ page: this.currentPage, limit: 20 });
            } else {
                response = await api.getSentMessages({ page: this.currentPage, limit: 20 });
            }

            this.messages = response.messages;
            this.totalPages = response.pages;

            // Update badge
            const badge = document.getElementById('inbox-badge');
            if (badge && response.unreadCount !== undefined) {
                badge.textContent = response.unreadCount;
                badge.style.display = response.unreadCount > 0 ? 'inline' : 'none';
            }

            this.renderTable();
        } catch (error) {
            document.getElementById('messages-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load messages: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('messages-table-container');

        if (this.messages.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-envelope-open fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No messages in ${this.activeTab}</p>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'subject', label: 'Subject', format: (v, row) => `
                <div class="flex items-center gap-2">
                    ${row.status === 'unread' && this.activeTab === 'inbox' ? '<span class="w-2 h-2 bg-primary rounded-full"></span>' : ''}
                    <span class="${row.status === 'unread' && this.activeTab === 'inbox' ? 'font-bold' : ''}">${v}</span>
                </div>
            `},
            { key: 'type', label: 'Type', format: (v) => `<span class="text-xs uppercase">${v.replace('_', ' ')}</span>` },
            { key: this.activeTab === 'inbox' ? 'senderName' : 'recipientName', label: this.activeTab === 'inbox' ? 'From' : 'To' },
            { key: 'priority', label: 'Priority', format: (v) => `
                <span class="text-xs ${v === 'urgent' ? 'text-danger font-bold' : v === 'high' ? 'text-warning' : 'text-muted'}">${v}</span>
            `},
            { key: 'status', label: 'Status', format: (v) => ui.statusBadge(v) },
            { key: 'createdAt', label: 'Date', format: (v) => ui.formatDate(v) }
        ];

        const actions = [
            { icon: 'fa-eye', title: 'View', class: 'text-primary', handler: 'pageMessages.showMessageDetail' },
            { icon: 'fa-reply', title: 'Reply', class: 'text-success', handler: 'pageMessages.showReplyModal' },
            { icon: 'fa-check', title: 'Resolve', class: 'text-info',
              condition: (row) => row.status !== 'resolved' && auth.user.role === 'employer',
              handler: 'pageMessages.showResolveModal' }
        ];

        container.innerHTML = ui.generateTable(headers, this.messages, { actions });

        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageMessages.goToPage');
        }
    }

    switchTab(tab) {
        this.activeTab = tab;
        this.currentPage = 1;
        this.render(document.getElementById('page-content'));
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadMessages();
    }

    showComposeModal() {
        const content = `
            <form id="compose-form">
                <div class="form-group">
                    <label>Recipient *</label>
                    <select id="msg-recipient" required>
                        <option value="">Select Recipient</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Type *</label>
                    <select id="msg-type" required>
                        <option value="general">General</option>
                        <option value="complaint">Complaint</option>
                        <option value="request">Request</option>
                        <option value="urgent">Urgent</option>
                        <option value="salary_dispute">Salary Dispute</option>
                        <option value="leave_request">Leave Request</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Subject *</label>
                    <input type="text" id="msg-subject" required maxlength="200">
                </div>
                <div class="form-group">
                    <label>Priority</label>
                    <select id="msg-priority">
                        <option value="low">Low</option>
                        <option value="normal" selected>Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Message *</label>
                    <textarea id="msg-body" required rows="4" maxlength="5000"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageMessages.sendMessage()">
                <i class="fas fa-paper-plane"></i> Send
            </button>
        `;

        ui.showModal('New Message', content, footer);
        this.loadRecipients();
    }

    async loadRecipients() {
        try {
            const response = await api.getUsers();
            const users = response.users || [];

            const select = document.getElementById('msg-recipient');
            if (select) {
                select.innerHTML = '<option value="">Select Recipient</option>' + 
                    users.map(u => `<option value="${u._id}">${u.firstName} ${u.lastName} (${u.role})</option>`).join('');
            }
        } catch (error) {
            console.error('Failed to load recipients:', error);
        }
    }

    async sendMessage() {
        const recipientId = document.getElementById('msg-recipient').value;
        const type = document.getElementById('msg-type').value;
        const subject = document.getElementById('msg-subject').value;
        const priority = document.getElementById('msg-priority').value;
        const message = document.getElementById('msg-body').value;

        if (!recipientId || !subject || !message) {
            ui.showToast('warning', 'Validation', 'Please fill all required fields');
            return;
        }

        try {
            await api.sendMessage({
                recipientId,
                type,
                subject,
                priority,
                message
            });
            ui.closeModal();
            ui.showToast('success', 'Sent', 'Message sent successfully');
            this.loadMessages();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    async showMessageDetail(index) {
        const message = this.messages[index];
        if (!message) return;

        try {
            const response = await api.getMessage(message._id);
            const msg = response.message;
            const thread = response.thread || [];

            const responsesHtml = msg.responses?.map(r => `
                <div class="p-3 mb-2 rounded ${r.isInternal ? 'bg-warning-light' : 'bg-primary-light'}" 
                     style="background: ${r.isInternal ? 'var(--warning-light)' : 'var(--primary-light)'};">
                    <div class="flex justify-between mb-1">
                        <span class="font-semibold text-sm">${r.responderName}</span>
                        <span class="text-xs text-muted">${ui.formatDate(r.timestamp, 'long')}</span>
                    </div>
                    <p class="text-sm">${r.message}</p>
                </div>
            `).join('') || '<p class="text-muted text-sm">No responses yet</p>';

            const content = `
                <div class="message-detail">
                    <div class="mb-4">
                        <div class="flex justify-between items-start mb-2">
                            <div>
                                <h4 class="font-bold">${msg.subject}</h4>
                                <p class="text-sm text-muted">
                                    From: ${msg.senderName} | To: ${msg.recipientName} | 
                                    ${ui.formatDate(msg.createdAt, 'long')}
                                </p>
                            </div>
                            <div>${ui.statusBadge(msg.status)} ${msg.priority !== 'normal' ? `<span class="text-xs text-${msg.priority === 'urgent' ? 'danger' : 'warning'}">(${msg.priority})</span>` : ''}</div>
                        </div>
                        <div class="p-3 rounded" style="background: var(--bg-primary);">
                            <p class="text-sm">${msg.message}</p>
                        </div>
                    </div>

                    <h4 class="mb-3">Responses</h4>
                    ${responsesHtml}

                    ${msg.status !== 'resolved' && msg.status !== 'closed' ? `
                        <div class="mt-4">
                            <h4 class="mb-2">Reply</h4>
                            <textarea id="reply-message" rows="3" class="w-full" placeholder="Type your response..."></textarea>
                            <button class="btn btn-primary mt-2" onclick="pageMessages.sendReply('${msg._id}')">
                                <i class="fas fa-reply"></i> Send Reply
                            </button>
                        </div>
                    ` : ''}
                </div>
            `;

            ui.showModal(msg.subject, content);
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    async sendReply(messageId) {
        const message = document.getElementById('reply-message').value;
        if (!message.trim()) {
            ui.showToast('warning', 'Validation', 'Please enter a response');
            return;
        }

        try {
            await api.respondToMessage(messageId, { message });
            ui.closeModal();
            ui.showToast('success', 'Sent', 'Reply sent successfully');
            this.loadMessages();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showReplyModal(index) {
        const message = this.messages[index];
        if (!message) return;

        const content = `
            <form id="reply-form">
                <input type="hidden" id="reply-msg-id" value="${message._id}">
                <p class="mb-3">Reply to: <strong>${message.subject}</strong></p>
                <div class="form-group">
                    <label>Message *</label>
                    <textarea id="reply-body" required rows="4"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageMessages.submitReply()">
                <i class="fas fa-reply"></i> Send Reply
            </button>
        `;

        ui.showModal('Reply to Message', content, footer);
    }

    async submitReply() {
        const messageId = document.getElementById('reply-msg-id').value;
        const message = document.getElementById('reply-body').value;

        if (!message.trim()) {
            ui.showToast('warning', 'Validation', 'Please enter a response');
            return;
        }

        try {
            await api.respondToMessage(messageId, { message });
            ui.closeModal();
            ui.showToast('success', 'Sent', 'Reply sent successfully');
            this.loadMessages();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showResolveModal(index) {
        const message = this.messages[index];
        if (!message) return;

        const content = `
            <form id="resolve-form">
                <input type="hidden" id="resolve-msg-id" value="${message._id}">
                <p class="mb-3">Resolve message: <strong>${message.subject}</strong></p>
                <div class="form-group">
                    <label>Resolution *</label>
                    <textarea id="resolve-resolution" required rows="2" placeholder="How was this resolved?"></textarea>
                </div>
                <div class="form-group">
                    <label>Action Taken</label>
                    <textarea id="resolve-action" rows="2" placeholder="What action was taken?"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-success" onclick="pageMessages.resolveMessage()">
                <i class="fas fa-check"></i> Resolve
            </button>
        `;

        ui.showModal('Resolve Message', content, footer);
    }

    async resolveMessage() {
        const messageId = document.getElementById('resolve-msg-id').value;
        const resolution = document.getElementById('resolve-resolution').value;
        const actionTaken = document.getElementById('resolve-action').value;

        if (!resolution) {
            ui.showToast('warning', 'Validation', 'Please provide a resolution');
            return;
        }

        try {
            await api.resolveMessage(messageId, { resolution, actionTaken });
            ui.closeModal();
            ui.showToast('success', 'Resolved', 'Message resolved successfully');
            this.loadMessages();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }
}

const pageMessages = new MessagesPage();
