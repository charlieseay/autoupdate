
// autoupdate.js

const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
const cdnjsUpdater = require('./updaters/cdnjs');
// const config = require('./config'); // Assuming config might be used for intervals etc.

// NEW: Module-level flag acting as a mutex to prevent concurrent update operations.
let isUpdateInProgress = false;

/**
 * Orchestrates the execution of all registered updaters.
 * This function encapsulates the core update logic that was likely present
 * in the original `startAutoUpdate` function.
 * It should only be called when the update lock is acquired.
 *
 * @returns {Promise<boolean>} True if the update cycle completed successfully, false otherwise.
 */
async function executeUpdateCycle() {
    console.log('[AutoUpdater] Starting core update cycle...');
    try {
        // EXISTING FUNCTIONALITY PRESERVED: Execute updaters sequentially
        // Assuming each updater has an async 'update' method
        console.log('[AutoUpdater] Running Git updater...');
        await gitUpdater.update();
        console.log('[AutoUpdater] Running NPM updater...');
        await npmUpdater.update();
        console.log('[AutoUpdater] Running CDNJS updater...');
        await cdnjsUpdater.update();

        console.log('[AutoUpdater] Core update cycle completed successfully.');
        return true; // Indicate success
    } catch (error) {
        console.error(`[AutoUpdater] Core update cycle failed: ${error.message}`);
        // Log stack trace for better debugging
        console.error(error);
        return false; // Indicate failure
    }
}

/**
 * Initiates the auto-update process.
 * This function acts as the public entry point and now manages the update lock
 * to ensure only one update process runs at a time.
 */
async function startAutoUpdate() { // MODIFIED: Made async for better lock management
    if (isUpdateInProgress) {
        console.warn('[AutoUpdater] Auto-update already in progress. Skipping this request to prevent conflicts.');
        return;
    }

    // NEW: Acquire the lock before starting the update process
    isUpdateInProgress = true;
    console.log('[AutoUpdater] Acquired update lock. Initiating auto-update process...');

    try {
        // NEW: Call the extracted core update logic
        const success = await executeUpdateCycle();
        if (!success) {
            console.error('[AutoUpdater] Auto-update process finished with failures.');
        } else {
            console.log('[AutoUpdater] Auto-update process completed successfully.');
        }
    } catch (err) {
        // This catch block handles any unexpected errors that might escape executeUpdateCycle
        // or occur during the async flow of startAutoUpdate itself.
        console.error('[AutoUpdater] An unhandled error occurred during the update process:', err);
    } finally {
        // NEW: Ensure the lock is always released, regardless of success or failure
        isUpdateInProgress = false;
        console.log('[AutoUpdater] Released update lock.');
    }
}

// EXISTING: Export the main function
module.exports = {
    startAutoUpdate
};
    