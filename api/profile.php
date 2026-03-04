<?php
// api/profile.php  —  update profile & contact info
require_once '../config.php';
session_start();

if (empty($_SESSION['user_id']))
    json_out(['ok' => false, 'msg' => 'Not authenticated.'], 401);

$uid    = (int)$_SESSION['user_id'];
$db     = getDB();
$body   = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $_GET['action'] ?? $body['action'] ?? '';

switch ($action) {

    // ── UPDATE PROFILE (name, role, bio, status) ─────────────
    case 'update': {
        $name   = trim($body['full_name']   ?? '');
        $role   = trim($body['role_title']  ?? '');
        $bio    = trim($body['bio']         ?? '');
        $status = trim($body['status_text'] ?? '');

        $db->prepare(
            'UPDATE users SET full_name=?, role_title=?, bio=?, status_text=? WHERE id=?'
        )->execute([$name, $role, $bio, $status, $uid]);

        json_out(['ok' => true, 'msg' => 'Profile updated.']);
    }

    // ── UPDATE CONTACT (github, linkedin, website) ───────────
    case 'contact': {
        $github   = trim($body['github']   ?? '');
        $linkedin = trim($body['linkedin'] ?? '');
        $website  = trim($body['website']  ?? '');

        $db->prepare(
            'UPDATE users SET github=?, linkedin=?, website=? WHERE id=?'
        )->execute([$github, $linkedin, $website, $uid]);

        json_out(['ok' => true, 'msg' => 'Contact info saved.']);
    }

    // ── GET PROFILE ──────────────────────────────────────────
    case 'get': {
        $stmt = $db->prepare('SELECT * FROM v_user_profile WHERE id = ?');
        $stmt->execute([$uid]);
        $u = $stmt->fetch();
        json_out(['ok' => true, 'user' => $u]);
    }

    default:
        json_out(['ok' => false, 'msg' => 'Unknown action.'], 400);
}