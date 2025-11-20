<?php
// models/User.php
class User {
    private $conn;
    private $table_name = "users";

    public $id;
    public $email;
    public $password;
    public $phone;
    public $disabilities;
    public $education;
    public $job_seeking;
    public $created_at;

    public function __construct($db) {
        $this->conn = $db;
    }

    // Check if email exists
    public function emailExists() {
        $query = "SELECT id, password, email, phone, disabilities, education, job_seeking, created_at 
                  FROM " . $this->table_name . " 
                  WHERE email = :email 
                  LIMIT 1";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(":email", $this->email);
        
        try {
            $stmt->execute();
            
            if($stmt->rowCount() > 0) {
                $row = $stmt->fetch(PDO::FETCH_ASSOC);
                
                $this->id = $row['id'];
                $this->password = $row['password'];
                $this->email = $row['email'];
                $this->phone = $row['phone'];
                $this->disabilities = $row['disabilities'];
                $this->education = $row['education'];
                $this->job_seeking = $row['job_seeking'];
                $this->created_at = $row['created_at'];
                
                error_log("User found - ID: " . $this->id . ", Email: " . $this->email);
                return true;
            }
            
            error_log("Email not found: " . $this->email);
            return false;
            
        } catch(PDOException $exception) {
            error_log("Email exists error: " . $exception->getMessage());
            return false;
        }
    }

    // Verify password (plain text comparison)
    public function verifyPassword($input_password) {
        error_log("Password verification - Input: '" . $input_password . "', Stored: " . $this->password);
        
        $result = ($input_password === $this->password);
        error_log("Password verify result: " . ($result ? 'TRUE' : 'FALSE'));
        
        return $result;
    }

    // Create new user
    public function create() {
        $query = "INSERT INTO " . $this->table_name . "
                SET email = :email, 
                    password = :password, 
                    phone = :phone, 
                    disabilities = :disabilities, 
                    education = :education, 
                    job_seeking = :job_seeking,
                    created_at = NOW()";

        $stmt = $this->conn->prepare($query);

        // Encode disabilities as JSON
        $disabilities_json = is_array($this->disabilities) ? json_encode($this->disabilities) : $this->disabilities;

        // Bind parameters (password stored as plain text)
        $stmt->bindParam(":email", $this->email);
        $stmt->bindParam(":password", $this->password);
        $stmt->bindParam(":phone", $this->phone);
        $stmt->bindParam(":disabilities", $disabilities_json);
        $stmt->bindParam(":education", $this->education);
        $stmt->bindParam(":job_seeking", $this->job_seeking);

        try {
            if($stmt->execute()) {
                $this->id = $this->conn->lastInsertId();
                error_log("User created successfully with ID: " . $this->id);
                return true;
            }
            error_log("User creation failed - execute returned false");
            return false;
        } catch(PDOException $exception) {
            error_log("Create user error: " . $exception->getMessage());
            return false;
        }
    }
}
?>