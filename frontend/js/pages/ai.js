/**
 * StockGuardPro AI Page
 * Full AI dashboard for Employer
 * AI Stock Assistant for Employees (check stock & input stock)
 */

class AIPage {
    constructor() {
        this.chatHistory = [];
    }

    async render(container) {
        if (auth.user?.role === 'employer') {
            await this.renderEmployerAI(container);
        } else {
            await this.renderEmployeeAI(container);
        }
    }

    // ============== EMPLOYER AI DASHBOARD ==============
    async renderEmployerAI(container) {
        container.innerHTML = `
            <div class="ai-page">
                <!-- AI Header -->
                <div class="card mb-4">
                    <div class="card-body">
                        <div class="flex items-center gap-3">
                            <div class="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                                <i class="fas fa-robot text-white text-xl"></i>
                            </div>
                            <div>
                                <h3 class="font-bold">StockGuardPro AI</h3>
                                <p class="text-sm text-secondary">Business Intelligence & Predictive Analytics</p>
                            </div>
                            <div class="ml-auto">
                                <span class="status-badge completed">
                                    <i class="fas fa-circle text-xs"></i> Online
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- AI Insights Cards -->
                <div id="ai-insights-container">
                    <div class="text-center p-5">
                        <div class="loading-spinner" style="width: 40px; height: 40px; margin: 0 auto 1rem;"></div>
                        <p class="text-muted">AI is analyzing your business data...</p>
                    </div>
                </div>

                <!-- AI Tools Grid -->
                <div class="grid-3 mt-4">
                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-brain"></i> AI Insights</h4>
                        </div>
                        <div class="card-body">
                            <p class="text-sm text-secondary mb-3">AI-generated business intelligence</p>
                            <button class="btn btn-primary w-full" onclick="pageAI.generateInsights()">
                                <i class="fas fa-sync"></i> Generate Insights
                            </button>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-chart-line"></i> Predictions</h4>
                        </div>
                        <div class="card-body">
                            <p class="text-sm text-secondary mb-3">Predict inventory needs for next month</p>
                            <button class="btn btn-primary w-full" onclick="pageAI.showPredictions()">
                                <i class="fas fa-magic"></i> View Predictions
                            </button>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-file-alt"></i> AI Reports</h4>
                        </div>
                        <div class="card-body">
                            <p class="text-sm text-secondary mb-3">Generate automated business reports</p>
                            <button class="btn btn-primary w-full" onclick="pageAI.showReportModal()">
                                <i class="fas fa-file-export"></i> Generate Report
                            </button>
                        </div>
                    </div>
                </div>

                <!-- AI Chat Interface -->
                <div class="card mt-4">
                    <div class="card-header">
                        <h4><i class="fas fa-comments"></i> AI Assistant Chat</h4>
                    </div>
                    <div class="card-body">
                        <div id="ai-chat-messages" class="mb-4" style="max-height: 300px; overflow-y: auto; background: var(--bg-primary); border-radius: var(--radius-md); padding: 1rem;">
                            <div class="flex gap-3 mb-3">
                                <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                                    <i class="fas fa-robot text-white text-sm"></i>
                                </div>
                                <div class="p-3 rounded-lg" style="background: var(--primary-light);">
                                    <p class="text-sm">Hello! I'm your StockGuardPro AI assistant. I can help you with:</p>
                                    <ul class="text-sm mt-2 ml-4">
                                        <li>Business insights and analytics</li>
                                        <li>Inventory predictions</li>
                                        <li>Report generation</li>
                                        <li>Answering questions about your data</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                        <div class="flex gap-2">
                            <input type="text" id="ai-chat-input" class="flex-1" placeholder="Ask me anything about your business..." 
                                   onkeypress="if(event.key==='Enter') pageAI.sendChatMessage()">
                            <button class="btn btn-primary" onclick="pageAI.sendChatMessage()">
                                <i class="fas fa-paper-plane"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Auto-load insights
        this.generateInsights();
    }

    // ============== EMPLOYEE AI ASSISTANT ==============
    async renderEmployeeAI(container) {
        container.innerHTML = `
            <div class="ai-page">
                <!-- Employee AI Header -->
                <div class="card mb-4">
                    <div class="card-body">
                        <div class="flex items-center gap-3">
                            <div class="w-12 h-12 rounded-full bg-success flex items-center justify-center">
                                <i class="fas fa-robot text-white text-xl"></i>
                            </div>
                            <div>
                                <h3 class="font-bold">AI Stock Assistant</h3>
                                <p class="text-sm text-secondary">Check stock & Input items with AI help</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Quick Actions -->
                <div class="grid-2 mb-4">
                    <div class="card">
                        <div class="card-body text-center p-5">
                            <i class="fas fa-search fa-3x text-primary mb-3"></i>
                            <h4>Check Stock</h4>
                            <p class="text-sm text-secondary mb-3">Ask AI about any item's stock level</p>
                            <button class="btn btn-primary" onclick="pageAI.showStockCheck()">
                                <i class="fas fa-search"></i> Ask AI
                            </button>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-body text-center p-5">
                            <i class="fas fa-plus-circle fa-3x text-success mb-3"></i>
                            <h4>Input Stock</h4>
                            <p class="text-sm text-secondary mb-3">AI helps you add items correctly</p>
                            <button class="btn btn-success" onclick="pageAI.showAIStockInput()">
                                <i class="fas fa-plus"></i> Add with AI
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Voice Command -->
                <div class="card mb-4">
                    <div class="card-body">
                        <div class="text-center">
                            <button class="btn btn-lg btn-primary" style="width: 80px; height: 80px; border-radius: 50%;" onclick="pageAI.startVoiceCommand()">
                                <i class="fas fa-microphone fa-2x"></i>
                            </button>
                            <p class="mt-2 text-sm text-secondary">Tap and speak to AI</p>
                            <p class="text-xs text-muted">Try: "How many iPhones do we have?" or "Add 50 bags of rice"</p>
                        </div>
                        <div id="voice-status" class="text-center mt-3 hidden">
                            <p class="text-sm text-primary"><i class="fas fa-circle text-danger fa-xs"></i> Listening...</p>
                        </div>
                    </div>
                </div>

                <!-- AI Chat for Employees -->
                <div class="card">
                    <div class="card-header">
                        <h4><i class="fas fa-comments"></i> Chat with AI</h4>
                    </div>
                    <div class="card-body">
                        <div id="employee-ai-chat" class="mb-4" style="max-height: 250px; overflow-y: auto; background: var(--bg-primary); border-radius: var(--radius-md); padding: 1rem;">
                            <div class="flex gap-3 mb-3">
                                <div class="w-8 h-8 rounded-full bg-success flex items-center justify-center flex-shrink-0">
                                    <i class="fas fa-robot text-white text-sm"></i>
                                </div>
                                <div class="p-3 rounded-lg" style="background: var(--success-light);">
                                    <p class="text-sm">Hi! I'm your AI Stock Assistant. I can help you:</p>
                                    <ul class="text-sm mt-2 ml-4">
                                        <li>Check stock levels ("How many [item] do we have?")</li>
                                        <li>Find item locations</li>
                                        <li>Help add new stock items</li>
                                        <li>Check if items are running low</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                        <div class="flex gap-2">
                            <input type="text" id="employee-ai-input" class="flex-1" placeholder="Ask about stock..." 
                                   onkeypress="if(event.key==='Enter') pageAI.sendEmployeeChat()">
                            <button class="btn btn-success" onclick="pageAI.sendEmployeeChat()">
                                <i class="fas fa-paper-plane"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ============== AI FUNCTIONS ==============

    async generateInsights() {
        const container = document.getElementById('ai-insights-container');
        container.innerHTML = `
            <div class="text-center p-5">
                <div class="loading-spinner" style="width: 40px; height: 40px; margin: 0 auto 1rem;"></div>
                <p class="text-muted">AI is analyzing your business data...</p>
            </div>
        `;

        try {
            // Get dashboard data for AI analysis
            const dashboardData = await api.getDashboardOverview();
            const companyData = dashboardData.overview;

            const response = await fetch(`${CONFIG.API_BASE_URL}/ai/insights`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({ companyData })
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.message);

            const insights = data.insights;

            container.innerHTML = `
                <div class="grid-2">
                    <!-- Key Insights -->
                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-lightbulb text-warning"></i> Key Insights</h4>
                        </div>
                        <div class="card-body">
                            <ul class="space-y-2">
                                ${insights.insights?.map(i => `<li class="text-sm flex items-start gap-2"><i class="fas fa-check-circle text-success mt-1"></i> ${i}</li>`).join('') || '<li class="text-sm text-muted">No insights available</li>'}
                            </ul>
                        </div>
                    </div>

                    <!-- Risk Alerts -->
                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-exclamation-triangle text-danger"></i> Risk Alerts</h4>
                        </div>
                        <div class="card-body">
                            <ul class="space-y-2">
                                ${insights.risks?.map(r => `<li class="text-sm flex items-start gap-2"><i class="fas fa-exclamation-circle text-danger mt-1"></i> ${r}</li>`).join('') || '<li class="text-sm text-success"><i class="fas fa-check-circle"></i> No immediate risks detected</li>'}
                            </ul>
                        </div>
                    </div>

                    <!-- Recommendations -->
                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-thumbs-up text-primary"></i> Recommendations</h4>
                        </div>
                        <div class="card-body">
                            <ul class="space-y-2">
                                ${insights.recommendations?.map(r => `<li class="text-sm flex items-start gap-2"><i class="fas fa-star text-warning mt-1"></i> ${r}</li>`).join('') || '<li class="text-sm text-muted">No recommendations</li>'}
                            </ul>
                        </div>
                    </div>

                    <!-- Predictions -->
                    <div class="card">
                        <div class="card-header">
                            <h4><i class="fas fa-crystal-ball text-info"></i> Predictions</h4>
                        </div>
                        <div class="card-body">
                            <ul class="space-y-2">
                                ${insights.predictions?.map(p => `<li class="text-sm flex items-start gap-2"><i class="fas fa-arrow-trend-up text-info mt-1"></i> ${p}</li>`).join('') || '<li class="text-sm text-muted">No predictions available</li>'}
                            </ul>
                        </div>
                    </div>
                </div>

                <!-- Action Items -->
                <div class="card mt-4">
                    <div class="card-header">
                        <h4><i class="fas fa-tasks"></i> Priority Action Items</h4>
                    </div>
                    <div class="card-body">
                        <div class="table-container">
                            <table>
                                <thead>
                                    <tr><th>Priority</th><th>Action</th><th>Deadline</th></tr>
                                </thead>
                                <tbody>
                                    ${insights.actionItems?.map(item => `
                                        <tr>
                                            <td>${this.getPriorityBadge(item.priority)}</td>
                                            <td>${item.action}</td>
                                            <td>${item.deadline}</td>
                                        </tr>
                                    `).join('') || '<tr><td colspan="3" class="text-muted">No action items</td></tr>'}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        } catch (error) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-warning mb-2"></i>
                    <p class="text-muted">AI insights temporarily unavailable</p>
                    <p class="text-sm text-secondary">${error.message}</p>
                </div>
            `;
        }
    }

    getPriorityBadge(priority) {
        const colors = { high: 'danger', medium: 'warning', low: 'success' };
        return `<span class="status-badge ${colors[priority] || 'info'}">${priority.toUpperCase()}</span>`;
    }

    async showPredictions() {
        try {
            // Get historical inventory data
            const inventoryResponse = await api.getInventory({ limit: 1000 });
            const historicalData = inventoryResponse.items.map(item => ({
                name: item.name,
                currentStock: item.quantity,
                monthlyUsage: Math.floor(item.quantity * 0.3), // Simulated
                category: item.category
            }));

            const response = await fetch(`${CONFIG.API_BASE_URL}/ai/predict`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({ historicalData })
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.message);

            const predictions = data.predictions;

            const content = `
                <div class="predictions">
                    <h4 class="mb-3">Inventory Predictions for Next Month</h4>
                    <div class="table-container">
                        <table>
                            <thead>
                                <tr><th>Item</th><th>Current</th><th>Predicted Need</th><th>Recommended Order</th><th>Urgency</th></tr>
                            </thead>
                            <tbody>
                                ${predictions.predictions?.map(p => `
                                    <tr>
                                        <td>${p.itemName}</td>
                                        <td>${p.currentStock}</td>
                                        <td>${p.predictedNeed}</td>
                                        <td class="font-bold text-primary">${p.recommendedOrder}</td>
                                        <td>${this.getPriorityBadge(p.urgency)}</td>
                                    </tr>
                                `).join('') || '<tr><td colspan="5" class="text-muted">No predictions available</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                    <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                        <p class="text-sm"><strong>Cash Flow Impact:</strong> ${ui.formatCurrency(predictions.cashFlowImpact || 0)}</p>
                    </div>
                </div>
            `;

            ui.showModal('AI Predictions', content);
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showReportModal() {
        const content = `
            <form id="ai-report-form">
                <div class="form-group">
                    <label>Report Type</label>
                    <select id="report-type">
                        <option value="inventory">Inventory Report</option>
                        <option value="sales">Sales Report</option>
                        <option value="attendance">Attendance Report</option>
                        <option value="financial">Financial Report</option>
                        <option value="comprehensive">Comprehensive Business Report</option>
                    </select>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Period</label>
                        <select id="report-period">
                            <option value="last_7_days">Last 7 Days</option>
                            <option value="last_30_days">Last 30 Days</option>
                            <option value="this_month">This Month</option>
                            <option value="last_month">Last Month</option>
                            <option value="this_quarter">This Quarter</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Format</label>
                        <select id="report-format">
                            <option value="text">Plain Text</option>
                            <option value="structured">Structured with Sections</option>
                        </select>
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageAI.generateAIReport()">
                <i class="fas fa-file-export"></i> Generate
            </button>
        `;

        ui.showModal('Generate AI Report', content, footer);
    }

    async generateAIReport() {
        const reportType = document.getElementById('report-type').value;
        const period = document.getElementById('report-period').value;

        try {
            // Get relevant data based on report type
            let data = {};
            if (reportType === 'inventory' || reportType === 'comprehensive') {
                const inv = await api.getInventory({ limit: 1000 });
                data.inventory = inv.items;
            }
            if (reportType === 'sales' || reportType === 'comprehensive') {
                const receipts = await api.getReceipts({ limit: 1000 });
                data.receipts = receipts.receipts;
            }

            const response = await fetch(`${CONFIG.API_BASE_URL}/ai/report`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({ reportType, data, period })
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.message);

            ui.closeModal();
            ui.showModal(`AI ${reportType.replace('_', ' ').toUpperCase()} Report`, 
                `<div class="p-3" style="white-space: pre-wrap; line-height: 1.6;">${result.report}</div>`);
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    async sendChatMessage() {
        const input = document.getElementById('ai-chat-input');
        const message = input.value.trim();
        if (!message) return;

        this.addChatMessage('user', message);
        input.value = '';

        // Simulate AI response (in production, this would call the AI API)
        setTimeout(() => {
            this.addChatMessage('ai', `I understand you're asking about "${message}". As your AI assistant, I can help analyze this data. Let me process your request...`);
        }, 1000);
    }

    addChatMessage(role, message) {
        const container = document.getElementById('ai-chat-messages');
        const isAI = role === 'ai';

        const html = `
            <div class="flex gap-3 mb-3 ${isAI ? '' : 'flex-row-reverse'}">
                <div class="w-8 h-8 rounded-full ${isAI ? 'bg-primary' : 'bg-secondary'} flex items-center justify-center flex-shrink-0">
                    <i class="fas ${isAI ? 'fa-robot' : 'fa-user'} text-white text-sm"></i>
                </div>
                <div class="p-3 rounded-lg ${isAI ? 'bg-primary-light' : 'bg-secondary-light'}" style="max-width: 80%;">
                    <p class="text-sm">${message}</p>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', html);
        container.scrollTop = container.scrollHeight;
    }

    // ============== EMPLOYEE AI FUNCTIONS ==============

    showStockCheck() {
        const content = `
            <form id="stock-check-form">
                <div class="form-group">
                    <label>What item do you want to check?</label>
                    <input type="text" id="stock-check-query" placeholder="e.g., 'How many iPhones do we have?' or 'Rice stock level'" required>
                </div>
                <div id="stock-check-result" class="mt-3 hidden">
                    <div class="p-3 rounded" style="background: var(--bg-primary);">
                        <div id="stock-check-content"></div>
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Close</button>
            <button class="btn btn-primary" onclick="pageAI.checkStock()">
                <i class="fas fa-search"></i> Check Stock
            </button>
        `;

        ui.showModal('AI Stock Check', content, footer);
    }

    async checkStock() {
        const query = document.getElementById('stock-check-query').value;
        if (!query) return;

        const resultContainer = document.getElementById('stock-check-result');
        const contentDiv = document.getElementById('stock-check-content');

        resultContainer.classList.remove('hidden');
        contentDiv.innerHTML = '<div class="loading-spinner" style="width: 24px; height: 24px;"></div> AI is checking...';

        try {
            const response = await fetch(`${CONFIG.API_BASE_URL}/ai/stock-query`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({ query })
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.message);

            const result = data.result;

            if (result.found) {
                contentDiv.innerHTML = `
                    <div class="text-center">
                        <h4 class="font-bold ${result.status === 'low' || result.status === 'critical' ? 'text-danger' : 'text-success'}">
                            ${result.itemName}
                        </h4>
                        <p class="text-2xl font-bold">${result.quantity} ${result.unit}</p>
                        <p class="text-sm">Location: ${result.location || 'N/A'}</p>
                        <p class="text-sm ${result.status === 'ok' ? 'text-success' : result.status === 'low' ? 'text-warning' : 'text-danger'}">
                            Status: ${result.status.toUpperCase()}
                        </p>
                        <p class="text-sm mt-2">${result.message}</p>
                    </div>
                `;
            } else {
                contentDiv.innerHTML = `
                    <div class="text-center">
                        <i class="fas fa-search fa-2x text-muted mb-2"></i>
                        <p class="text-muted">${result.message}</p>
                        ${result.suggestions?.length ? `
                            <p class="text-sm mt-2">Did you mean:</p>
                            <ul class="text-sm">
                                ${result.suggestions.map(s => `<li>${s}</li>`).join('')}
                            </ul>
                        ` : ''}
                    </div>
                `;
            }
        } catch (error) {
            contentDiv.innerHTML = `<p class="text-danger">Error: ${error.message}</p>`;
        }
    }

    showAIStockInput() {
        const content = `
            <form id="ai-stock-input-form">
                <div class="form-group">
                    <label>Item Name *</label>
                    <input type="text" id="ai-input-name" required onblur="pageAI.validateInput()">
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Item Code</label>
                        <input type="text" id="ai-input-code" placeholder="AI will suggest if empty">
                    </div>
                    <div class="form-group">
                        <label>Category</label>
                        <select id="ai-input-category">
                            <option value="">AI will suggest</option>
                            <option value="electronics">Electronics</option>
                            <option value="clothing">Clothing</option>
                            <option value="food">Food</option>
                            <option value="furniture">Furniture</option>
                            <option value="tools">Tools</option>
                        </select>
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Quantity *</label>
                        <input type="number" id="ai-input-qty" required min="0">
                    </div>
                    <div class="form-group">
                        <label>Unit Cost *</label>
                        <input type="number" id="ai-input-cost" required min="0" step="0.01">
                    </div>
                </div>
                <div id="ai-suggestions" class="hidden mt-3 p-3 rounded" style="background: var(--info-light);">
                    <h5 class="text-sm font-bold text-info mb-2"><i class="fas fa-magic"></i> AI Suggestions</h5>
                    <div id="ai-suggestions-content"></div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-success" onclick="pageAI.submitAIStock()">
                <i class="fas fa-plus"></i> Add Item
            </button>
        `;

        ui.showModal('AI-Assisted Stock Input', content, footer);
    }

    async validateInput() {
        const name = document.getElementById('ai-input-name').value;
        const code = document.getElementById('ai-input-code').value;
        const category = document.getElementById('ai-input-category').value;
        const cost = document.getElementById('ai-input-cost').value;

        if (!name) return;

        const suggestionsDiv = document.getElementById('ai-suggestions');
        const contentDiv = document.getElementById('ai-suggestions-content');

        try {
            const response = await fetch(`${CONFIG.API_BASE_URL}/ai/assist-input`, {
                method: 'POST',
                headers: auth.getAuthHeaders(),
                body: JSON.stringify({
                    inputData: { name, itemCode: code, category, unitCost: cost }
                })
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.message);

            const assistance = data.assistance;

            if (assistance.warnings?.length > 0 || assistance.suggestedCode) {
                suggestionsDiv.classList.remove('hidden');
                contentDiv.innerHTML = `
                    ${assistance.suggestedCode ? `<p class="text-sm"><strong>Suggested Code:</strong> ${assistance.suggestedCode}</p>` : ''}
                    ${assistance.suggestedCategory ? `<p class="text-sm"><strong>Suggested Category:</strong> ${assistance.suggestedCategory}</p>` : ''}
                    ${assistance.suggestedMinStock ? `<p class="text-sm"><strong>Min Stock:</strong> ${assistance.suggestedMinStock}</p>` : ''}
                    ${assistance.suggestedSellingPrice ? `<p class="text-sm"><strong>Suggested Price:</strong> ${ui.formatCurrency(assistance.suggestedSellingPrice)}</p>` : ''}
                    ${assistance.warnings?.length ? `
                        <div class="mt-2">
                            <p class="text-sm text-warning font-bold">Warnings:</p>
                            <ul class="text-sm">
                                ${assistance.warnings.map(w => `<li class="text-warning">${w}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                `;

                // Auto-fill suggestions if fields are empty
                if (!code && assistance.suggestedCode) {
                    document.getElementById('ai-input-code').value = assistance.suggestedCode;
                }
            }
        } catch (error) {
            console.error('AI validation error:', error);
        }
    }

    async submitAIStock() {
        const name = document.getElementById('ai-input-name').value;
        const code = document.getElementById('ai-input-code').value;
        const category = document.getElementById('ai-input-category').value;
        const qty = document.getElementById('ai-input-qty').value;
        const cost = document.getElementById('ai-input-cost').value;

        if (!name || !qty || !cost) {
            ui.showToast('warning', 'Validation', 'Please fill all required fields');
            return;
        }

        try {
            await api.createInventoryItem({
                itemCode: code || name.toUpperCase().replace(/\s/g, '-'),
                name,
                category: category || 'other',
                unit: 'pieces',
                quantity: parseFloat(qty),
                unitCost: parseFloat(cost),
                location: { warehouse: 'Main Warehouse' }
            });
            ui.closeModal();
            ui.showToast('success', 'Success', 'Item added with AI assistance!');
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    startVoiceCommand() {
        const statusDiv = document.getElementById('voice-status');
        statusDiv.classList.remove('hidden');

        // Check if browser supports Speech Recognition
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const recognition = new SpeechRecognition();

            recognition.lang = 'en-NG';
            recognition.continuous = false;
            recognition.interimResults = false;

            recognition.onresult = async (event) => {
                const transcript = event.results[0][0].transcript;
                statusDiv.classList.add('hidden');

                ui.showToast('info', 'Voice Command', `You said: "${transcript}"`);

                // Process voice command
                try {
                    const response = await fetch(`${CONFIG.API_BASE_URL}/ai/voice-command`, {
                        method: 'POST',
                        headers: auth.getAuthHeaders(),
                        body: JSON.stringify({ transcript })
                    });

                    const data = await response.json();

                    if (!response.ok) throw new Error(data.message);

                    const command = data.command;
                    ui.showToast('success', 'AI Response', command.response);

                    // Execute action based on command
                    if (command.action === 'CHECK_STOCK') {
                        this.showStockCheck();
                    } else if (command.action === 'ADD_STOCK') {
                        this.showAIStockInput();
                    }
                } catch (error) {
                    ui.showToast('error', 'Error', error.message);
                }
            };

            recognition.onerror = (event) => {
                statusDiv.classList.add('hidden');
                ui.showToast('error', 'Voice Error', 'Could not understand. Please try again.');
            };

            recognition.start();
        } else {
            statusDiv.classList.add('hidden');
            ui.showToast('warning', 'Not Supported', 'Voice recognition not supported in this browser. Please type your command.');
        }
    }

    async sendEmployeeChat() {
        const input = document.getElementById('employee-ai-input');
        const message = input.value.trim();
        if (!message) return;

        this.addEmployeeChatMessage('user', message);
        input.value = '';

        // If it's a stock query, process it
        if (message.toLowerCase().includes('how many') || 
            message.toLowerCase().includes('stock') ||
            message.toLowerCase().includes('do we have')) {

            try {
                const response = await fetch(`${CONFIG.API_BASE_URL}/ai/stock-query`, {
                    method: 'POST',
                    headers: auth.getAuthHeaders(),
                    body: JSON.stringify({ query: message })
                });

                const data = await response.json();

                if (!response.ok) throw new Error(data.message);

                const result = data.result;

                if (result.found) {
                    this.addEmployeeChatMessage('ai', 
                        `✅ **${result.itemName}**: We have **${result.quantity} ${result.unit}** in stock.\n` +
                        `📍 Location: ${result.location || 'Main Warehouse'}\n` +
                        `📊 Status: ${result.status.toUpperCase()}\n` +
                        `${result.message}`
                    );
                } else {
                    this.addEmployeeChatMessage('ai', 
                        `❌ ${result.message}\n` +
                        (result.suggestions?.length ? `Did you mean: ${result.suggestions.join(', ')}?` : '')
                    );
                }
            } catch (error) {
                this.addEmployeeChatMessage('ai', `Sorry, I couldn't check the stock right now. Error: ${error.message}`);
            }
        } else {
            this.addEmployeeChatMessage('ai', `I can help you check stock levels or find items. Try asking "How many [item] do we have?" or "What's the stock for [item]?"`);
        }
    }

    addEmployeeChatMessage(role, message) {
        const container = document.getElementById('employee-ai-chat');
        const isAI = role === 'ai';

        const html = `
            <div class="flex gap-3 mb-3 ${isAI ? '' : 'flex-row-reverse'}">
                <div class="w-8 h-8 rounded-full ${isAI ? 'bg-success' : 'bg-secondary'} flex items-center justify-center flex-shrink-0">
                    <i class="fas ${isAI ? 'fa-robot' : 'fa-user'} text-white text-sm"></i>
                </div>
                <div class="p-3 rounded-lg ${isAI ? 'bg-success-light' : 'bg-secondary-light'}" style="max-width: 80%;">
                    <p class="text-sm" style="white-space: pre-line;">${message}</p>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', html);
        container.scrollTop = container.scrollHeight;
    }
}

const pageAI = new AIPage();
