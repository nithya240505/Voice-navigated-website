<?php
include "db_connect.php";

$query = "
    SELECT 
        schemes.scheme_name,
        schemes.description,
        schemes.created_at,
        users.email
    FROM schemes
    INNER JOIN users ON schemes.user_id = users.id
    ORDER BY schemes.created_at DESC
";

$result = $conn->query($query);

$schemes = [];

while ($row = $result->fetch_assoc()) {
    $schemes[] = $row;
}

echo json_encode($schemes);
?>
