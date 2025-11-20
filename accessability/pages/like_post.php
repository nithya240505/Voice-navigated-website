<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

try {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        throw new Exception('No input data');
    }
    
    $postId = $input['postId'] ?? '';
    $content = $input['content'] ?? '';
    
    if (empty($postId) || empty($content)) {
        throw new Exception('Post ID and content are required');
    }
    
    $response = [
        'success' => true,
        'comment' => [
            'id' => 'comment_' . time(),
            'user_name' => 'Current User',
            'user_avatar' => 'https://ui-avatars.com/api/?name=Current+User&background=4a90e2&color=fff&size=30',
            'content' => $content,
            'created_at' => date('Y-m-d H:i:s')
        ]
    ];
    
    echo json_encode($response);
    
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ]);
}
?>