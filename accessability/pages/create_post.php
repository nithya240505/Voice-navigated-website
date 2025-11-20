<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

function getAvatarUrl($name) {
    return 'https://ui-avatars.com/api/?name=' . urlencode($name) . '&background=4a90e2&color=fff&size=40&bold=true';
}

$samplePosts = [
    [
        'id' => '1',
        'user_name' => 'John Doe',
        'user_avatar' => getAvatarUrl('John Doe'),
        'content' => 'Welcome to the AccessAbility community! Share your experiences and connect with others.',
        'created_at' => date('Y-m-d H:i:s'),
        'likes' => 5,
        'image_url' => null
    ],
    [
        'id' => '2',
        'user_name' => 'Sarah Smith',
        'user_avatar' => getAvatarUrl('Sarah Smith'),
        'content' => 'Just discovered this amazing platform. The accessibility features are incredible!',
        'created_at' => date('Y-m-d H:i:s', time() - 3600),
        'likes' => 3,
        'image_url' => null
    ],
    [
        'id' => '3',
        'user_name' => 'Mike Johnson',
        'user_avatar' => getAvatarUrl('Mike Johnson'),
        'content' => 'Looking for recommendations for accessible workplaces in the tech industry. Any suggestions?',
        'created_at' => date('Y-m-d H:i:s', time() - 7200),
        'likes' => 8,
        'image_url' => null
    ]
];

echo json_encode($samplePosts);
?>