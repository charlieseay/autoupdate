
// autoupdate.js
const config = require('./config');
const GitUpdater = require('./updaters/git');
const NpmUpdater = require('./updaters/npm');
const CdnjsUpdater = require('./updaters/cdnjs');

let currentUpdater = null; // Stores the active updater instance

/**
 * Initializes the appropriate updater based on configuration.
 * Provides defaults and robust error handling for missing/invalid configurations.
 * @returns {object|null} The initialized updater instance or null if initialization fails.
 */
function initializeUpdater() {
  const defaultMethod = 'npm'; // A sensible default update method
  let method = config.updateMethod || defaultMethod; // Use configured method or default

  // Validate the chosen update method against available updaters
  const availableMethods = ['git', 'npm', 'cdnjs'];
  if (!availableMethods.includes(method)) {
    console.warn(`[AutoUpdater] Configured update method '${method}' is unknown or unsupported. Falling back to default: '${defaultMethod}'.`);
    method = defaultMethod; // Fallback to default if configured method is invalid
  }

  let updaterInstance = null;
  let updaterConfig = null;

  try {
    switch (method) {
      case 'git':
        updaterConfig = config.git;
        if (!updaterConfig) {
          throw new Error('Git updater configuration is missing in config.js. Please provide `config.git` details.');
        }
        updaterInstance = new GitUpdater(updaterConfig);
        break;
      case 'npm':
        updaterConfig = config.npm;
        if (!updaterConfig) {
          throw new Error('NPM updater configuration is missing in config.js. Please provide `config.npm` details.');
        }
        updaterInstance = new NpmUpdater(updaterConfig);
        break;
      case 'cdnjs':
        updaterConfig = config.cdnjs;
        if (!updaterConfig) {
          throw new Error('CDNJS updater configuration is missing in config.js. Please provide `config.cdnjs` details.');
        }
        updaterInstance = new CdnjsUpdater(updaterConfig);
        break;
      default:
        // This case should ideally not be reached due to the early validation check
        throw new Error(`[AutoUpdater] An unhandled update method '${method}' was encountered after validation.`);
    }
    console.log(`[AutoUpdater] Successfully initialized updater with method: '${method}'.`);
    return updaterInstance;
  } catch (error) {
    console.error(`[AutoUpdater] Failed to initialize updater for method '${method}': ${error.message}`);
    return null; // Return null if initialization fails
  }
}

/**
 * Starts the auto-update process.
 */
function startAutoUpdate() {
  console.log('[AutoUpdater] Attempting to start the auto-update process...');
  currentUpdater = initializeUpdater(); // Initialize the updater

  if (currentUpdater && typeof currentUpdater.start === 'function') {
    try {
      currentUpdater.start(); // Call the start method of the initialized updater
      console.log('[AutoUpdater] Auto-update process started successfully.');
    } catch (error) {
      console.error(`[AutoUpdater] Error encountered while starting updater: ${error.message}`);
      currentUpdater = null; // Clear the updater reference if it failed to start
    }
  } else if (currentUpdater) {
    // This case covers an initialized updater that somehow lacks a 'start' method
    console.error('[AutoUpdater] Initialized updater instance does not have a callable "start" method.');
    currentUpdater = null;
  } else {
    // This case covers scenarios where initializeUpdater returned null
    console.error('[AutoUpdater] Auto-update process could not be started due to initialization failure.');
  }
}

/**
 * Stops the currently active auto-update process, if any.
 */
function stopAutoUpdate() {
  if (currentUpdater && typeof currentUpdater.stop === 'function') {
    console.log('[AutoUpdater] Attempting to stop the auto-update process...');
    try {
      currentUpdater.stop(); // Call the stop method of the active updater
      console.log('[AutoUpdater] Auto-update process stopped successfully.');
    } catch (error) {
      console.error(`[AutoUpdater] Error encountered while stopping updater: ${error.message}`);
    }
    currentUpdater = null; // Clear the updater reference after stopping
  } else if (currentUpdater) {
    console.warn('[AutoUpdater] Current updater instance does not have a callable "stop" method or is already stopped.');
    currentUpdater = null;
  } else {
    console.log('[AutoUpdater] No active auto-updater process to stop.');
  }
}

// Start the auto-update process when this script is executed
startAutoUpdate();

// Export functions for external control (e.g., from other modules or CLI)
module.exports = {
  startAutoUpdate,
  stopAutoUpdate,
  getCurrentUpdater: () => currentUpdater // Useful for debugging or testing the active updater
};
    