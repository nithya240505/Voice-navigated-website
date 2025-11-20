<?php
// config/database.php - WAMP Configuration
class Database {
    // WAMP default configuration
    private $host = "localhost";
    private $db_name = "accessability";
    private $username = "root";  // WAMP default username
    private $password = "";      // WAMP default password (empty)
    public $conn;

    public function getConnection() {
        $this->conn = null;
        
        try {
            // WAMP MySQL connection
            $this->conn = new PDO(
                "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=utf8mb4", 
                $this->username, 
                $this->password,
                array(
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false
                )
            );
            
            // For debugging - remove in production
            error_log("WAMP Database connected successfully to: " . $this->db_name);
            
        } catch(PDOException $exception) {
            // Detailed error logging for WAMP
            $error_msg = "WAMP Database Connection Failed: " . $exception->getMessage();
            error_log($error_msg);
            echo json_encode(array(
                "success" => false,
                "message" => $error_msg,
                "details" => "Check: 1) WAMP is running 2) MySQL service is started 3) Database 'accessability' exists"
            ));
            exit();
        }
        
        return $this->conn;
    }
}
?>