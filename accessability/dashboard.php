<?php
session_start();
if (!isset($_SESSION['user'])) {
    header("Location: index.php");
    exit();
}

$user = $_SESSION['user'];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Dashboard - AccessAbility</title>
    <link rel="stylesheet" href="styles/main.css">
</head>
<body>
    <nav class="main-nav">
        <div class="nav-container">
            <h1 class="logo">AccessAbility</h1>
            <ul class="nav-menu">
                <li><a href="dashboard.php">Dashboard</a></li>
                <li><a href="pages/community.html">Community</a></li>
                <li><a href="pages/jobs.html">Jobs</a></li>
                <li><a href="pages/map.html">Accessibility Map</a></li>
                <li><a href="pages/schemes.html">Schemes</a></li>
            </ul>
            <div class="auth-buttons">
                <a href="logout.php" class="btn btn-outline">Logout</a>
            </div>
        </div>
    </nav>

    <main>
        <section class="dashboard-welcome">
            <h2>Welcome, <?php echo htmlspecialchars($user['username']); ?> 👋</h2>
            <p>Your email: <?php echo htmlspecialchars($user['email']); ?></p>
        </section>

        <section class="dashboard-links">
            <div class="feature-grid">
                <a href="pages/community.html" class="feature-card">
                    <div class="feature-icon">💬</div>
                    <h3>Community</h3>
                </a>
                <a href="pages/jobs.html" class="feature-card">
                    <div class="feature-icon">💼</div>
                    <h3>Job Board</h3>
                </a>
                <a href="pages/map.html" class="feature-card">
                    <div class="feature-icon">🗺️</div>
                    <h3>Accessibility Map</h3>
                </a>
                <a href="pages/schemes.html" class="feature-card">
                    <div class="feature-icon">📋</div>
                    <h3>Government Schemes</h3>
                </a>
            </div>
        </section>
    </main>
</body>
</html>
