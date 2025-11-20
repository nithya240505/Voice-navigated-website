<?php
// api/login.php

// Enable CORS and set headers
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Basic rate limiting
session_start();
$last_attempt = $_SESSION['last_login_attempt'] ?? 0;
if (time() - $last_attempt < 2) {
    http_response_code(429);
    echo json_encode(array("success" => false, "message" => "Too many login attempts. Please wait."));
    exit();
}
$_SESSION['last_login_attempt'] = time();

include_once '../config/database.php';
include_once '../models/User.php';

// Get posted data
$input = file_get_contents("php://input");
$data = json_decode($input);

// Enhanced logging
error_log("=== LOGIN ATTEMPT ===");
error_log("Email: " . ($data->email ?? 'No email'));
error_log("Password: " . ($data->password ?? 'No password'));
error_log("IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'Unknown'));

// Validate required fields
if(empty($data) || !$data) {
    http_response_code(400);
    echo json_encode(array("success" => false, "message" => "No data received."));
    exit();
}

if(empty($data->email) || empty($data->password)) {
    http_response_code(400);
    echo json_encode(array("success" => false, "message" => "Email and password are required."));
    exit();
}

// Validate email format
if (!filter_var($data->email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(array("success" => false, "message" => "Invalid email format."));
    exit();
}

try {
    $database = new Database();
    $db = $database->getConnection();
    $user = new User($db);

    $user->email = $data->email;
    
    // Check if email exists
    if($user->emailExists()) {
        error_log("=== PASSWORD VERIFICATION DEBUG ===");
        error_log("User found - ID: " . $user->id);
        error_log("Stored password: " . $user->password);
        error_log("Input password: '" . $data->password . "'");
        
        // Verify password (plain text comparison)
        if($user->verifyPassword($data->password)) {
            http_response_code(200);
            echo json_encode(array(
                "success" => true,
                "message" => "Login successful.",
                "user" => array(
                    "id" => $user->id,
                    "email" => $user->email,
                    "phone" => $user->phone,
                    "disabilities" => $user->disabilities ? json_decode($user->disabilities, true) : [],
                    "education" => $user->education,
                    "job_seeking" => $user->job_seeking,
                    "created_at" => $user->created_at
                )
            ));
            error_log("✅ Login successful for: " . $data->email);
        } else {
            http_response_code(401);
            echo json_encode(array("success" => false, "message" => "Invalid email or password."));
            error_log("❌ Login failed - Password verification failed for: " . $data->email);
        }
    } else {
        http_response_code(404);
        echo json_encode(array("success" => false, "message" => "Email not found. Please register first."));
        error_log("❌ Login failed - Email not found: " . $data->email);
    }
    
} catch(Exception $exception) {
    http_response_code(500);
    echo json_encode(array(
        "success" => false, 
        "message" => "Server error. Please try again later."
    ));
    error_log("💥 Login server error: " . $exception->getMessage());
    error_log("Stack trace: " . $exception->getTraceAsString());
}
?>