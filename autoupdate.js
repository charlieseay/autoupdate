
// autoupdate.js
const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
const cdnjsUpdater = require('./updaters/cdnjs');
const config = require('./config');

// --- NEW HELPER FUNCTIONS FOR ROBUST RETRY LOGIC ---

/**
 * Asynchronously waits for a specified duration.
 * @param {number} ms - The number of milliseconds to sleep.
 * @returns {Promise<void>} A Promise that resolves after the specified delay.
 */
async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retries an asynchronous task with exponential backoff and jitter.
 * @param {Function} task - The asynchronous function to execute and retry.
 * @param {number} [maxAttempts=5] - The maximum number of times to attempt the task.
 * @param {number} [initialDelayMs=1000] - The initial delay in milliseconds before the first retry.
 * @returns {Promise<void>} A Promise that resolves if the task succeeds, or rejects if all attempts fail.
 */
async function retry(task, maxAttempts = 5, initialDelayMs = 1000) {
  let attempt = 0;
  while (attempt < maxAttempts) {
    try {
      await task();
      if (attempt > 0) { // Only log success after retries if it wasn't the first attempt
        console.log(`Retry attempt ${attempt + 1} successful.`);
      }
      return; // Task succeeded, exit retry loop
    } catch (error) {
      attempt++;
      if (attempt >= maxAttempts) {
        console.error(`Task failed after ${maxAttempts} attempts: ${error.message}`);
        throw error; // Re-throw the last error if all attempts fail
      }
      // Exponential backoff with jitter: delay = initialDelay * 2^(attempt-1) + random_jitter
      const delay = initialDelayMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 500);
      console.warn(`Retry attempt ${attempt} failed: ${error.message}. Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }
}
// --- END NEW HELPER FUNCTIONS ---


// EXISTING FUNCTION: Orchestrates calls to individual updaters.
// Modified to simply throw errors to be caught by the new retry wrapper.
async function runUpdaters() {
  console.log('Checking for updates...');
  console.log('Running Git updater...');
  await gitUpdater.update();
  console.log('Running NPM updater...');
  await npmUpdater.update();
  console.log('Running CDNJS updater...');
  await cdnjsUpdater.update();
  console.log('All individual updaters completed successfully for this attempt.');
}

// MODIFIED ENTRY POINT: Wraps the update process with the new retry logic.
async function initAutoUpdate() {
  console.log('Starting GitHub auto-update process...');
  // Use configuration values if available, otherwise fall back to sensible defaults.
  const MAX_UPDATE_ATTEMPTS = config.autoUpdateMaxRetries || 5;
  const INITIAL_RETRY_DELAY_MS = config.autoUpdateInitialRetryDelayMs || 1000; // 1 second

  try {
    // Wrap the entire sequence of updater calls in the retry mechanism.
    await retry(runUpdaters, MAX_UPDATE_ATTEMPTS, INITIAL_RETRY_DELAY_MS);
    console.log('Auto-update process finished successfully after all retries (if any).');
  } catch (finalError) {
    console.error('Auto-update process ultimately failed after all retry attempts:', finalError.message);
    process.exit(1); // Indicate failure to the system
  }
}

// Start the auto-update process.
initAutoUpdate();
    