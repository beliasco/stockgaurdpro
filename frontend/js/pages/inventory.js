/**
 * StockGuardPro Inventory Page
 * Stock management with CRUD operations
 */

class InventoryPage {
    constructor() {
        this.items = [];
        this.currentPage = 1;
        this.totalPages = 1;
        this.searchQuery = '';
        this.categoryFilter = '';
    }

    async render(container) {
        container.innerHTML = `
            <div class="inventory-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-boxes"></i> Inventory Management</h3>
                        <div class="flex gap-2">
                            <button class="btn btn-primary" onclick="pageInventory.showAddModal()">
                                <i class="fas fa-plus"></i> Add Item
                            </button>
                            <button class="btn btn-secondary" onclick="pageInventory.exportInventory()">
                                <i class="fas fa-download"></i> Export
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <!-- Filters -->
                        <div class="flex gap-3 mb-4">
                            <div class="flex-1">
                                <div class="search-bar">
                                    <i class="fas fa-search"></i>
                                    <input type="search" id="inventory-search" placeholder="Search items..." 
                                           oninput="pageInventory.handleSearch(this.value)">
                                </div>
                            </div>
                            <select id="category-filter" onchange="pageInventory.handleCategoryFilter(this.value)">
                                <option value="">All Categories</option>
                                <option value="electronics">Electronics</option>
                                <option value="clothing">Clothing</option>
                                <option value="food">Food</option>
                                <option value="furniture">Furniture</option>
                                <option value="tools">Tools</option>
                                <option value="raw_materials">Raw Materials</option>
                                <option value="finished_goods">Finished Goods</option>
                                <option value="other">Other</option>
                            </select>
                            <button class="btn btn-warning" onclick="app.navigateTo('low-stock')">
                                <i class="fas fa-exclamation-triangle"></i> Low Stock
                            </button>
                        </div>

                        <!-- Inventory Table -->
                        <div id="inventory-table-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading inventory...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadInventory();
    }

    async loadInventory() {
        try {
            const params = {
                page: this.currentPage,
                limit: 20,
                search: this.searchQuery,
                category: this.categoryFilter
            };

            const response = await api.getInventory(params);
            this.items = response.items;
            this.totalPages = response.pages;

            this.renderTable();
        } catch (error) {
            document.getElementById('inventory-table-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load inventory: ${error.message}</p>
                </div>
            `;
        }
    }

    renderTable() {
        const container = document.getElementById('inventory-table-container');

        if (this.items.length === 0) {
            container.innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-box-open fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No inventory items found</p>
                    <button class="btn btn-primary mt-3" onclick="pageInventory.showAddModal()">
                        <i class="fas fa-plus"></i> Add First Item
                    </button>
                </div>
            `;
            return;
        }

        const headers = [
            { key: 'itemCode', label: 'Item Code' },
            { key: 'name', label: 'Name' },
            { key: 'category', label: 'Category', format: (v) => v.charAt(0).toUpperCase() + v.slice(1) },
            { key: 'quantity', label: 'Quantity', format: (v, row) => `
                <span class="${v <= row.minStockLevel ? 'text-danger font-bold' : ''}">${v} ${row.unit}</span>
            `},
            { key: 'unitCost', label: 'Unit Cost', format: (v) => ui.formatCurrency(v) },
            { key: 'sellingPrice', label: 'Selling Price', format: (v) => ui.formatCurrency(v) },
            { key: 'location', label: 'Location', format: (v) => v ? `${v.warehouse}${v.shelf ? ' - ' + v.shelf : ''}` : '-' }
        ];

        const actions = [
            { icon: 'fa-edit', title: 'Edit', class: 'text-primary', handler: 'pageInventory.showEditModal' },
            { icon: 'fa-adjust', title: 'Adjust Stock', class: 'text-warning', handler: 'pageInventory.showAdjustModal' },
            { icon: 'fa-trash', title: 'Delete', class: 'text-danger', handler: 'pageInventory.confirmDelete' }
        ];

        container.innerHTML = ui.generateTable(headers, this.items, { actions });

        // Add pagination
        if (this.totalPages > 1) {
            container.innerHTML += ui.generatePagination(this.currentPage, this.totalPages, 'pageInventory.goToPage');
        }
    }

    async renderLowStock(container) {
        container.innerHTML = `
            <div class="inventory-page">
                <div class="card">
                    <div class="card-header">
                        <h3><i class="fas fa-exclamation-triangle"></i> Low Stock Alerts</h3>
                        <button class="btn btn-secondary" onclick="app.navigateTo('inventory')">
                            <i class="fas fa-arrow-left"></i> Back to Inventory
                        </button>
                    </div>
                    <div class="card-body">
                        <div id="low-stock-container">
                            <div class="text-center p-5">
                                <div class="loading-spinner" style="width: 32px; height: 32px; margin: 0 auto 1rem;"></div>
                                <p class="text-muted">Loading low stock items...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        try {
            const response = await api.getLowStock();
            const items = response.items;

            const lowStockContainer = document.getElementById('low-stock-container');

            if (items.length === 0) {
                lowStockContainer.innerHTML = `
                    <div class="text-center p-5">
                        <i class="fas fa-check-circle fa-3x text-success mb-3"></i>
                        <p class="text-success">All items are well stocked!</p>
                    </div>
                `;
                return;
            }

            const headers = [
                { key: 'itemCode', label: 'Item Code' },
                { key: 'name', label: 'Name' },
                { key: 'category', label: 'Category', format: (v) => v.charAt(0).toUpperCase() + v.slice(1) },
                { key: 'quantity', label: 'Current Stock', format: (v) => `<span class="text-danger font-bold">${v}</span>` },
                { key: 'minStockLevel', label: 'Min Level' },
                { key: 'reorderPoint', label: 'Reorder Point' },
                { key: 'unitCost', label: 'Unit Cost', format: (v) => ui.formatCurrency(v) }
            ];

            const actions = [
                { icon: 'fa-plus', title: 'Restock', class: 'text-success', handler: 'pageInventory.showRestockModal' },
                { icon: 'fa-edit', title: 'Edit', class: 'text-primary', handler: 'pageInventory.showEditModal' }
            ];

            lowStockContainer.innerHTML = ui.generateTable(headers, items, { actions });
        } catch (error) {
            document.getElementById('low-stock-container').innerHTML = `
                <div class="text-center p-5">
                    <i class="fas fa-exclamation-circle fa-2x text-danger mb-2"></i>
                    <p class="text-danger">Failed to load: ${error.message}</p>
                </div>
            `;
        }
    }

    handleSearch(value) {
        this.searchQuery = value;
        this.currentPage = 1;
        this.loadInventory();
    }

    handleCategoryFilter(value) {
        this.categoryFilter = value;
        this.currentPage = 1;
        this.loadInventory();
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadInventory();
    }

    showAddModal() {
        const content = `
            <form id="add-inventory-form">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Item Code *</label>
                        <input type="text" id="add-item-code" required>
                    </div>
                    <div class="form-group">
                        <label>Name *</label>
                        <input type="text" id="add-item-name" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="add-item-description" rows="2"></textarea>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Category *</label>
                        <select id="add-item-category" required>
                            <option value="">Select Category</option>
                            <option value="electronics">Electronics</option>
                            <option value="clothing">Clothing</option>
                            <option value="food">Food</option>
                            <option value="furniture">Furniture</option>
                            <option value="tools">Tools</option>
                            <option value="raw_materials">Raw Materials</option>
                            <option value="finished_goods">Finished Goods</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Unit *</label>
                        <select id="add-item-unit" required>
                            <option value="">Select Unit</option>
                            <option value="pieces">Pieces</option>
                            <option value="kg">Kilograms</option>
                            <option value="liters">Liters</option>
                            <option value="meters">Meters</option>
                            <option value="boxes">Boxes</option>
                            <option value="cartons">Cartons</option>
                            <option value="bags">Bags</option>
                            <option value="dozens">Dozens</option>
                        </select>
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Initial Quantity *</label>
                        <input type="number" id="add-item-quantity" required min="0" step="0.01">
                    </div>
                    <div class="form-group">
                        <label>Unit Cost *</label>
                        <input type="number" id="add-item-unit-cost" required min="0" step="0.01">
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Selling Price</label>
                        <input type="number" id="add-item-selling-price" min="0" step="0.01">
                    </div>
                    <div class="form-group">
                        <label>Min Stock Level</label>
                        <input type="number" id="add-item-min-stock" value="10" min="0">
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Reorder Point</label>
                        <input type="number" id="add-item-reorder-point" value="20" min="0">
                    </div>
                    <div class="form-group">
                        <label>Warehouse *</label>
                        <input type="text" id="add-item-warehouse" required placeholder="Main Warehouse">
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageInventory.addItem()">
                <i class="fas fa-plus"></i> Add Item
            </button>
        `;

        ui.showModal('Add Inventory Item', content, footer);
    }

    async addItem() {
        if (!ui.validateForm('add-inventory-form')) return;

        const data = {
            itemCode: document.getElementById('add-item-code').value,
            name: document.getElementById('add-item-name').value,
            description: document.getElementById('add-item-description').value,
            category: document.getElementById('add-item-category').value,
            unit: document.getElementById('add-item-unit').value,
            quantity: parseFloat(document.getElementById('add-item-quantity').value),
            unitCost: parseFloat(document.getElementById('add-item-unit-cost').value),
            sellingPrice: parseFloat(document.getElementById('add-item-selling-price').value) || 0,
            minStockLevel: parseInt(document.getElementById('add-item-min-stock').value) || 10,
            reorderPoint: parseInt(document.getElementById('add-item-reorder-point').value) || 20,
            location: {
                warehouse: document.getElementById('add-item-warehouse').value
            }
        };

        try {
            await api.createInventoryItem(data);
            ui.closeModal();
            ui.showToast('success', 'Success', 'Item added successfully');
            this.loadInventory();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showEditModal(index) {
        const item = this.items[index];
        if (!item) return;

        const content = `
            <form id="edit-inventory-form">
                <input type="hidden" id="edit-item-id" value="${item._id}">
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Item Code</label>
                        <input type="text" id="edit-item-code" value="${item.itemCode}" readonly>
                    </div>
                    <div class="form-group">
                        <label>Name *</label>
                        <input type="text" id="edit-item-name" value="${item.name}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-item-description" rows="2">${item.description || ''}</textarea>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Category</label>
                        <select id="edit-item-category">
                            <option value="electronics" ${item.category === 'electronics' ? 'selected' : ''}>Electronics</option>
                            <option value="clothing" ${item.category === 'clothing' ? 'selected' : ''}>Clothing</option>
                            <option value="food" ${item.category === 'food' ? 'selected' : ''}>Food</option>
                            <option value="furniture" ${item.category === 'furniture' ? 'selected' : ''}>Furniture</option>
                            <option value="tools" ${item.category === 'tools' ? 'selected' : ''}>Tools</option>
                            <option value="raw_materials" ${item.category === 'raw_materials' ? 'selected' : ''}>Raw Materials</option>
                            <option value="finished_goods" ${item.category === 'finished_goods' ? 'selected' : ''}>Finished Goods</option>
                            <option value="other" ${item.category === 'other' ? 'selected' : ''}>Other</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Unit</label>
                        <select id="edit-item-unit">
                            <option value="pieces" ${item.unit === 'pieces' ? 'selected' : ''}>Pieces</option>
                            <option value="kg" ${item.unit === 'kg' ? 'selected' : ''}>Kilograms</option>
                            <option value="liters" ${item.unit === 'liters' ? 'selected' : ''}>Liters</option>
                            <option value="meters" ${item.unit === 'meters' ? 'selected' : ''}>Meters</option>
                            <option value="boxes" ${item.unit === 'boxes' ? 'selected' : ''}>Boxes</option>
                            <option value="cartons" ${item.unit === 'cartons' ? 'selected' : ''}>Cartons</option>
                            <option value="bags" ${item.unit === 'bags' ? 'selected' : ''}>Bags</option>
                            <option value="dozens" ${item.unit === 'dozens' ? 'selected' : ''}>Dozens</option>
                        </select>
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Unit Cost</label>
                        <input type="number" id="edit-item-unit-cost" value="${item.unitCost}" min="0" step="0.01">
                    </div>
                    <div class="form-group">
                        <label>Selling Price</label>
                        <input type="number" id="edit-item-selling-price" value="${item.sellingPrice || 0}" min="0" step="0.01">
                    </div>
                </div>
                <div class="grid-2 gap-3">
                    <div class="form-group">
                        <label>Min Stock Level</label>
                        <input type="number" id="edit-item-min-stock" value="${item.minStockLevel}" min="0">
                    </div>
                    <div class="form-group">
                        <label>Reorder Point</label>
                        <input type="number" id="edit-item-reorder-point" value="${item.reorderPoint}" min="0">
                    </div>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-primary" onclick="pageInventory.updateItem()">
                <i class="fas fa-save"></i> Save Changes
            </button>
        `;

        ui.showModal('Edit Inventory Item', content, footer);
    }

    async updateItem() {
        const id = document.getElementById('edit-item-id').value;
        const data = {
            name: document.getElementById('edit-item-name').value,
            description: document.getElementById('edit-item-description').value,
            category: document.getElementById('edit-item-category').value,
            unit: document.getElementById('edit-item-unit').value,
            unitCost: parseFloat(document.getElementById('edit-item-unit-cost').value),
            sellingPrice: parseFloat(document.getElementById('edit-item-selling-price').value) || 0,
            minStockLevel: parseInt(document.getElementById('edit-item-min-stock').value) || 10,
            reorderPoint: parseInt(document.getElementById('edit-item-reorder-point').value) || 20
        };

        try {
            await api.updateInventoryItem(id, data);
            ui.closeModal();
            ui.showToast('success', 'Success', 'Item updated successfully');
            this.loadInventory();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    showAdjustModal(index) {
        const item = this.items[index];
        if (!item) return;

        const content = `
            <form id="adjust-stock-form">
                <input type="hidden" id="adjust-item-id" value="${item._id}">
                <div class="form-group">
                    <label>Item</label>
                    <input type="text" value="${item.name} (${item.itemCode})" readonly>
                </div>
                <div class="form-group">
                    <label>Current Stock</label>
                    <input type="text" value="${item.quantity} ${item.unit}" readonly>
                </div>
                <div class="form-group">
                    <label>Adjustment (+/-) *</label>
                    <input type="number" id="adjust-quantity" required step="0.01" 
                           placeholder="Positive to add, negative to remove">
                    <small class="text-muted">Enter positive number to add stock, negative to remove</small>
                </div>
                <div class="form-group">
                    <label>Reason *</label>
                    <textarea id="adjust-reason" required rows="2" placeholder="Why are you adjusting stock?"></textarea>
                </div>
            </form>
        `;

        const footer = `
            <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
            <button class="btn btn-warning" onclick="pageInventory.adjustStock()">
                <i class="fas fa-adjust"></i> Adjust Stock
            </button>
        `;

        ui.showModal('Adjust Stock', content, footer);
    }

    async adjustStock() {
        const id = document.getElementById('adjust-item-id').value;
        const adjustment = parseFloat(document.getElementById('adjust-quantity').value);
        const reason = document.getElementById('adjust-reason').value;

        if (!adjustment || !reason) {
            ui.showToast('warning', 'Validation', 'Please fill all required fields');
            return;
        }

        try {
            await api.adjustStock(id, adjustment, reason);
            ui.closeModal();
            ui.showToast('success', 'Success', 'Stock adjusted successfully');
            this.loadInventory();
        } catch (error) {
            ui.showToast('error', 'Error', error.message);
        }
    }

    confirmDelete(index) {
        const item = this.items[index];
        if (!item) return;

        ui.confirm(
            'Delete Item',
            `Are you sure you want to delete "${item.name}"? This action cannot be undone.`,
            async () => {
                try {
                    await api.deleteInventoryItem(item._id);
                    ui.showToast('success', 'Deleted', 'Item has been deactivated');
                    this.loadInventory();
                } catch (error) {
                    ui.showToast('error', 'Error', error.message);
                }
            }
        );
    }

    exportInventory() {
        // Simple CSV export
        const headers = ['Item Code', 'Name', 'Category', 'Quantity', 'Unit', 'Unit Cost', 'Selling Price', 'Min Stock', 'Warehouse'];
        const rows = this.items.map(item => [
            item.itemCode,
            item.name,
            item.category,
            item.quantity,
            item.unit,
            item.unitCost,
            item.sellingPrice || 0,
            item.minStockLevel,
            item.location?.warehouse || ''
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(cell => `"${cell}"`).join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inventory_export_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);

        ui.showToast('success', 'Export Complete', 'Inventory exported to CSV');
    }
}

const pageInventory = new InventoryPage();
