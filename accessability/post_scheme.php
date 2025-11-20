<?php
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "government_portal";

$conn = new mysqli($servername, $username, $password, $dbname);

if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

$title = $_POST['title'];
$description = $_POST['description'];
$email = $_POST['email']; // the user who is posting

$sql = "INSERT INTO schemes (title, description, posted_by)
        VALUES ('$title', '$description', '$email')";

if ($conn->query($sql) === TRUE) {
    echo "Scheme added successfully!";
} else {
    echo "Error: " . $conn->error;
}

$conn->close();
?>
