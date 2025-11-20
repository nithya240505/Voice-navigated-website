<?php
include 'db_connect.php';

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $email = $_POST["username"];
    $password = $_POST["password"];

    $stmt = $conn->prepare("SELECT * FROM users WHERE email=? AND password=?");
    $stmt->bind_param("ss", $email, $password);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        session_start();
        $_SESSION["user"] = $result->fetch_assoc();
        header("Location: dashboard.php");
        exit();
    } else {
        echo "<script>alert('Invalid email or password'); window.location='index.html';</script>";
    }
}
?>
