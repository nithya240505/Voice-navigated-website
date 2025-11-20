<?php
session_start();
include "db_connect.php";

if (!isset($_SESSION['user_id'])) {
    echo json_encode(["success" => false, "message" => "Login required"]);
    exit;
}

$user_id = $_SESSION['user_id'];
$name = $_POST['scheme_name'];
$desc = $_POST['description'];

$stmt = $conn->prepare("INSERT INTO schemes (scheme_name, description, user_id) VALUES (?, ?, ?)");
$stmt->bind_param("ssi", $name, $desc, $user_id);

if ($stmt->execute()) {
    echo json_encode(["success" => true]);
} else {
    echo json_encode(["success" => false, "message" => "Failed to add scheme"]);
}
?>
