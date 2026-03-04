<?php
// api/experience.php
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
    $stmt = $db->prepare('SELECT * FROM experience WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->execute([$uid]);
    json_out(['ok' => true, 'experience' => $stmt->fetchAll()]);
}

// ── ADD ──────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'add') {
    $title    = trim($body['job_title']   ?? '');
    $company  = trim($body['company']     ?? '');
    $duration = trim($body['duration']    ?? '');
    $desc     = trim($body['description'] ?? '');

    if (!$title || !$company)
        json_out(['ok' => false, 'msg' => 'Job title and company required.'], 400);

    $db->prepare(
        'INSERT INTO experience (user_id, job_title, company, duration, description)
         VALUES (?, ?, ?, ?, ?)'
    )->execute([$uid, $title, $company, $duration, $desc]);

    json_out(['ok' => true, 'id' => (int)$db->lastInsertId()]);
}

// ── DELETE ───────────────────────────────────────────────────
if ($method === 'POST' && $action === 'delete') {
    $id = (int)($body['id'] ?? 0);
    $stmt = $db->prepare('DELETE FROM experience WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $uid]);
    json_out($stmt->rowCount() ? ['ok' => true] : ['ok' => false, 'msg' => 'Not found.']);
}

json_out(['ok' => false, 'msg' => 'Invalid request.'], 400);