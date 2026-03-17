<?php
/**
 * Database Configuration File
 * Import this file to connect to the SQL database
 */

// ============================================================
// DATABASE CONFIGURATION
// ============================================================

define('DB_HOST', 'localhost');
define('DB_NAME', 'hxrsrlps_fireandice');
define('DB_USER', 'hxrsrlps_ahze');
define('DB_PASS', 'Rztllemode121!');
define('DB_CHARSET', 'utf8mb4');

define('PDO_OPTIONS', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

/**
 * Get Database Connection
 * @return PDO
 */
function getDBConnection() {
    try {
        $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
        $pdo = new PDO($dsn, DB_USER, DB_PASS, PDO_OPTIONS);
        return $pdo;
    } catch (PDOException $e) {
        error_log("Database Connection Error: " . $e->getMessage());
        die("Connection failed. Please contact the administrator.");
    }
}


// ============================================================
// ACCOUNT PASSWORDS - VIEW ALL ACCOUNTS AND THEIR PASSWORDS HERE
// ============================================================
/*
 * ====================================================================
 *                       ALL ACCOUNT PASSWORDS
 * ====================================================================
 * 
 * Format: 'student_id' => 'password'
 * 
 * CURRENT ACCOUNTS:
 * -----------------
 * Student ID 1 (Juneco Dave A. Marollano)     - Password: juneco123
 * Student ID 4 (Raven Ebale)                   - Password: raven456
 * Student ID 5 (Rhey Jay S. Cocamas)           - Password: rhey789
 * 
 * ====================================================================
 * TO ADD A NEW ACCOUNT:
 * Simply add a new line below in this format:
 * 'student_id' => 'password',
 * ====================================================================
 */

$ACCOUNT_PASSWORDS = [
    '1' => 'juneco123',    // Juneco Dave A. Marollano
    '4' => 'raven456',     // Raven Ebale
    '5' => 'rhey789',      // Rhey Jay S. Cocamas
    
    // ========== ADD FUTURE ACCOUNTS BELOW ==========
    // '6' => 'newpassword',
    // '7' => 'anotherpassword',
    // ================================================
];

/**
 * Get password for a specific student ID
 * @param int $studentId
 * @return string|null
 */
function getStudentPassword($studentId) {
    global $ACCOUNT_PASSWORDS;
    return $ACCOUNT_PASSWORDS[$studentId] ?? null;
}

/**
 * Verify student login credentials
 * @param int $studentId
 * @param string $password
 * @return bool
 */
function verifyStudentLogin($studentId, $password) {
    $storedPassword = getStudentPassword($studentId);
    return $storedPassword !== null && $storedPassword === $password;
}

/**
 * Get all accounts with their passwords (for admin purposes)
 * @return array
 */
function getAllAccounts() {
    global $ACCOUNT_PASSWORDS;
    return $ACCOUNT_PASSWORDS;
}


// ============================================================
// USAGE EXAMPLES
// ============================================================
/*
 * To use this config file in your PHP files:
 * 
 * 1. Include the config:
 *    require_once 'config.php';
 * 
 * 2. Get database connection:
 *    $db = getDBConnection();
 * 
 * 3. Verify student login:
 *    if (verifyStudentLogin($studentId, $password)) {
 *        // Login successful
 *    }
 * 
 * 4. Get student password:
 *    $pwd = getStudentPassword($studentId);
 * 
 * 5. View all accounts (for admin):
 *    $allAccounts = getAllAccounts();
 *    foreach ($allAccounts as $id => $pwd) {
 *        echo "ID: $id, Password: $pwd<br>";
 *    }
 */
?>
