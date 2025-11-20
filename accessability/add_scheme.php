<?php
include 'db_connect.php';
session_start();

$user_id = $_SESSION['user_id']; // from login

$scheme_name = trim($_POST['scheme_name']);
$description = trim($_POST['description']);

$stmt = $conn->prepare("INSERT INTO schemes (scheme_name, description, user_id) VALUES (?, ?, ?)");
$stmt->bind_param("ssi", $scheme_name, $description, $user_id);

if ($stmt->execute()) {
    echo "Scheme added successfully";
} else {
    echo "Failed to add scheme";
}
?>
