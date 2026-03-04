<?php
ini_set('display_errors', 1);
error_reporting(E_ALL);

require_once '../config.php';
session_start();

$body   = json_decode(file_get_contents('php://input'), true);
if (!is_array($body)) $body = array();
$action = isset($_GET['action']) ? $_GET['action'] : (isset($body['action']) ? $body['action'] : '');

switch ($action) {

    case 'signup':
        $name  = trim(isset($body['full_name'])  ? $body['full_name']  : '');
        $email = trim(isset($body['email'])       ? $body['email']      : '');
        $pass  = trim(isset($body['password'])    ? $body['password']   : '');
        $role  = trim(isset($body['role_title'])  ? $body['role_title'] : 'Developer');

        if (!$name || !$email || !$pass) {
            json_out(array('ok' => false, 'msg' => 'Name, email and password are required.')); break;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_out(array('ok' => false, 'msg' => 'Invalid email address.')); break;
        }
        if (strlen($pass) < 6) {
            json_out(array('ok' => false, 'msg' => 'Password must be at least 6 characters.')); break;
        }

        $db   = getDB();
        $stmt = $db->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute(array($email));
        if ($stmt->fetch()) {
            json_out(array('ok' => false, 'msg' => 'Email already registered.')); break;
        }

        $hash = password_hash($pass, PASSWORD_BCRYPT);
        $stmt = $db->prepare('INSERT INTO users (full_name, email, password, role_title) VALUES (?, ?, ?, ?)');
        $stmt->execute(array($name, $email, $hash, $role));
        $userId = (int)$db->lastInsertId();

        $_SESSION['user_id'] = $userId;
        json_out(array('ok' => true, 'msg' => 'Account created!', 'user' => getPublicUser($db, $userId)));
        break;

    case 'login':
        $email = trim(isset($body['email'])    ? $body['email']    : '');
        $pass  = trim(isset($body['password']) ? $body['password'] : '');

        if (!$email || !$pass) {
            json_out(array('ok' => false, 'msg' => 'Email and password required.')); break;
        }

        $db   = getDB();
        $stmt = $db->prepare('SELECT * FROM users WHERE email = ?');
        $stmt->execute(array($email));
        $user = $stmt->fetch();

        if (!$user || !password_verify($pass, $user['password'])) {
            json_out(array('ok' => false, 'msg' => 'Invalid email or password.')); break;
        }

        $_SESSION['user_id'] = (int)$user['id'];
        json_out(array('ok' => true, 'user' => getPublicUser($db, (int)$user['id'])));
        break;

    case 'logout':
        session_destroy();
        json_out(array('ok' => true));
        break;

    case 'session':
        if (empty($_SESSION['user_id'])) {
            json_out(array('ok' => false, 'msg' => 'Not logged in.')); break;
        }
        $db = getDB();
        json_out(array('ok' => true, 'user' => getPublicUser($db, (int)$_SESSION['user_id'])));
        break;

    default:
        json_out(array('ok' => false, 'msg' => 'Unknown action.'));
        break;
}

function getPublicUser($db, $id) {
    try {
        $stmt = $db->prepare('SELECT * FROM v_user_profile WHERE id = ?');
        $stmt->execute(array($id));
        $u = $stmt->fetch();
        if ($u) return $u;
    } catch (Exception $e) {
        // view not available, use fallback
    }
    $stmt = $db->prepare('SELECT id, full_name, email, role_title, bio, status_text, github, linkedin, website FROM users WHERE id = ?');
    $stmt->execute(array($id));
    $u = $stmt->fetch();
    if (!$u) return array();
    $u['total_files']    = 0;
    $u['total_projects'] = 0;
    $u['total_skills']   = 0;
    $u['total_exp']      = 0;
    return $u;
}