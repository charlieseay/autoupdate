
module.exports = {
    updateInterval: 3600000, // 1 hour
    updateMethod: 'git', // or 'npm'
    // NEW: Auto-updater retry configuration
    autoUpdaterMaxRetries: 3, // Maximum number of times to retry a failed update attempt (0 means only one attempt, no retries)
    autoUpdaterInitialBackoffMs: 5000, // Initial delay in milliseconds before the first retry (5 seconds)
    // ... other config
};
    