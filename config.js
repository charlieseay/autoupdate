
// This file likely contains various configuration settings for the GitHub application.

module.exports = {
  // Example of an existing configuration property (if any)
  // updateInterval: 3600000, // Default interval for scheduled updates (e.g., 1 hour)

  // --- New configuration properties for the auto-updater retry mechanism ---
  // autoUpdateRetryAttempts: The maximum number of times the auto-update process will retry
  //                          if it fails, including the initial attempt.
  autoUpdateRetryAttempts: 5,

  // autoUpdateRetryDelayMs: The base delay in milliseconds before the first retry.
  //                         Subsequent retries will use an exponential backoff (e.g., 2s, 4s, 8s...).
  autoUpdateRetryDelayMs: 2000
  // --- End new configuration properties ---
};
    