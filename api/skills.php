<?php
// api/skills.php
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
    $stmt = $db->prepare('SELECT * FROM skills WHERE user_id = ? ORDER BY level DESC');
    $stmt->execute([$uid]);
    json_out(['ok' => true, 'skills' => $stmt->fetchAll()]);
}

// ── ADD ──────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'add') {
    $name  = trim($body['skill_name'] ?? '');
    $level = max(0, min(100, (int)($body['level'] ?? 80)));

    if (!$name) json_out(['ok' => false, 'msg' => 'Skill name required.'], 400);

    $db->prepare(
        'INSERT INTO skills (user_id, skill_name, level) VALUES (?, ?, ?)'
    )->execute([$uid, $name, $level]);

    json_out(['ok' => true, 'id' => (int)$db->lastInsertId()]);
}

// ── DELETE ───────────────────────────────────────────────────
if ($method === 'POST' && $action === 'delete') {
    $id = (int)($body['id'] ?? 0);
    $stmt = $db->prepare('DELETE FROM skills WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $uid]);
    json_out($stmt->rowCount() ? ['ok' => true] : ['ok' => false, 'msg' => 'Not found.']);
}

json_out(['ok' => false, 'msg' => 'Invalid request.'], 400);