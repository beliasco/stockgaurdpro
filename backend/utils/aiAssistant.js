/**
 * StockGuardPro AI Assistant Module
 * Integrates OpenAI GPT-4o for intelligent inventory and business assistance
 * 
 * Features:
 * - Employer: Full AI dashboard, insights, predictions, automated reports
 * - Employee: Stock checking via AI, AI-assisted stock input, voice commands
 */

const OpenAI = require('openai');
const logger = require('./logger');

class AIAssistant {
    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });
        this.model = process.env.OPENAI_MODEL || 'gpt-4o';
    }

    /**
     * Employer AI Dashboard - Full Business Intelligence
     * Generates insights, predictions, and recommendations
     */
    async generateBusinessInsights(companyData) {
        const prompt = `
You are StockGuardPro AI, an expert business intelligence assistant for a stock control and workforce management system.

Analyze the following company data and provide actionable insights:

INVENTORY DATA:
- Total Items: ${companyData.inventory?.totalItems || 0}
- Low Stock Items: ${companyData.inventory?.lowStock || 0}
- Total Inventory Value: ${companyData.inventory?.totalValue || 0}
- Categories: ${JSON.stringify(companyData.inventory?.byCategory || {})}

WITHDRAWAL DATA:
- Pending: ${companyData.withdrawals?.pending || 0}
- Today's: ${companyData.withdrawals?.today || 0}
- Monthly: ${companyData.withdrawals?.monthly || 0}

ATTENDANCE DATA:
- Present Today: ${companyData.attendance?.presentToday || 0}
- Absent Today: ${companyData.attendance?.absentToday || 0}
- Total Employees: ${companyData.attendance?.totalEmployees || 0}
- Attendance Rate: ${companyData.attendance?.attendanceRate || 0}%

SALARY DATA:
- Pending Payments: ${companyData.salary?.pendingPayments || 0}
- Disputed: ${companyData.salary?.disputed || 0}

COMMUNICATION:
- Unread Messages: ${companyData.communication?.unreadMessages || 0}
- Pending Complaints: ${companyData.communication?.pendingComplaints || 0}

Provide:
1. Key insights and trends (3-5 bullet points)
2. Risk alerts (what needs immediate attention)
3. Recommendations for improvement
4. Predictions for next month
5. Action items with priority levels

Format as JSON with these keys: insights, risks, recommendations, predictions, actionItems.
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a business intelligence expert. Always respond in valid JSON format.' },
                    { role: 'user', content: prompt }
                ],
                response_format: { type: 'json_object' },
                temperature: 0.7
            });

            return JSON.parse(response.choices[0].message.content);
        } catch (error) {
            logger.error('AI Business Insights Error:', error);
            return this.getFallbackInsights(companyData);
        }
    }

    /**
     * Employee Stock Check - Natural Language Query
     * Employees can ask "How many iPhones do we have?" or "What's the stock level for rice?"
     */
    async processStockQuery(query, inventoryItems) {
        const itemsContext = inventoryItems.map(item => 
            `${item.name} (Code: ${item.itemCode}): ${item.quantity} ${item.unit}, Location: ${item.location?.warehouse || 'N/A'}, Min: ${item.minStockLevel}, Reorder: ${item.reorderPoint}`
        ).join('\n');

        const prompt = `
You are StockGuardPro AI Stock Assistant. Help employees check stock levels and find items.

Available Inventory:
${itemsContext}

Employee Query: "${query}"

Analyze the query and provide:
1. The exact stock information requested
2. If stock is low, warn about it
3. Location information
4. Suggest reorder if needed
5. If item not found, suggest similar items

Respond in JSON format with: found (boolean), itemName, quantity, unit, location, status ("ok"/"low"/"critical"/"not_found"), message, suggestions (array).
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a helpful stock assistant. Respond in valid JSON only.' },
                    { role: 'user', content: prompt }
                ],
                response_format: { type: 'json_object' },
                temperature: 0.3
            });

            return JSON.parse(response.choices[0].message.content);
        } catch (error) {
            logger.error('AI Stock Query Error:', error);
            return { 
                found: false, 
                status: 'error', 
                message: 'AI assistant is temporarily unavailable. Please use the inventory search instead.' 
            };
        }
    }

    /**
     * AI-Assisted Stock Input
     * Helps employees input stock correctly with validation and suggestions
     */
    async assistStockInput(inputData, existingItems) {
        const prompt = `
You are StockGuardPro AI Input Assistant. Help employees correctly input stock data.

Input Data:
${JSON.stringify(inputData)}

Existing Similar Items:
${existingItems.map(i => `${i.name} (${i.itemCode}) - ${i.category}`).join('\n')}

Validate and suggest:
1. Is this a new item or existing? 
2. Suggest item code format (e.g., ELEC-001 for electronics)
3. Suggest category if not provided
4. Suggest min stock level based on item type
5. Check for duplicate names or codes
6. Suggest selling price based on unit cost (typical markup)

Respond in JSON with: isNewItem, suggestedCode, suggestedCategory, suggestedMinStock, suggestedReorderPoint, suggestedSellingPrice, warnings (array), isValid (boolean).
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a data validation assistant. Respond in valid JSON only.' },
                    { role: 'user', content: prompt }
                ],
                response_format: { type: 'json_object' },
                temperature: 0.3
            });

            return JSON.parse(response.choices[0].message.content);
        } catch (error) {
            logger.error('AI Stock Input Error:', error);
            return { isValid: true, warnings: [] };
        }
    }

    /**
     * Voice Command Processing
     * Convert voice/text commands to actions
     */
    async processVoiceCommand(transcript, userRole) {
        const prompt = `
You are StockGuardPro AI Voice Command Processor. Convert natural language commands to structured actions.

User Role: ${userRole}
Command: "${transcript}"

Available Actions:
- CHECK_STOCK: "check stock for [item]", "how many [item] do we have"
- ADD_STOCK: "add [quantity] [item] to stock", "receive [quantity] [item]"
- CREATE_WITHDRAWAL: "withdraw [quantity] [item] for [store]"
- CHECK_ATTENDANCE: "who is absent today", "show attendance"
- CHECK_SALARY: "show my salary", "how much is my pay"
- SEND_MESSAGE: "message [person] about [topic]"
- GENERATE_REPORT: "generate [type] report for [period]"
- UNKNOWN: Command not recognized

Respond in JSON with: action (string), parameters (object), confidence (number 0-1), response (friendly message to user).
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a command processor. Respond in valid JSON only.' },
                    { role: 'user', content: prompt }
                ],
                response_format: { type: 'json_object' },
                temperature: 0.2
            });

            return JSON.parse(response.choices[0].message.content);
        } catch (error) {
            logger.error('AI Voice Command Error:', error);
            return { 
                action: 'UNKNOWN', 
                confidence: 0, 
                response: 'I didn't understand that command. Please try again or use the menu.' 
            };
        }
    }

    /**
     * Predictive Analytics for Inventory
     * Predict stock needs based on historical data
     */
    async predictInventoryNeeds(historicalData) {
        const prompt = `
You are StockGuardPro AI Predictor. Analyze historical data to predict inventory needs.

Historical Data (last 6 months):
${JSON.stringify(historicalData)}

Provide predictions for next month:
1. Items likely to run low
2. Recommended reorder quantities
3. Seasonal trends
4. Optimal stock levels
5. Cash flow impact

Respond in JSON with: predictions (array of objects with itemName, currentStock, predictedNeed, recommendedOrder, urgency), trends (array), cashFlowImpact (number).
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a predictive analytics expert. Respond in valid JSON only.' },
                    { role: 'user', content: prompt }
                ],
                response_format: { type: 'json_object' },
                temperature: 0.5
            });

            return JSON.parse(response.choices[0].message.content);
        } catch (error) {
            logger.error('AI Prediction Error:', error);
            return { predictions: [], trends: [], cashFlowImpact: 0 };
        }
    }

    /**
     * Automated Report Generation
     * Generate natural language reports from data
     */
    async generateReport(reportType, data, period) {
        const prompt = `
You are StockGuardPro AI Report Generator. Create a professional business report.

Report Type: ${reportType}
Period: ${period}
Data:
${JSON.stringify(data)}

Generate a comprehensive report with:
1. Executive Summary
2. Key Metrics
3. Trends Analysis
4. Issues & Risks
5. Recommendations
6. Next Steps

Format as plain text with clear sections and bullet points.
`;

        try {
            const response = await this.openai.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are a professional business report writer.' },
                    { role: 'user', content: prompt }
                ],
                temperature: 0.7,
                max_tokens: 2000
            });

            return response.choices[0].message.content;
        } catch (error) {
            logger.error('AI Report Generation Error:', error);
            return 'Report generation failed. Please try again later.';
        }
    }

    getFallbackInsights(data) {
        return {
            insights: [
                `You have ${data.inventory?.totalItems || 0} items in inventory`,
                `Attendance rate is ${data.attendance?.attendanceRate || 0}%`,
                `${data.withdrawals?.pending || 0} withdrawals pending approval`
            ],
            risks: [
                data.inventory?.lowStock > 0 ? `${data.inventory.lowStock} items running low on stock` : 'No immediate stock risks',
                data.salary?.disputed > 0 ? `${data.salary.disputed} salary disputes need attention` : 'No salary disputes'
            ],
            recommendations: [
                'Review low stock items and place reorders',
                'Monitor attendance trends for absenteeism',
                'Process pending withdrawals promptly'
            ],
            predictions: [
                'Inventory levels stable for next 30 days',
                'Attendance expected to maintain current levels'
            ],
            actionItems: [
                { priority: 'high', action: 'Review low stock alerts', deadline: 'Today' },
                { priority: 'medium', action: 'Process pending withdrawals', deadline: 'This week' }
            ]
        };
    }
}

module.exports = new AIAssistant();
