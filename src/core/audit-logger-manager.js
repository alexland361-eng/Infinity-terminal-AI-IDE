const EventEmitter = require('events');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const os = require('os');

class AuditLoggerManager extends EventEmitter {
    constructor() {
        super();
        this.isInitialized = false;
        this.isLoggingActive = true;
        this.logEntries = new Map();
        this.logRetentionDays = 90;
        this.maxLogEntries = 100000;
        this.encryptionEnabled = true;
        this.encryptionKey = null;
        this.logLevel = 'info';

        // Log levels
        this.logLevels = {
            DEBUG: 'debug',
            INFO: 'info',
            WARN: 'warn',
            ERROR: 'error',
            CRITICAL: 'critical'
        };

        // Event categories
        this.eventCategories = {
            TERMINAL: 'terminal',
            SECURITY: 'security',
            SYSTEM: 'system',
            USER: 'user',
            NETWORK: 'network',
            FILESYSTEM: 'filesystem',
            PROCESS: 'process',
            AI: 'ai',
            SETTINGS: 'settings',
            PLUGIN: 'plugin'
        };

        // Event types
        this.eventTypes = {
            // Terminal events
            COMMAND_EXECUTED: 'command_executed',
            COMMAND_FAILED: 'command_failed',
            TERMINAL_CREATED: 'terminal_created',
            TERMINAL_CLOSED: 'terminal_closed',
            TAB_SWITCHED: 'tab_switched',

            // Security events
            LOGIN_SUCCESS: 'login_success',
            LOGIN_FAILED: 'login_failed',
            LOGOUT: 'logout',
            PERMISSION_DENIED: 'permission_denied',
            SECURITY_VIOLATION: 'security_violation',
            MALWARE_DETECTED: 'malware_detected',
            SANDBOX_VIOLATION: 'sandbox_violation',

            // System events
            SYSTEM_STARTUP: 'system_startup',
            SYSTEM_SHUTDOWN: 'system_shutdown',
            UPDATE_INSTALLED: 'update_installed',
            BACKUP_CREATED: 'backup_created',
            ERROR_OCCURRED: 'error_occurred',

            // User events
            FILE_OPENED: 'file_opened',
            FILE_SAVED: 'file_saved',
            FILE_DELETED: 'file_deleted',
            SETTINGS_CHANGED: 'settings_changed',
            THEME_CHANGED: 'theme_changed',

            // Network events
            NETWORK_CONNECTED: 'network_connected',
            NETWORK_DISCONNECTED: 'network_disconnected',
            WIFI_SCANNED: 'wifi_scanned',
            WIFI_CONNECTED: 'wifi_connected',

            // Filesystem events
            FILE_CREATED: 'file_created',
            FILE_MODIFIED: 'file_modified',
            FILE_ACCESSED: 'file_accessed',
            DIRECTORY_CREATED: 'directory_created',
            DIRECTORY_DELETED: 'directory_deleted',

            // Process events
            PROCESS_STARTED: 'process_started',
            PROCESS_TERMINATED: 'process_terminated',
            SANDBOX_CREATED: 'sandbox_created',
            SANDBOX_DESTROYED: 'sandbox_destroyed',

            // AI events
            AI_MODEL_LOADED: 'ai_model_loaded',
            AI_QUERY_EXECUTED: 'ai_query_executed',
            AI_RESPONSE_GENERATED: 'ai_response_generated',
            AI_ERROR_OCCURRED: 'ai_error_occurred',

            // Plugin events
            PLUGIN_INSTALLED: 'plugin_installed',
            PLUGIN_UNINSTALLED: 'plugin_uninstalled',
            PLUGIN_ENABLED: 'plugin_enabled',
            PLUGIN_DISABLED: 'plugin_disabled'
        };

        // Export formats
        this.exportFormats = {
            JSON: 'json',
            CSV: 'csv',
            XML: 'xml',
            ENCRYPTED: 'encrypted'
        };

        // Monitoring intervals
        this.monitoringInterval = null;
        this.cleanupInterval = 24 * 60 * 60 * 1000; // 24 hours
    }

    async initialize() {
        try {
            // Load saved audit logs
            await this.loadAuditLogs();

            // Generate encryption key if needed
            if (this.encryptionEnabled && !this.encryptionKey) {
                this.encryptionKey = await this.generateEncryptionKey();
            }

            // Set up monitoring
            this.setupMonitoring();

            // Create log directories
            await this.createLogDirectories();

            // Log system startup
            await this.logEvent({
                category: this.eventCategories.SYSTEM,
                type: this.eventTypes.SYSTEM_STARTUP,
                message: 'Audit Logger Manager initialized',
                details: {
                    version: require('../../package.json').version,
                    platform: os.platform(),
                    arch: os.arch(),
                    hostname: os.hostname()
                }
            });

            this.isInitialized = true;
            console.log('Audit Logger Manager initialized');
        } catch (error) {
            console.error('Failed to initialize Audit Logger Manager:', error);
            throw error;
        }
    }

    async loadAuditLogs() {
        try {
            // Use a fallback path if electron is not available
            let logsPath;
            try {
                logsPath = path.join(require('electron').app.getPath('userData'), 'audit-logs.json');
            } catch (error) {
                // Fallback to current directory if electron is not available
                logsPath = path.join(process.cwd(), 'data', 'audit-logs.json');
            }

            try {
                const data = await fs.readFile(logsPath, 'utf8');
                const savedLogs = JSON.parse(data);

                // Load saved logs
                if (savedLogs.entries) {
                    this.logEntries = new Map(savedLogs.entries);
                }

                console.log('Audit logs loaded');
            } catch (error) {
                console.log('No saved audit logs found, starting fresh');
            }
        } catch (error) {
            console.error('Failed to load audit logs:', error);
        }
    }

    async saveAuditLogs() {
        try {
            // Use a fallback path if electron is not available
            let logsPath;
            try {
                logsPath = path.join(require('electron').app.getPath('userData'), 'audit-logs.json');
            } catch (error) {
                // Fallback to current directory if electron is not available
                logsPath = path.join(process.cwd(), 'data', 'audit-logs.json');
            }

            const data = {
                entries: Array.from(this.logEntries.entries()),
                timestamp: Date.now(),
                metadata: {
                    totalEntries: this.logEntries.size,
                    retentionDays: this.logRetentionDays,
                    encryptionEnabled: this.encryptionEnabled
                }
            };

            await fs.writeFile(logsPath, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Failed to save audit logs:', error);
        }
    }

    async generateEncryptionKey() {
        try {
            // Generate a 256-bit key for AES-256
            return crypto.randomBytes(32);
        } catch (error) {
            console.error('Failed to generate encryption key:', error);
            return null;
        }
    }

    setupMonitoring() {
        // Set up periodic cleanup
        setInterval(() => {
            this.cleanupOldLogs();
        }, this.cleanupInterval);
    }

    async createLogDirectories() {
        try {
            // Use a fallback path if electron is not available
            let logsDir;
            try {
                logsDir = path.join(require('electron').app.getPath('userData'), 'logs');
            } catch (error) {
                // Fallback to current directory if electron is not available
                logsDir = path.join(process.cwd(), 'data', 'logs');
            }

            const auditDir = path.join(logsDir, 'audit');
            const exportsDir = path.join(logsDir, 'exports');

            // Ensure directories exist
            await fs.mkdir(logsDir, { recursive: true });
            await fs.mkdir(auditDir, { recursive: true });
            await fs.mkdir(exportsDir, { recursive: true });

            console.log('Log directories created');
        } catch (error) {
            console.error('Failed to create log directories:', error);
        }
    }

    async logEvent(eventData) {
        try {
            if (!this.isLoggingActive) return;

            const logEntry = {
                id: crypto.randomUUID(),
                timestamp: Date.now(),
                level: eventData.level || this.logLevels.INFO,
                category: typeof eventData.category === 'string' ? eventData.category.toLowerCase() : String(eventData.category).toLowerCase(),
                type: eventData.type || 'unknown',
                message: eventData.message || '',
                details: eventData.details || {},
                userId: eventData.userId || 'system',
                sessionId: eventData.sessionId || null,
                ipAddress: eventData.ipAddress || null,
                userAgent: eventData.userAgent || null,
                metadata: {
                    platform: os.platform(),
                    arch: os.arch(),
                    hostname: os.hostname(),
                    pid: process.pid,
                    memoryUsage: process.memoryUsage(),
                    uptime: process.uptime()
                }
            };

            // Add to in-memory storage
            this.logEntries.set(logEntry.id, logEntry);

            // Keep only recent entries
            if (this.logEntries.size > this.maxLogEntries) {
                const oldestKey = this.logEntries.keys().next().value;
                this.logEntries.delete(oldestKey);
            }

            // Write to file immediately for critical events
            if (logEntry.level === this.logLevels.CRITICAL ||
                logEntry.level === this.logLevels.ERROR) {
                await this.writeLogToFile(logEntry);
            }

            // Emit log event
            this.emit('log-entry', logEntry);

            // Check for alerts
            await this.checkForAlerts(logEntry);

            return logEntry;

        } catch (error) {
            console.error('Failed to log event:', error);
            throw error;
        }
    }

    async writeLogToFile(logEntry) {
        try {
            // Use a fallback path if electron is not available
            let logsDir;
            try {
                logsDir = path.join(require('electron').app.getPath('userData'), 'logs', 'audit');
            } catch (error) {
                // Fallback to current directory if electron is not available
                logsDir = path.join(process.cwd(), 'data', 'logs', 'audit');
            }

            const dateStr = new Date(logEntry.timestamp).toISOString().split('T')[0];
            const logFile = path.join(logsDir, `audit-${dateStr}.log`);

            const logLine = JSON.stringify(logEntry) + '\n';

            // Encrypt if enabled
            let finalLogLine = logLine;
            if (this.encryptionEnabled && this.encryptionKey) {
                finalLogLine = this.encryptData(logLine) + '\n';
            }

            await fs.appendFile(logFile, finalLogLine);
        } catch (error) {
            console.error('Failed to write log to file:', error);
        }
    }

    encryptData(data) {
        try {
            if (!this.encryptionKey) return data;

            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipheriv('aes-256-cbc', this.encryptionKey, iv);
            let encrypted = cipher.update(data, 'utf8', 'hex');
            encrypted += cipher.final('hex');

            return iv.toString('hex') + ':' + encrypted;
        } catch (error) {
            console.error('Failed to encrypt data:', error);
            return data;
        }
    }

    decryptData(encryptedData) {
        try {
            if (!this.encryptionKey) return encryptedData;

            const parts = encryptedData.split(':');
            if (parts.length !== 2) return encryptedData;

            const iv = Buffer.from(parts[0], 'hex');
            const encrypted = parts[1];

            const decipher = crypto.createDecipheriv('aes-256-cbc', this.encryptionKey, iv);
            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            console.error('Failed to decrypt data:', error);
            return encryptedData;
        }
    }

    async checkForAlerts(logEntry) {
        // Placeholder for alert checking logic
        // This would check for security incidents, performance issues, etc.
    }

    async cleanupOldLogs() {
        try {
            const cutoffDate = Date.now() - (this.logRetentionDays * 24 * 60 * 60 * 1000);

            for (const [id, entry] of this.logEntries.entries()) {
                if (entry.timestamp < cutoffDate) {
                    this.logEntries.delete(id);
                }
            }

            console.log('Old logs cleaned up');
        } catch (error) {
            console.error('Failed to cleanup old logs:', error);
        }
    }

    getLogEntries(options = {}) {
        try {
            const limit = options.limit || 100;
            const offset = options.offset || 0;
            const category = options.category;
            const type = options.type;
            const userId = options.userId;
            const level = options.level;
            const startDate = options.startDate || 0;
            const endDate = options.endDate || Date.now();

            let entries = Array.from(this.logEntries.values());

            // Apply filters
            if (category) {
                entries = entries.filter(entry => entry.category === category);
            }
            if (type) {
                entries = entries.filter(entry => entry.type === type);
            }
            if (userId) {
                entries = entries.filter(entry => entry.userId === userId);
            }
            if (level) {
                entries = entries.filter(entry => entry.level === level);
            }
            if (startDate || endDate) {
                entries = entries.filter(entry =>
                    entry.timestamp >= startDate && entry.timestamp <= endDate
                );
            }

            // Sort by timestamp (most recent first)
            entries.sort((a, b) => b.timestamp - a.timestamp);

            // Apply pagination
            const paginatedEntries = entries.slice(offset, offset + limit);

            return {
                entries: paginatedEntries,
                total: entries.length,
                limit: limit,
                offset: offset
            };

        } catch (error) {
            console.error('Failed to get log entries:', error);
            return { entries: [], total: 0, limit: 0, offset: 0 };
        }
    }

    async exportLogs(filters = {}, format = 'json', filePath = null) {
        try {
            const logs = this.getLogEntries(filters).entries;

            if (!filePath) {
                const timestamp = new Date().toISOString().slice(0, 10);
                // Use a fallback path if electron is not available
                let exportsDir;
                try {
                    exportsDir = path.join(require('electron').app.getPath('userData'), 'logs', 'exports');
                } catch (error) {
                    // Fallback to current directory if electron is not available
                    exportsDir = path.join(process.cwd(), 'data', 'logs', 'exports');
                }
                filePath = path.join(exportsDir, `audit-export-${timestamp}.${format}`);
            }

            switch (format.toLowerCase()) {
                case 'json':
                    await fs.writeFile(filePath, JSON.stringify(logs, null, 2));
                    break;
                case 'csv':
                    const csvContent = this.convertToCSV(logs);
                    await fs.writeFile(filePath, csvContent);
                    break;
                default:
                    throw new Error(`Unsupported export format: ${format}`);
            }

            return filePath;
        } catch (error) {
            console.error('Failed to export logs:', error);
            throw error;
        }
    }

    convertToCSV(logs) {
        if (logs.length === 0) return '';

        const headers = ['ID', 'Timestamp', 'Level', 'Category', 'Type', 'Message', 'User ID', 'Session ID', 'IP Address', 'Details'];
        const rows = logs.map(log => [
            log.id,
            new Date(log.timestamp).toISOString(),
            log.level,
            log.category,
            log.type,
            `"${log.message.replace(/"/g, '""')}"`,
            log.userId,
            log.sessionId || '',
            log.ipAddress || '',
            `"${JSON.stringify(log.details).replace(/"/g, '""')}"`
        ]);

        return [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    async searchLogs(query) {
        try {
            const results = [];
            const searchTerm = query.toLowerCase();

            for (const [id, entry] of this.logEntries.entries()) {
                const searchableText = [
                    entry.message,
                    entry.category,
                    entry.type,
                    entry.userId,
                    JSON.stringify(entry.details)
                ].join(' ').toLowerCase();

                if (searchableText.includes(searchTerm)) {
                    results.push(entry);
                }
            }

            // Sort by timestamp (most recent first)
            results.sort((a, b) => b.timestamp - a.timestamp);

            return results;

        } catch (error) {
            console.error('Failed to search logs:', error);
            return [];
        }
    }

    async getLogStatistics(options = {}) {
        try {
            const startDate = options.startDate || 0;
            const endDate = options.endDate || Date.now();

            const stats = {
                totalEntries: 0,
                entriesByLevel: {},
                entriesByCategory: {},
                entriesByType: {},
                entriesByUser: {},
                timeRange: {
                    start: startDate,
                    end: endDate
                },
                averageEntriesPerDay: 0,
                mostActiveUser: null,
                mostCommonEventType: null,
                securityIncidents: 0,
                errorCount: 0
            };

            let entriesInRange = 0;
            const daysInRange = Math.max(1, (endDate - startDate) / (24 * 60 * 60 * 1000));

            for (const [id, entry] of this.logEntries.entries()) {
                if (entry.timestamp >= startDate && entry.timestamp <= endDate) {
                    entriesInRange++;

                    // Count by level
                    stats.entriesByLevel[entry.level] = (stats.entriesByLevel[entry.level] || 0) + 1;

                    // Count by category
                    stats.entriesByCategory[entry.category] = (stats.entriesByCategory[entry.category] || 0) + 1;

                    // Count by type
                    stats.entriesByType[entry.type] = (stats.entriesByType[entry.type] || 0) + 1;

                    // Count by user
                    stats.entriesByUser[entry.userId] = (stats.entriesByUser[entry.userId] || 0) + 1;

                    // Count security incidents
                    if (entry.category === this.eventCategories.SECURITY) {
                        stats.securityIncidents++;
                    }

                    // Count errors
                    if (entry.level === this.logLevels.ERROR || entry.level === this.logLevels.CRITICAL) {
                        stats.errorCount++;
                    }
                }
            }

            stats.totalEntries = entriesInRange;
            stats.averageEntriesPerDay = entriesInRange / daysInRange;

            // Find most active user
            let maxUserEntries = 0;
            for (const [userId, count] of Object.entries(stats.entriesByUser)) {
                if (count > maxUserEntries) {
                    maxUserEntries = count;
                    stats.mostActiveUser = userId;
                }
            }

            // Find most common event type
            let maxTypeEntries = 0;
            for (const [type, count] of Object.entries(stats.entriesByType)) {
                if (count > maxTypeEntries) {
                    maxTypeEntries = count;
                    stats.mostCommonEventType = type;
                }
            }

            return stats;

        } catch (error) {
            console.error('Failed to get log statistics:', error);
            return {};
        }
    }

    async setLogLevel(level) {
        if (Object.values(this.logLevels).includes(level)) {
            this.logLevel = level;
            await this.logEvent({
                category: this.eventCategories.SETTINGS,
                type: 'log_level_changed',
                message: `Log level changed to ${level}`,
                details: { oldLevel: this.logLevel, newLevel: level }
            });
        }
    }

    async setRetentionPolicy(days) {
        this.logRetentionDays = Math.max(1, Math.min(days, 365));
        await this.logEvent({
            category: this.eventCategories.SETTINGS,
            type: 'retention_policy_changed',
            message: `Log retention policy changed to ${this.logRetentionDays} days`,
            details: { retentionDays: this.logRetentionDays }
        });
    }

    async enableEncryption() {
        this.encryptionEnabled = true;
        if (!this.encryptionKey) {
            this.encryptionKey = await this.generateEncryptionKey();
        }
        await this.logEvent({
            category: this.eventCategories.SECURITY,
            type: 'encryption_enabled',
            message: 'Audit log encryption enabled',
            details: { encryptionEnabled: true }
        });
    }

    async disableEncryption() {
        this.encryptionEnabled = false;
        await this.logEvent({
            category: this.eventCategories.SECURITY,
            type: 'encryption_disabled',
            message: 'Audit log encryption disabled',
            details: { encryptionEnabled: false }
        });
    }

    getSystemStatus() {
        return {
            isInitialized: this.isInitialized,
            isLoggingActive: this.isLoggingActive,
            totalEntries: this.logEntries.size,
            logLevel: this.logLevel,
            retentionDays: this.logRetentionDays,
            encryptionEnabled: this.encryptionEnabled,
            maxLogEntries: this.maxLogEntries,
            supportedCategories: Object.values(this.eventCategories),
            supportedTypes: Object.values(this.eventTypes),
            supportedLevels: Object.values(this.logLevels),
            exportFormats: Object.values(this.exportFormats)
        };
    }

    async cleanup() {
        try {
            // Save final logs
            await this.saveAuditLogs();

            // Log system shutdown
            await this.logEvent({
                category: this.eventCategories.SYSTEM,
                type: this.eventTypes.SYSTEM_SHUTDOWN,
                message: 'Audit Logger Manager shutting down',
                details: {
                    totalEntries: this.logEntries.size,
                    uptime: process.uptime()
                }
            });

            console.log('Audit Logger Manager cleanup completed');
        } catch (error) {
            console.error('Failed to cleanup Audit Logger Manager:', error);
        }
    }
}

module.exports = new AuditLoggerManager();