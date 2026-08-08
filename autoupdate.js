
const fs = require('fs/promises');
const path = require('path');
const config = require('./config');
const gitUpdater = require('./updaters/git');
const npmUpdater = require('./updaters/npm');
const cdnjsUpdater = require('./updaters/cdnjs');

// Define the root directory of the application
const APP_ROOT = path.resolve(__dirname); 

// Configuration for backup
const BACKUP_DIR_NAME = '.autoupdate_backup';
const BACKUP_PATH = path.join(APP_ROOT, BACKUP_DIR_NAME);

// List of critical application files/directories to backup
// This should include all files that constitute the running application
const APP_FILES_TO_BACKUP = [
  'autoupdate.js',
  'config.js',
  'package.json',
  'package-lock.json',
  'updaters', // Directory containing updater scripts
  'README.md', // Optional, but good practice to keep
];

/**
 * Recursively copies a directory from source to destination.
 * @param {string} src - Source directory path.
 * @param {string} dest - Destination directory path.
 */
async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  let entries = await fs.readdir(src, { withFileTypes: true });

  for (let entry of entries) {
    let srcPath = path.join(src, entry.name);
    let destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

/**
 * Creates a backup of the specified application files and directories.
 */
async function createBackup() {
  console.log(`[AutoUpdate] Creating backup at ${BACKUP_PATH}...`);
  try {
    // Clean up any previous incomplete backup
    await fs.rm(BACKUP_PATH, { recursive: true, force: true });
    await fs.mkdir(BACKUP_PATH, { recursive: true });

    for (const item of APP_FILES_TO_BACKUP) {
      const srcItemPath = path.join(APP_ROOT, item);
      const destItemPath = path.join(BACKUP_PATH, item);
      
      try {
        const stats = await fs.stat(srcItemPath);
        if (stats.isDirectory()) {
          await copyDir(srcItemPath, destItemPath);
        } else {
          await fs.copyFile(srcItemPath, destItemPath);
        }
      } catch (err) {
        if (err.code === 'ENOENT') {
          console.warn(`[AutoUpdate] Backup skipped for non-existent item: ${item}`);
        } else {
          throw err; // Re-throw other errors
        }
      }
    }
    console.log('[AutoUpdate] Backup created successfully.');
  } catch (error) {
    console.error('[AutoUpdate] Failed to create backup:', error.message);
    throw error;
  }
}

/**
 * Restores the application from the previously created backup.
 */
async function restoreBackup() {
  console.log('[AutoUpdate] Attempting to restore from backup...');
  try {
    for (const item of APP_FILES_TO_BACKUP) {
      const srcItemPath = path.join(BACKUP_PATH, item);
      const destItemPath = path.join(APP_ROOT, item);
      
      try {
        const stats = await fs.stat(srcItemPath); // Check if item exists in backup
        // Remove existing application item before restoring to ensure a clean overwrite
        await fs.rm(destItemPath, { recursive: true, force: true }); 

        if (stats.isDirectory()) {
          await copyDir(srcItemPath, destItemPath);
        } else {
          await fs.copyFile(srcItemPath, destItemPath);
        }
      } catch (err) {
        if (err.code === 'ENOENT') {
          console.warn(`[AutoUpdate] Item '${item}' not found in backup, skipping restore for this item.`);
        } else {
          throw err; // Re-throw other errors
        }
      }
    }
    console.log('[AutoUpdate] Successfully restored from backup.');
  } catch (error) {
    console.error('[AutoUpdate] Failed to restore from backup:', error.message);
    // This is a critical failure. The system might be in an unrecoverable state.
    throw error; 
  }
}

/**
 * Cleans up the backup directory after a successful update.
 */
async function cleanBackup() {
  console.log('[AutoUpdate] Cleaning up backup directory...');
  try {
    await fs.rm(BACKUP_PATH, { recursive: true, force: true });
    console.log('[AutoUpdate] Backup directory cleaned.');
  } catch (error) {
    console.error('[AutoUpdate] Failed to clean backup directory:', error.message);
    // This failure is not critical for the update process, but should be logged.
  }
}

/**
 * Performs a basic health check on the application after an update.
 * This is a placeholder; in a real application, this would involve more robust checks
 * like starting the application, hitting a health endpoint, or verifying key dependencies.
 * @returns {Promise<boolean>} - True if health check passes, false otherwise.
 */
async function verifyApplicationHealth() {
  console.log('[AutoUpdate] Verifying application health...');
  try {
    // Example check: Ensure package.json is accessible and valid
    const packageJsonPath = path.join(APP_ROOT, 'package.json');
    await fs.access(packageJsonPath); // Check if file exists and is readable
    const packageJsonContent = await fs.readFile(packageJsonPath, 'utf8');
    const packageJson = JSON.parse(packageJsonContent);

    if (!packageJson.name || !packageJson.version) {
      throw new Error('package.json is missing essential fields (name or version).');
    }
    console.log(`[AutoUpdate] Application health check passed. Current version: ${packageJson.version}`);
    return true;
  } catch (error) {
    console.error('[AutoUpdate] Application health check failed:', error.message);
    return false;
  }
}

/**
 * This function encapsulates the original core update logic.
 * It determines the update method from config and calls the respective updater.
 * @private
 */
async function _performCoreUpdate() {
  console.log('[AutoUpdate] Executing core update logic...');
  try {
    // Determine update type from config or current environment
    if (config.updateMethod === 'git') {
      await gitUpdater.update();
    } else if (config.updateMethod === 'npm') {
      await npmUpdater.update();
    } else if (config.updateMethod === 'cdnjs') {
      await cdnjsUpdater.update();
    } else {
      console.warn('[AutoUpdate] No valid update method configured in config.js. No core update performed.');
      return; // If no method, it's not an error, just no update.
    }
    console.log('[AutoUpdate] Core update completed successfully.');
  } catch (error) {
    console.error('[AutoUpdate] Core update failed:', error.message);
    throw error; // Propagate the error for the transactional handler
  }
}

/**
 * Orchestrates the entire auto-update process with transactional safety.
 * This is the primary function to be called for auto-updates.
 */
async function runAutoUpdate() {
  console.log('------------------------------------------');
  console.log('[AutoUpdate] Starting transactional auto-update process...');
  console.log('------------------------------------------');

  let updateSuccessful = false;
  try {
    await createBackup(); // Step 1: Create a backup of the current application state

    await _performCoreUpdate(); // Step 2: Execute the actual update logic

    const healthOK = await verifyApplicationHealth(); // Step 3: Verify application health post-update

    if (healthOK) {
      console.log('[AutoUpdate] Application health verified. Update successful!');
      updateSuccessful = true;
    } else {
      throw new Error('Post-update health check failed.');
    }
  } catch (error) {
    console.error('[AutoUpdate] Update process failed:', error.message);
    console.error('[AutoUpdate] Initiating rollback to previous state...');
    try {
      await restoreBackup(); // Step 4 (on failure): Restore from backup
      console.log('[AutoUpdate] Rollback completed. System restored to previous state.');
    } catch (rollbackError) {
      console.error('[AutoUpdate] CRITICAL ERROR: Rollback itself failed:', rollbackError.message);
      console.error('[AutoUpdate] Manual intervention required. The system might be in an unstable state.');
    }
    throw error; // Re-throw to indicate the overall failure of the update attempt
  } finally {
    if (updateSuccessful) {
      await cleanBackup(); // Step 5 (on success): Clean up the backup
    } else {
      console.warn('[AutoUpdate] Update failed. Backup not cleaned to allow manual inspection of the failed state.');
    }
    console.log('------------------------------------------');
    console.log('[AutoUpdate] Transactional auto-update process finished.');
    console.log('------------------------------------------');
  }
}

// Export the new transactional update function as the primary entry point.
module.exports = {
  runAutoUpdate
};

// If this script is run directly, execute the auto-update process.
if (require.main === module) {
  runAutoUpdate().catch(err => {
    console.error('Auto-update process terminated with an unhandled error:', err);
    process.exit(1);
  });
}
    