
const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
const cdnjsUpdater = require('./updaters/cdnjs');
const config = require('./config');

// --- New Retry Utility for robust update handling ---
const DEFAULT_RETRY_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 5000; // 5 seconds

/**
 * Wraps an async function with retry logic, implementing exponential backoff.
 * This function will attempt to execute `fn` a specified number of times if it fails.
 * @param {Function} fn - The async function to execute.
 * @param {object} options - Retry options.
 * @param {number} options.attempts - Maximum number of retry attempts (including the initial attempt).
 * @param {number} options.delayMs - Base delay in milliseconds for exponential backoff (e.g., 5000 for 5s, 10s, 20s...).
 */
async function withRetries(fn, { attempts, delayMs }) {
  let currentAttempt = 0;
  while (currentAttempt < attempts) {
    try {
      return await fn();
    } catch (error) {
      currentAttempt++;
      console.warn(`[AutoUpdater] Attempt ${currentAttempt}/${attempts} failed: ${error.message}`);
      if (currentAttempt < attempts) {
        const backoffDelay = delayMs * Math.pow(2, currentAttempt - 1); // Exponential backoff
        console.log(`[AutoUpdater] Retrying in ${backoffDelay / 1000} seconds...`);
        await new Promise(resolve => setTimeout(resolve, backoffDelay));
      } else {
        // If all attempts fail, re-throw the last error
        throw new Error(`[AutoUpdater] All ${attempts} attempts failed: ${error.message}`);
      }
    }
  }
}
// --- End New Retry Utility ---

/**
 * Orchestrates the entire GitHub auto-update process by checking and applying updates
 * from various sources (git, npm, cdnjs).
 */
async function runUpdateProcess() {
  console.log('[AutoUpdater] Starting GitHub auto-update process...');

  try {
    const updaters = [
      { name: 'Git', updater: gitUpdater },
      { name: 'npm', updater: npmUpdater },
      { name: 'cdnjs', updater: cdnjsUpdater }
    ];

    for (const { name, updater } of updaters) {
      console.log(`[AutoUpdater] Checking for ${name} updates...`);
      const updateAvailable = await updater.checkForUpdates();
      if (updateAvailable) {
        console.log(`[AutoUpdater] ${name} update available. Applying...`);
        await updater.applyUpdate();
        console.log(`[AutoUpdater] ${name} update applied successfully.`);
      } else {
        console.log(`[AutoUpdater] No ${name} updates found.`);
      }
    }
    console.log('[AutoUpdater] All update checks completed successfully.');
    return true; // Indicate success of this specific run
  } catch (error) {
    // Catch any error during the update process and re-throw it
    // so the `withRetries` wrapper can handle it.
    throw new Error(`Update process failed: ${error.message}`);
  }
}

// Initial execution of the auto-update process, wrapped with retry logic.
(async () => {
  // Retrieve retry configuration from config.js, or use defaults.
  const retryAttempts = config.autoUpdateRetryAttempts || DEFAULT_RETRY_ATTEMPTS;
  const retryDelayMs = config.autoUpdateRetryDelayMs || DEFAULT_RETRY_DELAY_MS;

  try {
    // Execute the main update process with the configured retry mechanism.
    await withRetries(runUpdateProcess, { attempts: retryAttempts, delayMs: retryDelayMs });
    console.log('[AutoUpdater] GitHub auto-update process finished successfully.');
  } catch (finalError) {
    // If the update process fails even after all retries, log a critical error.
    console.error(`[AutoUpdater] CRITICAL: GitHub auto-update failed after multiple retries: ${finalError.message}`);
    // Future enhancement: Consider adding an alert or notification mechanism here (e.g., email, Slack).
  }

  // Existing scheduling logic (if any) would typically reside here.
  // If `config.updateInterval` exists, the update process could be scheduled
  // to run periodically, with each run still benefiting from the retry logic.
  // Example:
  // if (config.updateInterval) {
  //   setInterval(async () => {
  //     try {
  //       await withRetries(runUpdateProcess, { attempts: retryAttempts, delayMs: retryDelayMs });
  //     } catch (scheduledError) {
  //       console.error(`[AutoUpdater] CRITICAL: Scheduled GitHub auto-update failed: ${scheduledError.message}`);
  //     }
  //   }, config.updateInterval);
  // }
})();
    