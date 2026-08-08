
// autoupdate.js
const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
const cdnjsUpdater = require('./updaters/cdnjs');
const config = require('./config'); // Assuming config exists and might contain update settings

// --- EXISTING FUNCTIONALITY - PRESERVED ---
/**
 * Attempts to perform a single update operation using the configured method.
 * This function encapsulates the actual update logic and is designed to be retried.
 * @returns {Promise<boolean>} True if the single update attempt was successful, false otherwise.
 */
async function attemptUpdate() {
  console.log(`[${new Date().toISOString()}] Starting single auto-update attempt.`);
  try {
    // Determine which updater to use based on config.updateMethod.
    // This is the core update logic that is being preserved.
    if (config.updateMethod === 'git') {
      console.log('Using Git updater...');
      await gitUpdater.update();
      console.log('Git update successful.');
    } else if (config.updateMethod === 'npm') {
      console.log('Using NPM updater...');
      await npmUpdater.update();
      console.log('NPM update successful.');
    } else if (config.updateMethod === 'cdnjs') {
      console.log('Using CDNJS updater...');
      await cdnjsUpdater.update();
      console.log('CDNJS update successful.');
    } else {
      console.warn('No specific update method configured or supported. Skipping update.');
      // If no method is configured, consider it a success for graceful operation.
      return true;
    }
    console.log(`[${new Date().toISOString()}] Single auto-update attempt completed successfully.`);
    return true;
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Single auto-update attempt failed:`, error.message);
    // Log stack trace for more detailed debugging in case of failure.
    console.error(error.stack);
    return false;
  }
}

// --- MODIFIED FUNCTION - ADDED RETRY LOGIC ---
/**
 * Runs the GitHub auto-updater with a retry mechanism.
 * This function orchestrates the update process, including retries on failure.
 */
async function runAutoUpdater() {
  console.log(`[${new Date().toISOString()}] Initializing GitHub auto-updater with retry mechanism.`);

  // --- CHANGE: Added retry parameters, defaulting if not in config ---
  // These parameters can be configured in config.js (e.g., config.updateRetries)
  // or they will use the default values provided here.
  const MAX_RETRIES = config.updateRetries || 3; // Default to 3 retries (total 4 attempts)
  const RETRY_DELAY_MS = config.updateRetryDelayMs || 5000; // Default to 5 seconds delay
  // --- END CHANGE ---

  let success = false;
  // Loop for initial attempt + MAX_RETRIES additional attempts
  for (let i = 0; i <= MAX_RETRIES; i++) {
    if (i > 0) {
      console.log(`[${new Date().toISOString()}] Retrying update (attempt ${i + 1}/${MAX_RETRIES + 1}). Waiting ${RETRY_DELAY_MS / 1000} seconds...`);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS)); // Wait before retrying
    }

    success = await attemptUpdate(); // Execute the core update logic
    if (success) {
      console.log(`[${new Date().toISOString()}] GitHub auto-updater finished successfully after ${i + 1} attempt(s).`);
      break; // Exit loop on first successful attempt
    } else if (i < MAX_RETRIES) {
      console.warn(`[${new Date().toISOString()}] Update attempt ${i + 1} failed. Will retry.`);
    } else {
      console.error(`[${new Date().toISOString()}] All ${MAX_RETRIES + 1} update attempts failed.`);
    }
  }

  if (!success) {
    console.error(`[${new Date().toISOString()}] GitHub auto-updater ultimately failed after multiple attempts.`);
  }
}

// --- EXISTING EXPORT/MAIN EXECUTION LOGIC - PRESERVED ---
// This block ensures that runAutoUpdater is called when the script is executed directly.
if (require.main === module) {
  runAutoUpdater();
}

// Export functions for potential external use or testing.
module.exports = {
  runAutoUpdater,
  attemptUpdate
};
    