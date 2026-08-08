
const path = require('path');
const fs = require('fs');
const config = require('./config');
const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
// Other updaters (e.g., cdnjsUpdater) could be imported here if needed,
// but for this example, we focus on git and npm.

/**
 * Contains the core logic for performing a single update attempt.
 * This function is designed to be retried if it fails.
 * It selects the appropriate updater based on configuration and executes it.
 * @returns {Promise<void>} A promise that resolves if the update is successful,
 *   or rejects with an error if the update fails.
 */
async function runUpdateLogic() {
    console.log('Executing core update logic...');
    // This section preserves the existing update method selection logic.
    if (config.updateMethod === 'git') {
        console.log('Attempting Git update using updaters/git.js...');
        await gitUpdater.update();
    } else if (config.updateMethod === 'npm') {
        console.log('Attempting NPM update using updaters/npm.js...');
        await npmUpdater.update();
    } else {
        // If no specific update method is configured or supported,
        // we log a warning but consider this attempt 'successful' in that
        // it didn't encounter an error with a chosen method.
        console.warn('No specific update method configured or supported. Skipping update for this cycle.');
        return;
    }
    console.log('Core update logic completed successfully.');
}

/**
 * Orchestrates the auto-update process, including retry logic with exponential backoff.
 * This function will attempt to run the update logic multiple times if it fails,
 * respecting the configured maximum retries and backoff intervals.
 * @returns {Promise<void>} A promise that resolves if the update (eventually) succeeds,
 *   or rejects if all retry attempts are exhausted without success.
 */
async function startAutoUpdateCycle() {
    // Retrieve retry configuration, providing robust defaults if not defined.
    const maxRetries = config.autoUpdaterMaxRetries !== undefined ? config.autoUpdaterMaxRetries : 3;
    const initialBackoffMs = config.autoUpdaterInitialBackoffMs !== undefined ? config.autoUpdaterInitialBackoffMs : 5000;

    // Loop for the initial attempt + maxRetries subsequent attempts.
    // If maxRetries is 0, the loop runs once (attempt = 1).
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
        console.log(`\n--- Starting auto-update cycle (Attempt ${attempt} of ${maxRetries + 1}) ---`);
        try {
            await runUpdateLogic();
            console.log('Auto-update completed successfully after one or more attempts.');
            return; // Exit function on success
        } catch (error) {
            console.error(`Auto-update failed on attempt ${attempt}: ${error.message}`);
            // Log stack trace for better debugging
            if (error.stack) {
                console.error(error.stack);
            }

            // Check if more retries are allowed
            if (attempt <= maxRetries) {
                // Calculate exponential backoff: initialBackoffMs * (2^(attempt-1))
                // For attempt 1 (first retry), power is 0, so backoff is initial.
                // For attempt 2 (second retry), power is 1, so backoff is initial * 2.
                const backoffMs = initialBackoffMs * Math.pow(2, attempt - 1);
                console.log(`Waiting for ${backoffMs / 1000} seconds before next retry...`);
                await new Promise(resolve => setTimeout(resolve, backoffMs));
            } else {
                console.error(`All ${maxRetries + 1} auto-update attempts exhausted. Update failed permanently.`);
                // Re-throw the original error to indicate definitive failure to any caller
                throw error; 
            }
        }
    }
}

module.exports = { startAutoUpdateCycle };
    