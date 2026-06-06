/**
 * StockGuardPro WhatsApp Integration Module
 * Sends receipts, notifications, and alerts via WhatsApp Business API
 * 
 * Features:
 * - Auto-send receipt to buyer after purchase
 * - Stock alerts to managers
 * - Attendance reminders to employees
 * - Withdrawal notifications
 */

const logger = require('./logger');

class WhatsAppService {
    constructor() {
        this.baseURL = 'https://graph.facebook.com/v18.0';
        this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
        this.enabled = !!(this.phoneNumberId && this.accessToken);
    }

    /**
     * Send a WhatsApp message using Meta Cloud API
     */
    async sendMessage(to, message, templateName = null) {
        if (!this.enabled) {
            logger.warn('WhatsApp not configured. Message not sent.');
            return { success: false, error: 'WhatsApp not configured' };
        }

        // Format phone number (remove non-digits, ensure country code)
        const formattedPhone = this.formatPhoneNumber(to);

        try {
            let payload;

            if (templateName) {
                // Use approved template
                payload = {
                    messaging_product: 'whatsapp',
                    recipient_type: 'individual',
                    to: formattedPhone,
                    type: 'template',
                    template: {
                        name: templateName,
                        language: { code: 'en' },
                        components: message.components || []
                    }
                };
            } else {
                // Free-form message (only works within 24h window)
                payload = {
                    messaging_product: 'whatsapp',
                    recipient_type: 'individual',
                    to: formattedPhone,
                    type: 'text',
                    text: { 
                        body: message,
                        preview_url: false
                    }
                };
            }

            const response = await fetch(
                `${this.baseURL}/${this.phoneNumberId}/messages`,
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message || 'WhatsApp API error');
            }

            logger.info(`WhatsApp message sent to ${formattedPhone}`, { messageId: data.messages?.[0]?.id });
            return { success: true, messageId: data.messages?.[0]?.id };
        } catch (error) {
            logger.error('WhatsApp Send Error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Send a receipt to buyer via WhatsApp
     * Automatically triggered after every receipt is generated
     */
    async sendReceipt(receipt, customerPhone) {
        if (!customerPhone) {
            logger.info('No customer phone provided, skipping WhatsApp receipt');
            return { success: false, error: 'No phone number' };
        }

        const itemsList = receipt.items.map(item => 
            `• ${item.itemName} x${item.quantity} = ${this.formatCurrency(item.totalPrice)}`
        ).join('\n');

        const message = `
🧾 *RECEIPT - ${receipt.receiptId}*

*Store:* ${receipt.storeLocation}
*Date:* ${new Date(receipt.createdAt).toLocaleString()}
*Sold By:* ${receipt.soldByName}

*Items:*
${itemsList}

*Subtotal:* ${this.formatCurrency(receipt.subtotal)}
*Tax:* ${this.formatCurrency(receipt.totalTax)}
*Total:* ${this.formatCurrency(receipt.totalAmount)}
*Payment:* ${receipt.paymentMethod.toUpperCase()}

Thank you for your business! 🙏
_StockGuardPro - Secure Stock Control_
        `.trim();

        return this.sendMessage(customerPhone, message);
    }

    /**
     * Send stock alert to manager/employer
     */
    async sendStockAlert(item, recipientPhone) {
        const message = `
⚠️ *LOW STOCK ALERT*

Item: *${item.name}* (${item.itemCode})
Current Stock: *${item.quantity} ${item.unit}*
Minimum Level: ${item.minStockLevel}
Reorder Point: ${item.reorderPoint}
Location: ${item.location?.warehouse || 'N/A'}

Please reorder soon to avoid stockout!

_StockGuardPro AI_
        `.trim();

        return this.sendMessage(recipientPhone, message);
    }

    /**
     * Send withdrawal notification
     */
    async sendWithdrawalNotification(withdrawal, recipientPhone, type = 'new') {
        let message;

        if (type === 'new') {
            message = `
📦 *NEW WITHDRAWAL REQUEST*

ID: ${withdrawal.withdrawalId}
Store: ${withdrawal.storeLocation}
Items: ${withdrawal.totalItems} items
Total Value: ${this.formatCurrency(withdrawal.totalCost)}
Requested By: ${withdrawal.requesterName}

Please review and approve.

_StockGuardPro_
            `.trim();
        } else if (type === 'approved') {
            message = `
✅ *WITHDRAWAL APPROVED*

ID: ${withdrawal.withdrawalId}
Approved By: ${withdrawal.approvals?.[withdrawal.approvals.length - 1]?.approverName || 'Manager'}

Stockhouse can now confirm and dispatch.

_StockGuardPro_
            `.trim();
        } else if (type === 'dispatched') {
            message = `
🚚 *WITHDRAWAL DISPATCHED*

ID: ${withdrawal.withdrawalId}
Confirmed By: ${withdrawal.stockhouse?.confirmedBy ? 'Stock Controller' : 'N/A'}
Collector: ${withdrawal.authorizedCollector?.name || 'N/A'}

Items are on their way to ${withdrawal.storeLocation}!

_StockGuardPro_
            `.trim();
        }

        return this.sendMessage(recipientPhone, message);
    }

    /**
     * Send attendance reminder to employee
     */
    async sendAttendanceReminder(employeePhone, employeeName, type = 'clock_in') {
        let message;

        if (type === 'clock_in') {
            message = `
⏰ *GOOD MORNING ${employeeName.toUpperCase()}!*

Don't forget to clock in for today using your fingerprint.

Time: ${new Date().toLocaleTimeString()}

Tap the link to clock in: [Clock In Link]

_StockGuardPro Attendance System_
            `.trim();
        } else if (type === 'clock_out') {
            message = `
🌆 *END OF DAY REMINDER*

Hi ${employeeName},

Please remember to clock out before leaving.

Current Time: ${new Date().toLocaleTimeString()}

_StockGuardPro Attendance System_
            `.trim();
        } else if (type === 'absence_warning') {
            message = `
⚠️ *ABSENCE NOTICE*

Hi ${employeeName},

You were marked absent today. If you have a valid reason, please submit it through the app immediately to avoid salary deductions.

_StockGuardPro HR System_
            `.trim();
        }

        return this.sendMessage(employeePhone, message);
    }

    /**
     * Send salary notification
     */
    async sendSalaryNotification(employeePhone, salary, type = 'paid') {
        let message;

        if (type === 'paid') {
            message = `
💰 *SALARY PAID!*

Period: ${salary.period}
Base Salary: ${this.formatCurrency(salary.baseSalary)}
Earnings: ${this.formatCurrency(salary.earnings?.totalEarnings || 0)}
Deductions: ${this.formatCurrency(salary.totalDeductions)}
Net Salary: *${this.formatCurrency(salary.netSalary)}*

Payment Method: ${salary.payment?.paymentMethod || 'Bank Transfer'}
Status: ✅ PAID

Thank you for your hard work! 🎉

_StockGuardPro Payroll_
            `.trim();
        } else if (type === 'dispute_resolved') {
            message = `
✅ *SALARY DISPUTE RESOLVED*

Your salary dispute has been reviewed and resolved.

Updated Net Salary: *${this.formatCurrency(salary.netSalary)}*

Please check the app for details.

_StockGuardPro HR System_
            `.trim();
        }

        return this.sendMessage(employeePhone, message);
    }

    /**
     * Send message notification
     */
    async sendMessageNotification(recipientPhone, senderName, subject, messagePreview) {
        const message = `
📩 *NEW MESSAGE*

From: ${senderName}
Subject: ${subject}

${messagePreview.substring(0, 100)}${messagePreview.length > 100 ? '...' : ''}

Tap to read and respond in the StockGuardPro app.

_StockGuardPro Communication_
        `.trim();

        return this.sendMessage(recipientPhone, message);
    }

    /**
     * Format phone number for WhatsApp API
     */
    formatPhoneNumber(phone) {
        // Remove all non-digit characters
        let cleaned = phone.replace(/\D/g, '');

        // Ensure it starts with country code (assume +234 for Nigeria if no country code)
        if (cleaned.length === 10 && cleaned.startsWith('0')) {
            cleaned = '234' + cleaned.substring(1);
        } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
            cleaned = '234' + cleaned.substring(1);
        } else if (!cleaned.startsWith('234') && cleaned.length === 10) {
            cleaned = '234' + cleaned;
        }

        return cleaned;
    }

    /**
     * Format currency
     */
    formatCurrency(amount) {
        if (amount === null || amount === undefined) return '₦0.00';
        return '₦' + parseFloat(amount).toLocaleString('en-NG', { 
            minimumFractionDigits: 2, 
            maximumFractionDigits: 2 
        });
    }

    /**
     * Verify webhook signature (for receiving messages)
     */
    verifyWebhookSignature(body, signature) {
        const crypto = require('crypto');
        const expected = crypto
            .createHmac('sha256', process.env.WHATSAPP_APP_SECRET)
            .update(body, 'utf8')
            .digest('hex');
        return crypto.timingSafeEqual(
            Buffer.from(signature), 
            Buffer.from(expected)
        );
    }
}

module.exports = new WhatsAppService();
