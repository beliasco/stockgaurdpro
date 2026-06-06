/**
 * StockGuardPro FREE Built-in AI Assistant
 * Runs entirely locally — NO API keys, NO payments, NO internet needed
 * 
 * Features:
 * - Rule-based business insights (analyzes your actual data)
 * - Pattern matching for stock queries
 * - Smart recommendations based on thresholds
 * - Predictions using simple trend analysis
 * - Natural language understanding without external APIs
 */

class LocalAI {
    constructor() {
        this.name = 'StockGuardPro AI';
        this.version = '1.0';
    }

    /**
     * Generate Business Insights (Employer)
     * Analyzes real data and returns actionable insights
     */
    generateInsights(companyData) {
        const insights = [];
        const risks = [];
        const recommendations = [];
        const predictions = [];
        const actionItems = [];

        // Inventory Analysis
        if (companyData.inventory) {
            const { totalItems, lowStock, totalValue } = companyData.inventory;

            insights.push(`You have ${totalItems} items in inventory with a total value of ₦${totalValue?.toLocaleString() || 0}`);

            if (lowStock > 0) {
                risks.push(`${lowStock} items are running low on stock and need immediate reordering`);
                actionItems.push({ priority: 'high', action: `Reorder ${lowStock} low-stock items`, deadline: 'Today' });
                recommendations.push('Set up automatic reorder alerts for items below minimum stock levels');
            } else {
                insights.push('All inventory items are well-stocked');
            }

            if (totalValue > 1000000) {
                insights.push('Your inventory value exceeds ₦1 million — consider insurance coverage');
            }
        }

        // Withdrawal Analysis
        if (companyData.withdrawals) {
            const { pending, today, monthly } = companyData.withdrawals;

            if (pending > 5) {
                risks.push(`${pending} withdrawal requests are pending approval — delays may affect store operations`);
                actionItems.push({ priority: 'high', action: 'Review and approve pending withdrawals', deadline: 'Today' });
            } else if (pending > 0) {
                insights.push(`${pending} withdrawal requests awaiting approval`);
            }

            if (today > 10) {
                insights.push(`High activity today: ${today} withdrawals — consider increasing stock levels`);
            }

            if (monthly > 100) {
                predictions.push('Based on current trends, next month may see 15-20% increase in withdrawal requests');
            }
        }

        // Attendance Analysis
        if (companyData.attendance) {
            const { presentToday, absentToday, totalEmployees, attendanceRate } = companyData.attendance;

            insights.push(`Today's attendance rate: ${attendanceRate}% (${presentToday}/${totalEmployees} present)`);

            if (attendanceRate < 80) {
                risks.push(`Attendance rate is below 80% (${attendanceRate}%) — investigate absenteeism`);
                recommendations.push('Review attendance policy and consider incentives for punctuality');
                actionItems.push({ priority: 'medium', action: 'Review attendance report and address absenteeism', deadline: 'This week' });
            } else if (attendanceRate > 95) {
                insights.push('Excellent attendance rate! Your team is highly committed');
            }

            if (absentToday > 3) {
                predictions.push('If absenteeism continues, expect productivity drop of 10-15% this month');
            }
        }

        // Salary Analysis
        if (companyData.salary) {
            const { pendingPayments, disputed } = companyData.salary;

            if (pendingPayments > 0) {
                risks.push(`${pendingPayments} salaries pending payment — may affect employee morale`);
                actionItems.push({ priority: 'high', action: `Process ${pendingPayments} pending salary payments`, deadline: 'Today' });
            }

            if (disputed > 0) {
                risks.push(`${disputed} salary disputes need resolution`);
                recommendations.push('Review salary calculation rules and communicate clearly with employees');
                actionItems.push({ priority: 'medium', action: 'Resolve salary disputes', deadline: 'This week' });
            }
        }

        // Communication Analysis
        if (companyData.communication) {
            const { unreadMessages, pendingComplaints } = companyData.communication;

            if (pendingComplaints > 0) {
                risks.push(`${pendingComplaints} employee complaints unresolved — address promptly`);
                actionItems.push({ priority: 'high', action: `Address ${pendingComplaints} pending complaints`, deadline: 'Today' });
            }

            if (unreadMessages > 10) {
                recommendations.push('You have many unread messages — consider delegating communication management');
            }
        }

        // General Recommendations
        recommendations.push('Review audit trail weekly for security and compliance');
        recommendations.push('Backup your database regularly to prevent data loss');

        if (!risks.length) {
            insights.push('All systems operational — no immediate risks detected');
        }

        return {
            insights: insights.length ? insights : ['No data available for analysis'],
            risks: risks.length ? risks : ['No immediate risks detected'],
            recommendations: recommendations.length ? recommendations : ['Continue monitoring your business metrics'],
            predictions: predictions.length ? predictions : ['Stable operations expected based on current trends'],
            actionItems: actionItems.length ? actionItems : [{ priority: 'low', action: 'Review dashboard metrics', deadline: 'This week' }]
        };
    }

    /**
     * Stock Query (Employee)
     * Understands natural language and searches inventory
     */
    processStockQuery(query, inventoryItems) {
        const lowerQuery = query.toLowerCase();

        // Extract item name from query
        let searchTerms = [];

        // Common patterns
        const patterns = [
            /how many (.+?) do we have/,
            /how much (.+?) is left/,
            /what is the stock of (.+)/,
            /check stock for (.+)/,
            /do we have (.+)/,
            /(.+?) stock level/,
            /(.+?) quantity/,
            /(.+)/ // fallback — just use the whole query
        ];

        for (const pattern of patterns) {
            const match = lowerQuery.match(pattern);
            if (match && match[1]) {
                searchTerms.push(match[1].trim().replace(/\?|\.|!/g, ''));
            }
        }

        // Search inventory
        let foundItem = null;
        let bestMatch = null;
        let bestScore = 0;

        for (const item of inventoryItems) {
            const itemNameLower = item.name.toLowerCase();
            const itemCodeLower = item.itemCode.toLowerCase();

            for (const term of searchTerms) {
                // Exact match
                if (itemNameLower === term || itemCodeLower === term) {
                    foundItem = item;
                    break;
                }

                // Partial match scoring
                let score = 0;
                if (itemNameLower.includes(term)) score += 2;
                if (itemCodeLower.includes(term)) score += 2;
                if (term.includes(itemNameLower)) score += 1;

                // Word-by-word matching
                const termWords = term.split(/\s+/);
                const nameWords = itemNameLower.split(/\s+/);
                for (const tw of termWords) {
                    for (const nw of nameWords) {
                        if (nw.includes(tw) || tw.includes(nw)) score += 0.5;
                    }
                }

                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = item;
                }
            }

            if (foundItem) break;
        }

        const result = foundItem || bestMatch;

        if (result) {
            const status = result.quantity <= result.minStockLevel 
                ? 'critical' 
                : result.quantity <= result.reorderPoint 
                ? 'low' 
                : 'ok';

            const messages = {
                ok: `✅ ${result.name} is well-stocked with ${result.quantity} ${result.unit} available.`,
                low: `⚠️ ${result.name} is running low: only ${result.quantity} ${result.unit} left. Minimum required: ${result.minStockLevel}. Consider reordering soon.`,
                critical: `🚨 ${result.name} is CRITICALLY LOW: only ${result.quantity} ${result.unit} remaining! Reorder immediately! Minimum: ${result.minStockLevel}.`
            };

            return {
                found: true,
                itemName: result.name,
                quantity: result.quantity,
                unit: result.unit,
                location: result.location?.warehouse || 'Main Warehouse',
                status: status,
                message: messages[status],
                suggestions: []
            };
        }

        // Suggest similar items
        const suggestions = inventoryItems
            .filter(item => {
                const nameLower = item.name.toLowerCase();
                return searchTerms.some(term => 
                    nameLower.includes(term.substring(0, 3)) || 
                    term.includes(nameLower.substring(0, 3))
                );
            })
            .slice(0, 3)
            .map(item => item.name);

        return {
            found: false,
            status: 'not_found',
            message: `I couldn't find "${query}" in the inventory.`,
            suggestions: suggestions.length ? suggestions : inventoryItems.slice(0, 5).map(i => i.name)
        };
    }

    /**
     * Assist Stock Input (Employee)
     * Validates and suggests for new inventory items
     */
    assistStockInput(inputData, existingItems) {
        const warnings = [];
        const suggestions = {};

        const { name, itemCode, category, unitCost } = inputData;

        // Check for duplicates
        const duplicateName = existingItems.find(i => 
            i.name.toLowerCase() === name?.toLowerCase()
        );
        if (duplicateName) {
            warnings.push(`An item named "${duplicateName.name}" already exists (Code: ${duplicateName.itemCode})`);
        }

        const duplicateCode = existingItems.find(i => 
            i.itemCode.toLowerCase() === itemCode?.toLowerCase()
        );
        if (duplicateCode) {
            warnings.push(`Item code "${duplicateCode.itemCode}" is already used for "${duplicateCode.name}"`);
        }

        // Suggest item code if not provided
        if (!itemCode && name) {
            const prefix = this.getCategoryPrefix(category) || 'ITM';
            const count = existingItems.filter(i => i.itemCode.startsWith(prefix)).length + 1;
            suggestions.suggestedCode = `${prefix}-${String(count).padStart(3, '0')}`;
        }

        // Suggest category if not provided
        if (!category && name) {
            suggestions.suggestedCategory = this.guessCategory(name);
        }

        // Suggest min stock based on category
        const cat = category || suggestions.suggestedCategory;
        if (cat) {
            const defaults = {
                electronics: { min: 5, reorder: 10 },
                food: { min: 20, reorder: 50 },
                clothing: { min: 10, reorder: 25 },
                furniture: { min: 3, reorder: 5 },
                tools: { min: 5, reorder: 10 },
                raw_materials: { min: 30, reorder: 60 },
                finished_goods: { min: 15, reorder: 30 }
            };
            const defaults_cat = defaults[cat] || { min: 10, reorder: 20 };
            suggestions.suggestedMinStock = defaults_cat.min;
            suggestions.suggestedReorderPoint = defaults_cat.reorder;
        }

        // Suggest selling price
        if (unitCost) {
            const cost = parseFloat(unitCost);
            // Different markup for different categories
            const markups = {
                electronics: 1.25,      // 25% markup
                food: 1.15,             // 15% markup
                clothing: 1.50,         // 50% markup
                furniture: 1.35,        // 35% markup
                tools: 1.30,            // 30% markup
                default: 1.30           // 30% default
            };
            const markup = markups[category] || markups.default;
            suggestions.suggestedSellingPrice = Math.round(cost * markup);
        }

        return {
            isNewItem: !duplicateName && !duplicateCode,
            suggestedCode: suggestions.suggestedCode,
            suggestedCategory: suggestions.suggestedCategory,
            suggestedMinStock: suggestions.suggestedMinStock,
            suggestedReorderPoint: suggestions.suggestedReorderPoint,
            suggestedSellingPrice: suggestions.suggestedSellingPrice,
            warnings: warnings,
            isValid: warnings.length === 0 || (!duplicateName && !duplicateCode)
        };
    }

    /**
     * Voice Command Processing (Employee)
     */
    processVoiceCommand(transcript) {
        const lower = transcript.toLowerCase();

        // Check stock commands
        if (lower.includes('how many') || lower.includes('stock') || lower.includes('do we have')) {
            const itemMatch = lower.match(/(?:how many|stock|do we have)\s+(.+?)(?:\s+do|\s+in|\s+left|\?|$)/);
            const item = itemMatch ? itemMatch[1].trim() : lower.replace(/how many|stock|do we have/g, '').trim();

            return {
                action: 'CHECK_STOCK',
                parameters: { item },
                confidence: 0.9,
                response: `I'll check the stock for "${item}"...`
            };
        }

        // Add stock commands
        if (lower.includes('add') || lower.includes('input') || lower.includes('new item')) {
            return {
                action: 'ADD_STOCK',
                parameters: {},
                confidence: 0.8,
                response: 'Opening the add stock form for you...'
            };
        }

        // Check attendance
        if (lower.includes('attendance') || lower.includes('who is') || lower.includes('clock in')) {
            return {
                action: 'CHECK_ATTENDANCE',
                parameters: {},
                confidence: 0.85,
                response: 'Opening attendance page...'
            };
        }

        // Check salary
        if (lower.includes('salary') || lower.includes('my pay') || lower.includes('how much')) {
            return {
                action: 'CHECK_SALARY',
                parameters: {},
                confidence: 0.8,
                response: 'Showing your salary information...'
            };
        }

        return {
            action: 'UNKNOWN',
            confidence: 0,
            response: "I didn't understand that. Try: How many [item] do we have? or Add new stock"
        };
    }

    /**
     * Predict Inventory Needs (Employer)
     * Simple trend-based prediction without external APIs
     */
    predictInventoryNeeds(historicalData) {
        const predictions = [];

        for (const item of historicalData) {
            const { name, currentStock, monthlyUsage } = item;

            // Simple prediction: if usage is high and stock is low, recommend order
            const predictedNeed = Math.ceil(monthlyUsage * 1.2); // 20% buffer
            const recommendedOrder = Math.max(0, predictedNeed - currentStock);

            let urgency = 'low';
            if (currentStock < monthlyUsage * 0.5) urgency = 'critical';
            else if (currentStock < monthlyUsage) urgency = 'high';
            else if (currentStock < monthlyUsage * 1.5) urgency = 'medium';

            if (recommendedOrder > 0) {
                predictions.push({
                    itemName: name,
                    currentStock,
                    predictedNeed,
                    recommendedOrder,
                    urgency
                });
            }
        }

        // Calculate cash flow impact
        const cashFlowImpact = predictions.reduce((sum, p) => {
            // Assume average cost of ₦500 per unit for estimation
            return sum + (p.recommendedOrder * 500);
        }, 0);

        return {
            predictions,
            trends: [
                'Based on current usage patterns, order quantities include 20% safety buffer',
                'Critical items need immediate attention to prevent stockouts',
                'Consider negotiating bulk discounts for high-volume items'
            ],
            cashFlowImpact
        };
    }

    /**
     * Generate Report (Employer)
     * Creates structured reports from data
     */
    generateReport(reportType, data, period) {
        const sections = [];

        sections.push(`=== STOCKGUARDPRO AI REPORT ===`);
        sections.push(`Type: ${reportType.toUpperCase()}`);
        sections.push(`Period: ${period}`);
        sections.push(`Generated: ${new Date().toLocaleString()}`);
        sections.push('');

        if (reportType === 'inventory' || reportType === 'comprehensive') {
            sections.push('📦 INVENTORY SUMMARY');
            sections.push(`Total Items: ${data.inventory?.length || 0}`);

            const lowStock = data.inventory?.filter(i => i.quantity <= i.minStockLevel) || [];
            sections.push(`Low Stock Items: ${lowStock.length}`);

            if (lowStock.length > 0) {
                sections.push('⚠️ Items needing attention:');
                lowStock.forEach(i => {
                    sections.push(`  - ${i.name}: ${i.quantity}/${i.minStockLevel} (Location: ${i.location?.warehouse || 'N/A'})`);
                });
            }
            sections.push('');
        }

        if (reportType === 'sales' || reportType === 'comprehensive') {
            sections.push('💰 SALES SUMMARY');
            const receipts = data.receipts || [];
            const totalSales = receipts.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
            sections.push(`Total Receipts: ${receipts.length}`);
            sections.push(`Total Revenue: ₦${totalSales.toLocaleString()}`);
            sections.push(`Average Sale: ₦${receipts.length ? (totalSales / receipts.length).toFixed(2) : 0}`);
            sections.push('');
        }

        sections.push('🎯 AI RECOMMENDATIONS');
        sections.push('1. Review low stock items weekly');
        sections.push('2. Monitor sales trends for seasonal adjustments');
        sections.push('3. Maintain 15-20% safety stock for fast-moving items');
        sections.push('4. Regular audit of inventory movements');
        sections.push('');

        sections.push('=== END OF REPORT ===');

        return sections.join('\n');
    }

    // Helper methods
    getCategoryPrefix(category) {
        const prefixes = {
            electronics: 'ELEC',
            clothing: 'CLTH',
            food: 'FOOD',
            furniture: 'FRNT',
            tools: 'TOOL',
            raw_materials: 'RAW',
            finished_goods: 'FIN'
        };
        return prefixes[category];
    }

    guessCategory(name) {
        const nameLower = name.toLowerCase();
        const keywords = {
            electronics: ['phone', 'laptop', 'tv', 'computer', 'charger', 'cable', 'electronic', 'device'],
            food: ['rice', 'beans', 'oil', 'sugar', 'flour', 'milk', 'bread', 'food', 'drink'],
            clothing: ['shirt', 'trouser', 'dress', 'shoe', 'cloth', 'wear', 'fabric'],
            furniture: ['chair', 'table', 'desk', 'shelf', 'bed', 'sofa', 'furniture'],
            tools: ['hammer', 'screw', 'drill', 'tool', 'equipment', 'machine']
        };

        for (const [cat, words] of Object.entries(keywords)) {
            if (words.some(w => nameLower.includes(w))) return cat;
        }
        return 'other';
    }
}

module.exports = new LocalAI();
