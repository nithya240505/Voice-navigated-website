<?php
// api/test_connection.php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");

include_once '../config/database.php';

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Test query to check if users table exists and count records
    $stmt = $db->query("SELECT COUNT(*) as user_count FROM users");
    $result = $stmt->fetch();
    
    // Get table structure
    $stmt2 = $db->query("DESCRIBE users");
    $structure = $stmt2->fetchAll();
    
    echo json_encode(array(
        "success" => true,
        "message" => "WAMP Database connection successful!",
        "database" => "accessability",
        "user_count" => $result['user_count'],
        "table_structure" => $structure
    ));
    
} catch(Exception $e) {
    echo json_encode(array(
        "success" => false,
        "message" => "WAMP Database connection failed: " . $e->getMessage(),
        "solution" => "1. Start WAMP server 2. Ensure MySQL service is running 3. Check database 'accessability' exists"
    ));
}
?>