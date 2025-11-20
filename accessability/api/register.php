<?php
// api/register.php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database configuration
$host = 'localhost';
$dbname = 'accessability';
$username = 'root';
$password = '';

// Response array
$response = ['success' => false, 'message' => ''];

try {
    // Create PDO connection
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Get JSON input
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        throw new Exception('Invalid input data');
    }

    // Validate required fields
    $required = ['email', 'password', 'phone', 'disabilities', 'education', 'job_seeking'];
    foreach ($required as $field) {
        if (empty($input[$field])) {
            throw new Exception("Missing required field: $field");
        }
    }

    // Validate email format
    if (!filter_var($input['email'], FILTER_VALIDATE_EMAIL)) {
        throw new Exception('Invalid email format');
    }

    // Check if email already exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$input['email']]);
    if ($stmt->fetch()) {
        throw new Exception('Email already registered');
    }

    // Log for debugging
    error_log("=== REGISTRATION DEBUG ===");
    error_log("Email: " . $input['email']);
    error_log("Password: " . $input['password']);
    
    // Convert disabilities array to JSON string
    $disabilitiesStr = is_array($input['disabilities']) ? 
        json_encode($input['disabilities']) : $input['disabilities'];

    // Insert user into database (password stored as plain text)
    $stmt = $pdo->prepare("
        INSERT INTO users (email, password, phone, disabilities, education, job_seeking, created_at) 
        VALUES (?, ?, ?, ?, ?, ?, NOW())
    ");
    
    $result = $stmt->execute([
        $input['email'],
        $input['password'], // Store plain text password
        $input['phone'],
        $disabilitiesStr,
        $input['education'],
        $input['job_seeking']
    ]);

    if ($result) {
        $response['success'] = true;
        $response['message'] = 'Registration successful';
        $response['user_id'] = $pdo->lastInsertId();
        error_log("✅ User registered successfully: " . $input['email']);
    } else {
        throw new Exception('Failed to insert user into database');
    }

} catch (PDOException $e) {
    $response['message'] = 'Database error: ' . $e->getMessage();
    error_log("❌ Registration database error: " . $e->getMessage());
} catch (Exception $e) {
    $response['message'] = $e->getMessage();
    error_log("❌ Registration error: " . $e->getMessage());
}

echo json_encode($response);
?>