<?php
// api/files.php  —  upload / list / delete code files
require_once '../config.php';
session_start();

if (empty($_SESSION['user_id']))
    json_out(['ok' => false, 'msg' => 'Not authenticated.'], 401);

$uid    = (int)$_SESSION['user_id'];
$db     = getDB();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ── LIST ─────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'list') {
    $stmt = $db->prepare(
        'SELECT id, file_name, file_ext, file_size, uploaded_at
         FROM files WHERE user_id = ? ORDER BY uploaded_at DESC'
    );
    $stmt->execute([$uid]);
    json_out(['ok' => true, 'files' => $stmt->fetchAll()]);
}

// ── VIEW (get content) ───────────────────────────────────────
if ($method === 'GET' && $action === 'view') {
    $id   = (int)($_GET['id'] ?? 0);
    $stmt = $db->prepare('SELECT * FROM files WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $uid]);
    $f = $stmt->fetch();
    if (!$f) json_out(['ok' => false, 'msg' => 'File not found.'], 404);
    json_out(['ok' => true, 'file' => $f]);
}

// ── UPLOAD (multipart form-data) ─────────────────────────────
if ($method === 'POST' && $action === 'upload') {
    if (empty($_FILES['files']))
        json_out(['ok' => false, 'msg' => 'No files received.'], 400);

    $allowed = ['js','ts','py','html','css','php','java','cpp','c','cs',
                'go','rs','rb','swift','kt','sh','json','xml','md','txt'];
    $saved   = [];
    $errors  = [];

    $uploadArr = $_FILES['files'];
    // Normalise to array even for single file
    if (!is_array($uploadArr['name'])) {
        foreach ($uploadArr as $k => $v) $uploadArr[$k] = [$v];
    }

    $count = count($uploadArr['name']);
    for ($i = 0; $i < $count; $i++) {
        if ($uploadArr['error'][$i] !== UPLOAD_ERR_OK) {
            $errors[] = $uploadArr['name'][$i] . ': upload error';
            continue;
        }
        $origName = basename($uploadArr['name'][$i]);
        $ext      = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

        if (!in_array($ext, $allowed)) {
            $errors[] = "$origName: unsupported extension .$ext";
            continue;
        }

        $content = file_get_contents($uploadArr['tmp_name'][$i]);
        if ($content === false) {
            $errors[] = "$origName: could not read file";
            continue;
        }

        $size = strlen($content);
        if ($size > 500_000) {           // 500 KB limit per file
            $errors[] = "$origName: file too large (max 500 KB)";
            continue;
        }

        $stmt = $db->prepare(
            'INSERT INTO files (user_id, file_name, file_ext, file_size, content)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$uid, $origName, $ext, $size, $content]);
        $saved[] = ['id' => (int)$db->lastInsertId(), 'file_name' => $origName, 'file_ext' => $ext, 'file_size' => $size];
    }

    json_out(['ok' => true, 'saved' => $saved, 'errors' => $errors]);
}

// ── DELETE ───────────────────────────────────────────────────
if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
    $body = json_decode(file_get_contents('php://input'), true) ?? [];
    $id   = (int)($_GET['id'] ?? $body['id'] ?? 0);

    $stmt = $db->prepare('DELETE FROM files WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $uid]);

    if ($stmt->rowCount())
        json_out(['ok' => true, 'msg' => 'File deleted.']);
    else
        json_out(['ok' => false, 'msg' => 'File not found.'], 404);
}

json_out(['ok' => false, 'msg' => 'Invalid request.'], 400);