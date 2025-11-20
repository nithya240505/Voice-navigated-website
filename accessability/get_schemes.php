<?php
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "government_portal";

$conn = new mysqli($servername, $username, $password, $dbname);

if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

$sql = "SELECT * FROM schemes ORDER BY created_at DESC";
$result = $conn->query($sql);

$schemes = array();

while($row = $result->fetch_assoc()) {
    $schemes[] = $row;
}

echo json_encode($schemes);
$conn->close();
?>
