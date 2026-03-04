<?php
// api/projects.php
require_once '../config.php';
session_start();

if (empty($_SESSION['user_id']))
    json_out(['ok' => false, 'msg' => 'Not authenticated.'], 401);

$uid    = (int)$_SESSION['user_id'];
$db     = getDB();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$body   = json_decode(file_get_contents('php://input'), true) ?? [];

// ── LIST ─────────────────────────────────────────────────────
if ($method === 'GET') {
    $stmt = $db->prepare(
        'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC'
    );
    $stmt->execute([$uid]);
    json_out(['ok' => true, 'projects' => $stmt->fetchAll()]);
}

// ── ADD ──────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'add') {
    $name  = trim($body['name']       ?? '');
    $desc  = trim($body['description'] ?? '');
    $tech  = trim($body['tech_stack'] ?? '');
    $ghub  = trim($body['github_url'] ?? '');
    $live  = trim($body['live_url']   ?? '');

    if (!$name) json_out(['ok' => false, 'msg' => 'Project name required.'], 400);

    $db->prepare(
        'INSERT INTO projects (user_id, name, description, tech_stack, github_url, live_url)
         VALUES (?, ?, ?, ?, ?, ?)'
    )->execute([$uid, $name, $desc, $tech, $ghub, $live]);

    json_out(['ok' => true, 'id' => (int)$db->lastInsertId(), 'msg' => 'Project saved.']);
}

// ── DELETE ───────────────────────────────────────────────────
if ($method === 'POST' && $action === 'delete') {
    $id = (int)($body['id'] ?? 0);
    $stmt = $db->prepare('DELETE FROM projects WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $uid]);
    json_out($stmt->rowCount()
        ? ['ok' => true]
        : ['ok' => false, 'msg' => 'Not found.'], $stmt->rowCount() ? 200 : 404);
}

json_out(['ok' => false, 'msg' => 'Invalid request.'], 400);