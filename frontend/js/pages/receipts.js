/**
 * StockGuardPro Receipts Page
 * Sales receipts with auto-withdrawal generation
 */

class ReceiptsPage {
    constructor() {
        this.receipts = [];
        this.currentPage = 1;
        this.totalPages = 1;
    }

    async render(container) {
        container.innerHTML = `
            <div class="receipts-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-receipt"></i> Sales Receipts</h3>
                        <button class="btn btn-primary" onclick="pageReceipts.showCreateModal()">
                            <i class="fas fa-plus"></i> New Receipt
                        </button>
                    </div>
                    <div class="card-body">
                        <div id="receipts-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading receipts...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadReceipts();
    }

    async loadReceipts() {
        try {
            const response = await api.getReceipts({
                page: this.currentPage,
                limit: 20
            });
            this.receipts = response.receipts;
            this.totalPages = response.pages;
            this.renderTable();
        } catch (error) {
            document.getElementById('receipts-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load receipts: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('receipts-table-container');

        if (this.receipts.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-receipt fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No receipts found</p>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'receiptId', label: 'Receipt ID' },
            { key: 'customer', label: 'Customer', format: (v) => v?.name || 'Walk-in' },
            { key: 'totalAmount', label: 'Total', format: (v) => ui.formatCurrency(v) },
            { key: 'paymentMethod', label: 'Payment', format: (v) => v.charAt(0).toUpperCase() + v.slice(1) },
            { key: 'withdrawalStatus', label: 'Withdrawal', format: (v) => ui.statusBadge(v) },
            { key: 'soldByName', label: 'Sold By' },
            { key: 'createdAt', label: 'Date', format: (v) => ui.formatDate(v) }
        ];

        const actions = [
            { icon: 'fa-eye', title: 'View', class: 'text-primary', handler: 'pageReceipts.showDetailModal' },
            { icon: 'fa-print', title: 'Print', class: 'text-secondary', handler: 'pageReceipts.printReceipt' },
            { icon: 'fa-times', title: 'Cancel', class: 'text-danger',
              condition: (row) => row.status === 'finalized',
              handler: 'pageReceipts.confirmCancel' }
        ];

        container.innerHTML = ui.generateTable(headers, this.receipts, { actions });

        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageReceipts.goToPage');
        }
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadReceipts();
    }

    showCreateModal() {
        const content = `
            <form id="create-receipt-form">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Customer Name</label>
                        <input type="text" id="receipt-customer-name" placeholder="Walk-in Customer">
                    </div>
                    <div class="form-group">
                        <label>Customer Phone</label>
                        <input type="tel" id="receipt-customer-phone">
                    </div>
                </div>
                <div class="form-group">
                    <label>Store Location *</label>
                    <input type="text" id="receipt-store-location" required placeholder="e.g., Main Store">
                </div>
                <div id="receipt-items">
                    <div class="receipt-item-row grid-4 gap-2 mb-2">
                        <div class="form-group">
                            <label>Item</label>
                            <select class="receipt-item-select" onchange="pageReceipts.updateItemPrice(this)">
                                <option value="">Select Item</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Qty</label>
                            <input type="number" class="receipt-item-qty" min="1" value="1" onchange="pageReceipts.calculateTotals()">
                        </div>
                        <div class="form-group">
                            <label>Unit Price</label>
                            <input type="number" class="receipt-item-price" min="0" step="0.01" onchange="pageReceipts.calculateTotals()">
                        </div>
                        <div class="form-group">
                            <label>&nbsp;</label>
                            <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.receipt-item-row').remove(); pageReceipts.calculateTotals()">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="pageReceipts.addItemRow()">
                    <i class="fas fa-plus"></i> Add Item
                </button>

                <div class="grid-2 gap-3 mt-3">
                    <div class="form-group">
                        <label>Payment Method *</label>
                        <select id="receipt-payment-method" required>
                            <option value="cash">Cash</option>
                            <option value="card">Card</option>
                            <option value="bank_transfer">Bank Transfer</option>
                            <option value="mobile_money">Mobile Money</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Stockhouse (for withdrawal)</label>
                        <input type="text" id="receipt-stockhouse-name" placeholder="e.g., Central Warehouse">
                    </div>
                </div>
                <div class="form-group">
                    <label>Stockhouse Location</label>
                    <input type="text" id="receipt-stockhouse-location" placeholder="e.g., Industrial District">
                </div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <div class="flex justify-between mb-2">
                        <span>Subtotal:</span>
                        <span id="receipt-subtotal" class="font-semibold">₦0.00</span>
                    </div>
                    <div class="flex justify-between mb-2">
                        <span>Tax:</span>
                        <span id="receipt-tax">₦0.00</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="font-bold">Total:</span>
                        <span id="receipt-total" class="font-bold text-primary text-lg">₦0.00</span>
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageReceipts.createReceipt()">
                <i class="fas fa-receipt"></i> Generate Receipt
            </button>
        `;

        ui.showModal('Create Sales Receipt', content, footer);
        this.loadItemsForSelect();
    }

    async loadItemsForSelect() {
        try {
            const response = await api.getInventory({ limit: 1000 });
            const items = response.items;

            document.querySelectorAll('.receipt-item-select').forEach(select => {
                select.innerHTML = '<option value="">Select Item</option>' + 
                    items.map(item => `<option value="${item._id}" data-price="${item.sellingPrice || item.unitCost}" data-name="${item.name}" data-code="${item.itemCode}">${item.name} (${item.itemCode}) - ₦${item.sellingPrice || item.unitCost}</option>`).join('');
            });
        } catch (error) {
            console.error('Failed to load items:', error);
        }
    }

    addItemRow() {
        const container = document.getElementById('receipt-items');
        const newRow = document.createElement('div');
        newRow.className = 'receipt-item-row grid-4 gap-2 mb-2';
        newRow.innerHTML = `
            <div class="form-group">
                <label>Item</label>
                <select class="receipt-item-select" onchange="pageReceipts.updateItemPrice(this)">
                    <option value="">Select Item</option>
                </select>
            </div>
            <div class="form-group">
                <label>Qty</label>
                <input type="number" class="receipt-item-qty" min="1" value="1" onchange="pageReceipts.calculateTotals()">
            </div>
            <div class="form-group">
                <label>Unit Price</label>
                <input type="number" class="receipt-item-price" min="0" step="0.01" onchange="pageReceipts.calculateTotals()">
            </div>
            <div class="form-group">
                <label>&nbsp;</label>
                <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.receipt-item-row').remove(); pageReceipts.calculateTotals()">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(newRow);
        this.loadItemsForSelect();
    }

    updateItemPrice(select) {
        const row = select.closest('.receipt-item-row');
        const priceInput = row.querySelector('.receipt-item-price');
        const selectedOption = select.options[select.selectedIndex];
        const price = selectedOption.dataset.price || 0;
        priceInput.value = price;
        this.calculateTotals();
    }

    calculateTotals() {
        let subtotal = 0;
        document.querySelectorAll('.receipt-item-row').forEach(row => {
            const qty = parseFloat(row.querySelector('.receipt-item-qty').value) || 0;
            const price = parseFloat(row.querySelector('.receipt-item-price').value) || 0;
            subtotal += qty * price;
        });

        const tax = subtotal * 0.075; // 7.5% VAT
        const total = subtotal + tax;

        document.getElementById('receipt-subtotal').textContent = ui.formatCurrency(subtotal);
        document.getElementById('receipt-tax').textContent = ui.formatCurrency(tax);
        document.getElementById('receipt-total').textContent = ui.formatCurrency(total);
    }

    async createReceipt() {
        const customerName = document.getElementById('receipt-customer-name').value || 'Walk-in Customer';
        const customerPhone = document.getElementById('receipt-customer-phone').value;
        const storeLocation = document.getElementById('receipt-store-location').value;
        const paymentMethod = document.getElementById('receipt-payment-method').value;
        const stockhouseName = document.getElementById('receipt-stockhouse-name').value;
        const stockhouseLocation = document.getElementById('receipt-stockhouse-location').value;

        const items = [];
        document.querySelectorAll('.receipt-item-row').forEach(row => {
            const select = row.querySelector('.receipt-item-select');
            const itemId = select.value;
            const selectedOption = select.options[select.selectedIndex];
            const qty = parseFloat(row.querySelector('.receipt-item-qty').value) || 0;
            const price = parseFloat(row.querySelector('.receipt-item-price').value) || 0;

            if (itemId && qty > 0) {
                items.push({
                    inventoryItem: itemId,
                    quantity: qty,
                    unitPrice: price
                });
            }
        });

        if (!storeLocation || items.length === 0) {
            ui.showToast('warning', 'Validation', 'Please fill required fields and add items');
            return;
        }

        const data = {
            items,
            customer: {
                name: customerName,
                phone: customerPhone
            },
            paymentMethod,
            storeLocation,
            stockhouse: stockhouseName ? {
                name: stockhouseName,
                location: stockhouseLocation
            } : null
        };

        try {
            const response = await api.createReceipt(data);
            ui.closeModal();
            ui.showToast('success', 'Receipt Created', `Receipt ${response.receipt.receiptId} generated${response.withdrawal ? ' with withdrawal request' : ''}`);
            this.loadReceipts();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showDetailModal(index) {
        const receipt = this.receipts[index];
        if (!receipt) return;

        const itemsHtml = receipt.items.map(item => `
            <tr>
                <td>${item.itemName}</td>
                <td>${item.itemCode}</td>
                <td>${item.quantity}</td>
                <td>${ui.formatCurrency(item.unitPrice)}</td>
                <td>${ui.formatCurrency(item.totalPrice)}</td>
            </tr>
        `).join('');

        const content = `
            <div class="receipt-detail">
                <div class="grid-2 gap-3 mb-4">
                    <div>
                        <p class="text-sm text-secondary">Receipt ID</p>
                        <p class="font-semibold">${receipt.receiptId}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Status</p>
                        <p>${ui.statusBadge(receipt.status)}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Customer</p>
                        <p class="font-semibold">${receipt.customer?.name || 'Walk-in'}</p>
                        <p class="text-sm text-muted">${receipt.customer?.phone || ''}</p>
                    </div>
                    <div>
                        <p class="text-sm text-secondary">Sold By</p>
                        <p class="font-semibold">${receipt.soldByName}</p>
                    </div>
                </div>

                <h4 class="mb-3">Items</h4>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr><th>Item</th><th>Code</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr>
                        </thead>
                        <tbody>${itemsHtml}</tbody>
                    </table>
                </div>

                <div class="mt-4 p-3 rounded" style="background: var(--bg-primary);">
                    <div class="flex justify-between mb-2">
                        <span>Subtotal:</span>
                        <span class="font-semibold">${ui.formatCurrency(receipt.subtotal)}</span>
                    </div>
                    <div class="flex justify-between mb-2">
                        <span>Tax:</span>
                        <span>${ui.formatCurrency(receipt.totalTax)}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="font-bold">Total:</span>
                        <span class="font-bold text-primary text-lg">${ui.formatCurrency(receipt.totalAmount)}</span>
                    </div>
                </div>

                ${receipt.withdrawalRequest ? `
                    <div class="mt-4 p-3 rounded" style="background: var(--info-light);">
                        <p class="text-sm"><i class="fas fa-dolly"></i> <strong>Linked Withdrawal:</strong> ${receipt.withdrawalStatus}</p>
                    </div>
                ` : ''}
            </div>
        `;

        ui.showModal(`Receipt ${receipt.receiptId}`, content);
    }

    printReceipt(index) {
        const receipt = this.receipts[index];
        if (!receipt) return;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
            <head><title>Receipt ${receipt.receiptId}</title>
            <style>
                body { font-family: Arial, sans-serif; max-width: 400px; margin: 0 auto; padding: 20px; }
                .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
                .item { display: flex; justify-content: space-between; margin: 5px 0; }
                .total { border-top: 2px solid #000; margin-top: 10px; padding-top: 10px; font-weight: bold; }
            </style>
            </head>
            <body>
                <div class="header">
                    <h2>StockGuardPro</h2>
                    <p>Receipt: ${receipt.receiptId}</p>
                    <p>${new Date(receipt.createdAt).toLocaleString()}</p>
                </div>
                <p><strong>Customer:</strong> ${receipt.customer?.name || 'Walk-in'}</p>
                <p><strong>Sold By:</strong> ${receipt.soldByName}</p>
                <hr>
                ${receipt.items.map(item => `
                    <div class="item">
                        <span>${item.itemName} x${item.quantity}</span>
                        <span>₦${item.totalPrice.toFixed(2)}</span>
                    </div>
                `).join('')}
                <div class="total">
                    <div class="item"><span>Subtotal:</span><span>₦${receipt.subtotal.toFixed(2)}</span></div>
                    <div class="item"><span>Tax:</span><span>₦${receipt.totalTax.toFixed(2)}</span></div>
                    <div class="item"><span>Total:</span><span>₦${receipt.totalAmount.toFixed(2)}</span></div>
                </div>
                <p style="text-align: center; margin-top: 30px;">Thank you for your business!</p>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    }

    confirmCancel(index) {
        const receipt = this.receipts[index];
        if (!receipt) return;

        ui.confirm(
            'Cancel Receipt',
            `Cancel receipt ${receipt.receiptId}? This will also cancel any linked withdrawal.`,
            async () => {
                try {
                    await api.cancelReceipt(receipt._id, 'Cancelled by user');
                    ui.showToast('success', 'Cancelled', 'Receipt has been cancelled');
                    this.loadReceipts();
                } catch (error) {
                    ui.showToast('error', 'Error', error.message);
                }
            }
        );
    }
}

const pageReceipts = new ReceiptsPage();
