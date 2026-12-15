"""
Server web tĩnh + REST API cho Cây Thông Giáng Sinh Tương Tác:
- Lưu trữ Cây thông & Media đa thiết bị (SQLite + /media/ streaming)
- Xác thực tài khoản qua Firebase Auth (hoặc Local Preview Mode khi API key đang để trống)
- Email dự phòng & Quên mật khẩu gửi mã OTP qua Resend API
- Quản lý danh sách cây thông theo tài khoản & xóa xác nhận tên không phân biệt hoa/thường
"""

from __future__ import annotations

import base64
import hashlib
import json
import mimetypes
import os
import re
import secrets
import smtplib
import socket
import sqlite3
import ssl
import threading
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MEDIA_DIR = DATA_DIR / "media"
DB_PATH = DATA_DIR / "trees.db"
CONFIG_PATH = BASE_DIR / "config.json"

MAX_UPLOAD_BYTES = 25 * 1024 * 1024
ALLOWED_MEDIA_EXTS = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg",
    ".mp3", ".wav", ".ogg", ".m4a", ".aac", ".webm",
    ".mp4", ".mov", ".m4v",
}
MIME_TO_EXT = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/ogg": ".ogg",
    "audio/mp4": ".m4a",
    "audio/aac": ".aac",
    "audio/webm": ".webm",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
}

DB_LOCK = threading.Lock()
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def load_config() -> dict:
    """Đọc cấu hình API key từ config.json và biến môi trường (nếu có)."""
    cfg = {
        "firebaseApiKey": "",
        "firebaseProjectId": "",
        "firebaseServiceAccount": {"client_email": "", "private_key": ""},
        "resendApiKey": "",
        "resendFromEmail": "",
        "gmailUser": "",
        "gmailAppPassword": "",
    }
    if CONFIG_PATH.is_file():
        try:
            loaded = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                cfg.update(loaded)
        except Exception:
            pass

    cfg["firebaseApiKey"] = os.environ.get("FIREBASE_API_KEY", cfg.get("firebaseApiKey", "")).strip()
    cfg["firebaseProjectId"] = os.environ.get("FIREBASE_PROJECT_ID", cfg.get("firebaseProjectId", "")).strip()
    cfg["resendApiKey"] = os.environ.get("RESEND_API_KEY", cfg.get("resendApiKey", "")).strip()
    cfg["resendFromEmail"] = os.environ.get("RESEND_FROM_EMAIL", cfg.get("resendFromEmail", "")).strip()
    cfg["gmailUser"] = os.environ.get("GMAIL_USER", cfg.get("gmailUser", "")).strip()
    cfg["gmailAppPassword"] = os.environ.get("GMAIL_APP_PASSWORD", cfg.get("gmailAppPassword", "")).replace(" ", "").strip()
    return cfg


def init_storage() -> None:
    """Khởi tạo thư mục media và các bảng SQLite (trees, users, auth_sessions, password_resets)."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS trees (
                    id TEXT PRIMARY KEY,
                    owner_token TEXT NOT NULL,
                    owner_uid TEXT DEFAULT '',
                    data_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            # Di trú nhẹ nếu bảng trees cũ chưa có cột owner_uid
            cols = {row[1] for row in conn.execute("PRAGMA table_info(trees)").fetchall()}
            if "owner_uid" not in cols:
                conn.execute("ALTER TABLE trees ADD COLUMN owner_uid TEXT DEFAULT ''")

            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    uid TEXT PRIMARY KEY,
                    primary_email TEXT DEFAULT '',
                    display_name TEXT DEFAULT '',
                    provider TEXT DEFAULT 'password',
                    backup_email TEXT DEFAULT '',
                    backup_prompt_seen INTEGER DEFAULT 0,
                    password_hash TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS auth_sessions (
                    token TEXT PRIMARY KEY,
                    uid TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS password_resets (
                    id TEXT PRIMARY KEY,
                    uid TEXT NOT NULL,
                    backup_email TEXT NOT NULL,
                    otp_hash TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    used INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()
        finally:
            conn.close()


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    return ""


def hash_password(password: str, salt_hex: str | None = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if not stored or ":" not in stored:
        return False
    salt_hex, dk_hex = stored.split(":", 1)
    expected = hash_password(password, salt_hex)
    return secrets.compare_digest(expected, f"{salt_hex}:{dk_hex}")


def hash_otp(otp: str, salt: str) -> str:
    return hashlib.sha256(f"{salt}:{otp}".encode("utf-8")).hexdigest()


def _b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _read_asn1_len(buf: bytes, idx: int) -> tuple[int, int]:
    first = buf[idx]
    idx += 1
    if first < 0x80:
        return first, idx
    num_bytes = first & 0x7F
    val = int.from_bytes(buf[idx:idx + num_bytes], "big")
    return val, idx + num_bytes


def _read_asn1_tlv(buf: bytes, idx: int) -> tuple[int, bytes, int]:
    tag = buf[idx]
    length, next_idx = _read_asn1_len(buf, idx + 1)
    end_idx = next_idx + length
    return tag, buf[next_idx:end_idx], end_idx


def _extract_rsa_pkcs8(pem_key: str) -> tuple[int, int]:
    """Giải mã khóa RSA PKCS#8 PEM thuần Python stdlib để ký JWT cho Firebase Service Account."""
    lines = [ln.strip() for ln in pem_key.strip().splitlines() if not ln.startswith("-----")]
    der = base64.b64decode("".join(lines))
    _, seq_body, _ = _read_asn1_tlv(der, 0)
    _, _, pos = _read_asn1_tlv(seq_body, 0)  # version
    _, _, pos = _read_asn1_tlv(seq_body, pos)  # algorithm identifier
    _, rsa_octet, _ = _read_asn1_tlv(seq_body, pos)  # privateKey octet string
    _, rsa_seq, _ = _read_asn1_tlv(rsa_octet, 0)
    _, _, rpos = _read_asn1_tlv(rsa_seq, 0)  # rsa version
    _, n_bytes, rpos = _read_asn1_tlv(rsa_seq, rpos)
    _, e_bytes, rpos = _read_asn1_tlv(rsa_seq, rpos)
    _, d_bytes, _ = _read_asn1_tlv(rsa_seq, rpos)
    return int.from_bytes(n_bytes, "big"), int.from_bytes(d_bytes, "big")


def _sign_rs256_jwt(client_email: str, private_key_pem: str, scope: str) -> str:
    now = int(time.time())
    header = _b64u(json.dumps({"alg": "RS256", "typ": "JWT"}).encode("utf-8"))
    claims = _b64u(
        json.dumps(
            {
                "iss": client_email,
                "scope": scope,
                "aud": "https://oauth2.googleapis.com/token",
                "iat": now,
                "exp": now + 3600,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{claims}".encode("ascii")
    digest = hashlib.sha256(signing_input).digest()
    digest_info = bytes.fromhex("3031300d060960864801650304020105000420") + digest

    n, d = _extract_rsa_pkcs8(private_key_pem)
    k = (n.bit_length() + 7) // 8
    ps_len = k - len(digest_info) - 3
    em = b"\x00\x01" + (b"\xff" * ps_len) + b"\x00" + digest_info
    sig_int = pow(int.from_bytes(em, "big"), d, n)
    sig_bytes = sig_int.to_bytes(k, "big")
    return f"{header}.{claims}.{_b64u(sig_bytes)}"


def _http_json_post(url: str, payload: dict, headers: dict | None = None) -> tuple[int, dict]:
    body = json.dumps(payload).encode("utf-8")
    req_headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=body, headers=req_headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="ignore")
        try:
            return err.code, json.loads(raw) if raw else {}
        except Exception:
            return err.code, {"error": raw}


def verify_firebase_id_token(id_token: str, cfg: dict) -> dict | None:
    api_key = cfg.get("firebaseApiKey", "")
    if not api_key or not id_token:
        return None
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={api_key}"
    status, data = _http_json_post(url, {"idToken": id_token})
    if status != 200:
        return None
    users = data.get("users")
    if not isinstance(users, list) or not users:
        return None
    fb_user = users[0]
    providers = fb_user.get("providerUserInfo") or []
    provider_id = providers[0].get("providerId", "password") if providers else "password"
    return {
        "uid": fb_user.get("localId", ""),
        "email": fb_user.get("email", ""),
        "displayName": fb_user.get("displayName", "") or (fb_user.get("email", "").split("@")[0] if fb_user.get("email") else "Người dùng"),
        "provider": provider_id,
    }


def update_firebase_user_password(uid: str, new_password: str, cfg: dict) -> tuple[bool, str]:
    sa = cfg.get("firebaseServiceAccount") or {}
    client_email = (sa.get("client_email") or "").strip()
    private_key = (sa.get("private_key") or "").strip()
    project_id = (cfg.get("firebaseProjectId") or "").strip()

    if not (client_email and private_key and project_id):
        return False, "Chưa điền đủ Firebase Service Account / projectId trong config.json để đổi mật khẩu Firebase."

    try:
        assertion = _sign_rs256_jwt(
            client_email,
            private_key,
            "https://www.googleapis.com/auth/identitytoolkit",
        )
        form_body = (
            f"grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion={assertion}"
        ).encode("utf-8")
        tok_req = urllib.request.Request(
            "https://oauth2.googleapis.com/token",
            data=form_body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urllib.request.urlopen(tok_req, timeout=15) as resp:
            tok_data = json.loads(resp.read().decode("utf-8"))
        access_token = tok_data.get("access_token", "")
        if not access_token:
            return False, "Không lấy được access token từ Google OAuth."

        upd_url = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts:update"
        status, upd_res = _http_json_post(
            upd_url,
            {"localId": uid, "password": new_password},
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if status == 200:
            return True, ""
        return False, str(upd_res.get("error", "Không thể cập nhật mật khẩu trên Firebase."))
    except Exception as exc:
        return False, f"Lỗi khi cập nhật mật khẩu Firebase: {exc}"


def send_otp_email(to_email: str, otp: str, cfg: dict) -> tuple[bool, str, str]:
    """Gửi mã OTP qua Gmail SMTP (không cần mua tên miền) hoặc Resend API."""
    html_body = (
        f"<div style='font-family:sans-serif;padding:20px;background:#0B1320;color:#FEF3C7;border-radius:12px;'>"
        f"<h2 style='color:#FBBF24;margin-top:0;'>🎄 Mã OTP khôi phục mật khẩu</h2>"
        f"<p>Mã xác nhận của bạn là:</p>"
        f"<p style='font-size:28px;font-weight:bold;letter-spacing:6px;color:#FFFFFF;background:#15803D;"
        f"display:inline-block;padding:10px 20px;border-radius:8px;'>{otp}</p>"
        f"<p style='color:#CBD5E1;font-size:13px;'>Mã có hiệu lực trong 10 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>"
        f"</div>"
    )

    gmail_user = (cfg.get("gmailUser") or "").strip()
    gmail_pass = (cfg.get("gmailAppPassword") or "").strip()
    if gmail_user and gmail_pass:
        try:
            msg = EmailMessage()
            msg["Subject"] = "Mã OTP khôi phục mật khẩu — Cây Thông Giáng Sinh"
            msg["From"] = f"Cây Thông Giáng Sinh <{gmail_user}>"
            msg["To"] = to_email
            msg.set_content(f"Mã OTP khôi phục mật khẩu của bạn là: {otp} (có hiệu lực trong 10 phút).")
            msg.add_alternative(html_body, subtype="html")

            context = ssl.create_default_context()
            with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=context, timeout=15) as smtp:
                smtp.login(gmail_user, gmail_pass)
                smtp.send_message(msg)
            return True, "Gmail", ""
        except Exception as exc:
            return False, "Gmail", f"Lỗi gửi Gmail SMTP: {exc}"

    resend_key = (cfg.get("resendApiKey") or "").strip()
    from_email = (cfg.get("resendFromEmail") or "").strip() or "Christmas Tree <onboarding@resend.dev>"
    if not resend_key:
        return False, "NONE", "EMAIL_NOT_CONFIGURED"

    status, res = _http_json_post(
        "https://api.resend.com/emails",
        {
            "from": from_email,
            "to": [to_email],
            "subject": "Mã OTP khôi phục mật khẩu — Cây Thông Giáng Sinh",
            "html": html_body,
        },
        headers={"Authorization": f"Bearer {resend_key}"},
    )
    if 200 <= status < 300:
        return True, "Resend", ""
    return False, "Resend", str(res.get("message") or res.get("error") or "Gửi email qua Resend thất bại.")


def row_to_user_dict(row: tuple) -> dict:
    uid, primary_email, display_name, provider, backup_email, backup_prompt_seen = row[:6]
    return {
        "uid": uid,
        "primaryEmail": primary_email or "",
        "displayName": display_name or "Người dùng",
        "provider": provider or "password",
        "backupEmail": backup_email or "",
        "backupPromptSeen": bool(backup_prompt_seen),
    }


def upsert_user_from_auth(uid: str, email: str, display_name: str, provider: str) -> dict:
    now_iso = datetime.now(timezone.utc).isoformat()
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            row = conn.execute(
                "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE uid = ?",
                (uid,),
            ).fetchone()
            if row:
                new_email = email or row[1]
                new_name = display_name or row[2]
                conn.execute(
                    "UPDATE users SET primary_email = ?, display_name = ?, updated_at = ? WHERE uid = ?",
                    (new_email, new_name, now_iso, uid),
                )
                conn.commit()
                updated = conn.execute(
                    "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE uid = ?",
                    (uid,),
                ).fetchone()
                return row_to_user_dict(updated)

            conn.execute(
                """
                INSERT INTO users (uid, primary_email, display_name, provider, backup_email, backup_prompt_seen, password_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, '', 0, '', ?, ?)
                """,
                (uid, email, display_name, provider, now_iso, now_iso),
            )
            conn.commit()
            created = conn.execute(
                "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE uid = ?",
                (uid,),
            ).fetchone()
            return row_to_user_dict(created)
        finally:
            conn.close()


def create_local_session(uid: str) -> str:
    token = f"locsess_{secrets.token_urlsafe(24)}"
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=7)
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            conn.execute(
                "INSERT INTO auth_sessions (token, uid, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, uid, expires.isoformat(), now.isoformat()),
            )
            conn.commit()
        finally:
            conn.close()
    return token


def authenticate_request(headers, cfg: dict) -> dict | None:
    auth_header = headers.get("Authorization", "").strip()
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None

    # 1. Phiên cục bộ (khi chưa điền Firebase API Key)
    if token.startswith("locsess_"):
        now_iso = datetime.now(timezone.utc).isoformat()
        with DB_LOCK:
            conn = sqlite3.connect(DB_PATH)
            try:
                row = conn.execute(
                    """
                    SELECT u.uid, u.primary_email, u.display_name, u.provider, u.backup_email, u.backup_prompt_seen
                    FROM auth_sessions s
                    JOIN users u ON u.uid = s.uid
                    WHERE s.token = ? AND s.expires_at > ?
                    """,
                    (token, now_iso),
                ).fetchone()
            finally:
                conn.close()
        return row_to_user_dict(row) if row else None

    # 2. Firebase ID Token
    fb_user = verify_firebase_id_token(token, cfg)
    if not fb_user or not fb_user.get("uid"):
        return None
    return upsert_user_from_auth(
        fb_user["uid"],
        fb_user["email"],
        fb_user["displayName"],
        fb_user["provider"],
    )


def save_data_uri_to_media(data_uri: str) -> str:
    if not isinstance(data_uri, str) or not data_uri.startswith("data:"):
        return data_uri

    match = re.match(r"^data:([^;,]+)(;base64)?,(.*)$", data_uri, re.DOTALL)
    if not match:
        return data_uri

    mime_type = match.group(1).strip().lower()
    is_base64 = bool(match.group(2))
    payload = match.group(3)

    ext = MIME_TO_EXT.get(mime_type)
    if not ext:
        guessed = mimetypes.guess_extension(mime_type)
        ext = guessed if guessed in ALLOWED_MEDIA_EXTS else ""
    if not ext or ext not in ALLOWED_MEDIA_EXTS:
        return data_uri

    try:
        raw_bytes = base64.b64decode(payload) if is_base64 else unquote(payload).encode("utf-8")
    except Exception:
        return data_uri

    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("File đính kèm vượt quá giới hạn 25MB.")

    filename = f"{uuid.uuid4().hex[:16]}{ext}"
    (MEDIA_DIR / filename).write_bytes(raw_bytes)
    return f"/media/{filename}"


def externalize_tree_media(tree: dict) -> dict:
    cleaned = json.loads(json.dumps(tree))
    if cleaned.get("bgMusic"):
        cleaned["bgMusic"] = save_data_uri_to_media(cleaned["bgMusic"])

    gifts = cleaned.get("gifts")
    if isinstance(gifts, list):
        for gift in gifts:
            if not isinstance(gift, dict):
                continue
            if isinstance(gift.get("photoItems"), list):
                for item in gift["photoItems"]:
                    if isinstance(item, dict) and item.get("src"):
                        item["src"] = save_data_uri_to_media(item["src"])
            if gift.get("video"):
                gift["video"] = save_data_uri_to_media(gift["video"])
            if gift.get("audio"):
                gift["audio"] = save_data_uri_to_media(gift["audio"])
    return cleaned


def generate_short_id() -> str:
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
    return "".join(secrets.choice(alphabet) for _ in range(8))


class ChristmasRequestHandler(SimpleHTTPRequestHandler):
    """Phục vụ file tĩnh + REST API cây thông, media, Firebase Auth & Resend OTP."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self) -> None:
        path = urlparse(self.path).path
        if path == "/" or path.endswith((".html", ".css", ".js")):
            self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_body_bytes(self) -> bytes:
        length_str = self.headers.get("Content-Length")
        if not length_str:
            return b""
        length = int(length_str)
        if length > MAX_UPLOAD_BYTES + 1024 * 1024:
            raise ValueError("Dữ liệu gửi lên vượt quá giới hạn cho phép (25MB).")
        return self.rfile.read(length)

    def _read_json_body(self) -> dict:
        raw = self._read_body_bytes()
        if not raw:
            return {}
        parsed = json.loads(raw.decode("utf-8"))
        return parsed if isinstance(parsed, dict) else {}

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/data/") or path in ("/server.py", "/config.json", "/config.example.json"):
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return

        if path.startswith("/media/"):
            self._serve_media_file(path[len("/media/"):])
            return

        if path == "/api/server-info":
            cfg = load_config()
            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": True,
                    "lanIp": get_lan_ip(),
                    "firebaseConfigured": bool(cfg.get("firebaseApiKey")),
                    "resendConfigured": bool(cfg.get("resendApiKey")),
                },
            )
            return

        if path == "/api/auth/me":
            cfg = load_config()
            user = authenticate_request(self.headers, cfg)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Chưa đăng nhập."})
                return
            needs_prompt = not user["backupEmail"] and not user["backupPromptSeen"]
            self._send_json(HTTPStatus.OK, {"user": user, "needsBackupPrompt": needs_prompt})
            return

        if path == "/api/my-trees":
            cfg = load_config()
            user = authenticate_request(self.headers, cfg)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Vui lòng đăng nhập để xem danh sách cây thông."})
                return
            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    rows = conn.execute(
                        """
                        SELECT id, data_json, created_at, updated_at
                        FROM trees
                        WHERE owner_uid = ?
                        ORDER BY updated_at DESC
                        """,
                        (user["uid"],),
                    ).fetchall()
                finally:
                    conn.close()

            items = []
            for tid, data_json, created_at, updated_at in rows:
                t = json.loads(data_json)
                items.append(
                    {
                        "id": tid,
                        "owner": t.get("owner", "Cây thông Giáng sinh"),
                        "greeting": t.get("greeting", ""),
                        "giftCount": len(t.get("gifts") or []),
                        "createdAt": created_at,
                        "updatedAt": updated_at,
                    }
                )
            self._send_json(HTTPStatus.OK, {"trees": items})
            return

        if path.startswith("/api/trees/"):
            tree_id = path[len("/api/trees/"):].strip("/")
            if not re.fullmatch(r"[A-Za-z0-9_-]{3,40}", tree_id):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mã cây thông không hợp lệ."})
                return

            cfg = load_config()
            user = authenticate_request(self.headers, cfg)
            req_token = self.headers.get("X-Owner-Token", "").strip()

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    row = conn.execute(
                        "SELECT owner_token, owner_uid, data_json, updated_at FROM trees WHERE id = ?",
                        (tree_id,),
                    ).fetchone()
                finally:
                    conn.close()

            if not row:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Không tìm thấy cây thông này."})
                return

            owner_token, owner_uid, data_json, updated_at = row
            tree_data = json.loads(data_json)
            tree_data["treeId"] = tree_id

            is_owner = False
            if user and owner_uid and secrets.compare_digest(user["uid"], owner_uid):
                is_owner = True
            elif req_token and secrets.compare_digest(req_token, owner_token):
                is_owner = True

            self._send_json(
                HTTPStatus.OK,
                {"tree": tree_data, "isOwner": is_owner, "updatedAt": updated_at},
            )
            return

        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        cfg = load_config()

        # 1. Đồng bộ phiên từ Firebase ID Token
        if path == "/api/auth/session":
            user = authenticate_request(self.headers, cfg)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Phiên đăng nhập Firebase không hợp lệ."})
                return
            needs_prompt = not user["backupEmail"] and not user["backupPromptSeen"]
            self._send_json(HTTPStatus.OK, {"user": user, "needsBackupPrompt": needs_prompt})
            return

        # 2. Đăng ký Email/Mật khẩu cục bộ (dùng khi chưa điền Firebase API Key)
        if path == "/api/auth/register-local":
            if cfg.get("firebaseApiKey"):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Hệ thống đang bật Firebase Auth."})
                return
            try:
                body = self._read_json_body()
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu không hợp lệ."})
                return

            email = (body.get("email") or "").strip().lower()
            password = str(body.get("password") or "")
            display_name = (body.get("displayName") or "").strip() or (email.split("@")[0] if email else "Người dùng")

            if not EMAIL_RE.match(email):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Địa chỉ email không hợp lệ."})
                return
            if len(password) < 6:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mật khẩu cần tối thiểu 6 ký tự."})
                return

            now_iso = datetime.now(timezone.utc).isoformat()
            uid = f"local_{uuid.uuid4().hex[:14]}"
            pw_hash = hash_password(password)

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    dup = conn.execute(
                        "SELECT uid FROM users WHERE LOWER(primary_email) = ? AND provider = 'password'",
                        (email,),
                    ).fetchone()
                    if dup:
                        self._send_json(HTTPStatus.CONFLICT, {"error": "Email này đã được đăng ký."})
                        return
                    conn.execute(
                        """
                        INSERT INTO users (uid, primary_email, display_name, provider, backup_email, backup_prompt_seen, password_hash, created_at, updated_at)
                        VALUES (?, ?, ?, 'password', '', 0, ?, ?, ?)
                        """,
                        (uid, email, display_name, pw_hash, now_iso, now_iso),
                    )
                    conn.commit()
                    row = conn.execute(
                        "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE uid = ?",
                        (uid,),
                    ).fetchone()
                finally:
                    conn.close()

            token = create_local_session(uid)
            user = row_to_user_dict(row)
            self._send_json(HTTPStatus.CREATED, {"token": token, "user": user, "needsBackupPrompt": True})
            return

        # 3. Đăng nhập cục bộ / OAuth mô phỏng khi chưa điền Firebase API Key
        if path == "/api/auth/login-local":
            if cfg.get("firebaseApiKey"):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Hệ thống đang bật Firebase Auth."})
                return
            try:
                body = self._read_json_body()
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu không hợp lệ."})
                return

            provider = (body.get("provider") or "password").strip()
            email = (body.get("email") or "").strip().lower()
            password = str(body.get("password") or "")
            display_name = (body.get("displayName") or "").strip()

            if provider in ("google.com", "facebook.com", "github.com"):
                if not email:
                    slug = provider.split(".")[0]
                    email = f"{slug}.demo@wintertree.local"
                if not display_name:
                    label = {"google.com": "Google User", "facebook.com": "Facebook User", "github.com": "GitHub User"}[provider]
                    display_name = label

                with DB_LOCK:
                    conn = sqlite3.connect(DB_PATH)
                    try:
                        row = conn.execute(
                            "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE LOWER(primary_email) = ? AND provider = ?",
                            (email, provider),
                        ).fetchone()
                    finally:
                        conn.close()

                if row:
                    user = row_to_user_dict(row)
                else:
                    uid = f"oauth_{provider.split('.')[0]}_{uuid.uuid4().hex[:10]}"
                    user = upsert_user_from_auth(uid, email, display_name, provider)

                token = create_local_session(user["uid"])
                needs_prompt = not user["backupEmail"] and not user["backupPromptSeen"]
                self._send_json(HTTPStatus.OK, {"token": token, "user": user, "needsBackupPrompt": needs_prompt})
                return

            if not EMAIL_RE.match(email) or not password:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Vui lòng nhập email và mật khẩu."})
                return

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    row = conn.execute(
                        "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen, password_hash FROM users WHERE LOWER(primary_email) = ? AND provider = 'password'",
                        (email,),
                    ).fetchone()
                finally:
                    conn.close()

            if not row or not verify_password(password, row[6]):
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Email hoặc mật khẩu không đúng."})
                return

            user = row_to_user_dict(row)
            token = create_local_session(user["uid"])
            needs_prompt = not user["backupEmail"] and not user["backupPromptSeen"]
            self._send_json(HTTPStatus.OK, {"token": token, "user": user, "needsBackupPrompt": needs_prompt})
            return

        # 4. Đăng xuất (xóa phiên cục bộ nếu có)
        if path == "/api/auth/logout":
            auth_header = self.headers.get("Authorization", "").strip()
            if auth_header.startswith("Bearer locsess_"):
                token = auth_header[7:].strip()
                with DB_LOCK:
                    conn = sqlite3.connect(DB_PATH)
                    try:
                        conn.execute("DELETE FROM auth_sessions WHERE token = ?", (token,))
                        conn.commit()
                    finally:
                        conn.close()
            self._send_json(HTTPStatus.OK, {"ok": True})
            return

        # 5. Quên mật khẩu - Yêu cầu gửi mã OTP qua Resend tới email dự phòng
        if path == "/api/auth/forgot-password/request":
            try:
                body = self._read_json_body()
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu không hợp lệ."})
                return

            backup_email = (body.get("backupEmail") or "").strip().lower()
            if not EMAIL_RE.match(backup_email):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Vui lòng nhập địa chỉ email dự phòng hợp lệ."})
                return

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    user_row = conn.execute(
                        "SELECT uid, primary_email, provider FROM users WHERE LOWER(backup_email) = ?",
                        (backup_email,),
                    ).fetchone()
                finally:
                    conn.close()

            if not user_row:
                self._send_json(
                    HTTPStatus.NOT_FOUND,
                    {"error": "Không tìm thấy tài khoản nào liên kết với email dự phòng này."},
                )
                return

            uid = user_row[0]
            otp = f"{secrets.randbelow(1000000):06d}"
            reset_id = uuid.uuid4().hex[:16]
            otp_digest = hash_otp(otp, reset_id)
            now = datetime.now(timezone.utc)
            expires = now + timedelta(minutes=10)

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    conn.execute("UPDATE password_resets SET used = 1 WHERE uid = ? AND used = 0", (uid,))
                    conn.execute(
                        """
                        INSERT INTO password_resets (id, uid, backup_email, otp_hash, expires_at, used, created_at)
                        VALUES (?, ?, ?, ?, ?, 0, ?)
                        """,
                        (reset_id, uid, backup_email, otp_digest, expires.isoformat(), now.isoformat()),
                    )
                    conn.commit()
                finally:
                    conn.close()

            sent, provider_used, err_msg = send_otp_email(backup_email, otp, cfg)
            if sent:
                self._send_json(
                    HTTPStatus.OK,
                    {"ok": True, "message": f"Đã gửi mã OTP 6 chữ số đến email dự phòng {backup_email} qua {provider_used}."},
                )
                return

            if err_msg == "EMAIL_NOT_CONFIGURED":
                print(f"[DEV OTP] Backup email={backup_email} | OTP={otp}")
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "ok": True,
                        "previewMode": True,
                        "devOtp": otp,
                        "message": f"Chưa điền Gmail App Password / Resend Key nên đang ở chế độ thử nghiệm. Mã OTP tạm: {otp}",
                    },
                )
                return

            self._send_json(HTTPStatus.BAD_GATEWAY, {"error": f"Không gửi được email: {err_msg}"})
            return

        # 6. Quên mật khẩu - Xác minh OTP và đặt lại mật khẩu mới
        if path == "/api/auth/forgot-password/confirm":
            try:
                body = self._read_json_body()
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu không hợp lệ."})
                return

            backup_email = (body.get("backupEmail") or "").strip().lower()
            otp = str(body.get("otp") or "").strip()
            new_password = str(body.get("newPassword") or "")

            if not EMAIL_RE.match(backup_email) or not re.fullmatch(r"\d{6}", otp):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Email dự phòng hoặc mã OTP 6 số không hợp lệ."})
                return
            if len(new_password) < 6:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mật khẩu mới phải có tối thiểu 6 ký tự."})
                return

            now_iso = datetime.now(timezone.utc).isoformat()
            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    row = conn.execute(
                        """
                        SELECT r.id, r.uid, r.otp_hash, r.expires_at, u.password_hash, u.provider
                        FROM password_resets r
                        JOIN users u ON u.uid = r.uid
                        WHERE LOWER(r.backup_email) = ? AND r.used = 0
                        ORDER BY r.created_at DESC
                        LIMIT 1
                        """,
                        (backup_email,),
                    ).fetchone()
                finally:
                    conn.close()

            if not row:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mã OTP không tồn tại hoặc đã được sử dụng."})
                return

            reset_id, uid, stored_hash, expires_at, local_pw_hash, provider = row
            if expires_at <= now_iso:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới."})
                return
            if not secrets.compare_digest(hash_otp(otp, reset_id), stored_hash):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Mã OTP không chính xác."})
                return

            # Cập nhật mật khẩu trên Firebase (nếu cấu hình Service Account) hoặc mật khẩu cục bộ
            if uid.startswith("local_") or (local_pw_hash and not cfg.get("firebaseApiKey")):
                new_hash = hash_password(new_password)
                with DB_LOCK:
                    conn = sqlite3.connect(DB_PATH)
                    try:
                        conn.execute("UPDATE users SET password_hash = ?, updated_at = ? WHERE uid = ?", (new_hash, now_iso, uid))
                        conn.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (reset_id,))
                        conn.commit()
                    finally:
                        conn.close()
                self._send_json(HTTPStatus.OK, {"ok": True, "message": "Đổi mật khẩu thành công! Bạn có thể đăng nhập ngay."})
                return

            ok_fb, fb_err = update_firebase_user_password(uid, new_password, cfg)
            if not ok_fb:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": fb_err})
                return

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    conn.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (reset_id,))
                    conn.commit()
                finally:
                    conn.close()

            self._send_json(HTTPStatus.OK, {"ok": True, "message": "Đã cập nhật mật khẩu Firebase thành công!"})
            return

        # 7. Upload media nhị phân trực tiếp (/api/media)
        if path == "/api/media":
            try:
                raw_bytes = self._read_body_bytes()
            except ValueError as exc:
                self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": str(exc)})
                return

            if not raw_bytes:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "File rỗng."})
                return
            if len(raw_bytes) > MAX_UPLOAD_BYTES:
                self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "File vượt quá 25MB."})
                return

            orig_name = unquote(self.headers.get("X-Filename", "")).strip()
            content_type = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
            ext = Path(orig_name).suffix.lower() if orig_name else ""
            if ext not in ALLOWED_MEDIA_EXTS:
                ext = MIME_TO_EXT.get(content_type, "")
            if ext not in ALLOWED_MEDIA_EXTS:
                self._send_json(
                    HTTPStatus.UNSUPPORTED_MEDIA_TYPE,
                    {"error": "Định dạng file chưa được hỗ trợ."},
                )
                return

            filename = f"{uuid.uuid4().hex[:16]}{ext}"
            (MEDIA_DIR / filename).write_bytes(raw_bytes)
            self._send_json(HTTPStatus.CREATED, {"url": f"/media/{filename}", "size": len(raw_bytes)})
            return

        # 8. Tạo cây thông mới (/api/trees) — BẮT BUỘC ĐĂNG NHẬP
        if path == "/api/trees":
            user = authenticate_request(self.headers, cfg)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Vui lòng đăng nhập để tạo cây thông."})
                return

            try:
                body = self._read_json_body()
                tree = body.get("tree")
                if not isinstance(tree, dict):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu cây thông không hợp lệ."})
                    return

                tree = externalize_tree_media(tree)
                tree_id = generate_short_id()
                owner_token = secrets.token_urlsafe(24)
                tree["treeId"] = tree_id
                now_iso = datetime.now(timezone.utc).isoformat()

                with DB_LOCK:
                    conn = sqlite3.connect(DB_PATH)
                    try:
                        conn.execute(
                            """
                            INSERT INTO trees (id, owner_token, owner_uid, data_json, created_at, updated_at)
                            VALUES (?, ?, ?, ?, ?, ?)
                            """,
                            (tree_id, owner_token, user["uid"], json.dumps(tree, ensure_ascii=False), now_iso, now_iso),
                        )
                        conn.commit()
                    finally:
                        conn.close()

                self._send_json(
                    HTTPStatus.CREATED,
                    {"id": tree_id, "ownerToken": owner_token, "tree": tree},
                )
                return
            except ValueError as exc:
                self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": str(exc)})
                return
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Không thể tạo cây thông."})
                return

        self.send_error(HTTPStatus.NOT_FOUND, "Not Found")

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        cfg = load_config()

        # Cập nhật email dự phòng hoặc bỏ qua pop-up
        if path == "/api/account/backup-email":
            user = authenticate_request(self.headers, cfg)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Vui lòng đăng nhập."})
                return

            try:
                body = self._read_json_body()
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu không hợp lệ."})
                return

            skip = bool(body.get("skip"))
            backup_email = (body.get("backupEmail") or "").strip().lower()
            now_iso = datetime.now(timezone.utc).isoformat()

            if not skip:
                if not EMAIL_RE.match(backup_email):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Địa chỉ email dự phòng không hợp lệ."})
                    return

            with DB_LOCK:
                conn = sqlite3.connect(DB_PATH)
                try:
                    if not skip:
                        dup = conn.execute(
                            "SELECT uid FROM users WHERE LOWER(backup_email) = ? AND uid != ?",
                            (backup_email, user["uid"]),
                        ).fetchone()
                        if dup:
                            self._send_json(
                                HTTPStatus.CONFLICT,
                                {"error": "Email dự phòng này đang gắn với một tài khoản khác."},
                            )
                            return
                        conn.execute(
                            "UPDATE users SET backup_email = ?, backup_prompt_seen = 1, updated_at = ? WHERE uid = ?",
                            (backup_email, now_iso, user["uid"]),
                        )
                    else:
                        conn.execute(
                            "UPDATE users SET backup_prompt_seen = 1, updated_at = ? WHERE uid = ?",
                            (now_iso, user["uid"]),
                        )
                    conn.commit()
                    row = conn.execute(
                        "SELECT uid, primary_email, display_name, provider, backup_email, backup_prompt_seen FROM users WHERE uid = ?",
                        (user["uid"],),
                    ).fetchone()
                finally:
                    conn.close()

            self._send_json(HTTPStatus.OK, {"ok": True, "user": row_to_user_dict(row)})
            return

        # Cập nhật cây thông (/api/trees/<id>)
        if path.startswith("/api/trees/"):
            tree_id = path[len("/api/trees/"):].strip("/")
            user = authenticate_request(self.headers, cfg)
            req_token = self.headers.get("X-Owner-Token", "").strip()

            try:
                body = self._read_json_body()
                tree = body.get("tree")
                if not isinstance(tree, dict):
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Dữ liệu cập nhật không hợp lệ."})
                    return

                tree = externalize_tree_media(tree)
                tree["treeId"] = tree_id
                now_iso = datetime.now(timezone.utc).isoformat()

                with DB_LOCK:
                    conn = sqlite3.connect(DB_PATH)
                    try:
                        row = conn.execute(
                            "SELECT owner_token, owner_uid FROM trees WHERE id = ?",
                            (tree_id,),
                        ).fetchone()
                        if not row:
                            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Không tìm thấy cây thông."})
                            return

                        stored_token, owner_uid = row
                        authorized = False
                        if user and owner_uid and secrets.compare_digest(user["uid"], owner_uid):
                            authorized = True
                        elif req_token and secrets.compare_digest(req_token, stored_token):
                            authorized = True

                        if not authorized:
                            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Bạn không có quyền sửa cây thông này."})
                            return

                        conn.execute(
                            "UPDATE trees SET data_json = ?, updated_at = ? WHERE id = ?",
                            (json.dumps(tree, ensure_ascii=False), now_iso, tree_id),
                        )
                        conn.commit()
                    finally:
                        conn.close()

                self._send_json(HTTPStatus.OK, {"ok": True, "tree": tree})
                return
            except ValueError as exc:
                self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": str(exc)})
                return
            except Exception:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Không thể cập nhật cây thông."})
                return

        self.send_error(HTTPStatus.NOT_FOUND, "Not Found")

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        cfg = load_config()

        if not path.startswith("/api/trees/"):
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        tree_id = path[len("/api/trees/"):].strip("/")
        user = authenticate_request(self.headers, cfg)
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Vui lòng đăng nhập để xóa cây thông."})
            return

        try:
            body = self._read_json_body()
        except Exception:
            body = {}

        confirm_name = str(body.get("confirmName") or "").strip().casefold()

        with DB_LOCK:
            conn = sqlite3.connect(DB_PATH)
            try:
                row = conn.execute(
                    "SELECT owner_uid, data_json FROM trees WHERE id = ?",
                    (tree_id,),
                ).fetchone()
                if not row:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Không tìm thấy cây thông."})
                    return

                owner_uid, data_json = row
                if not owner_uid or not secrets.compare_digest(user["uid"], owner_uid):
                    self._send_json(HTTPStatus.FORBIDDEN, {"error": "Bạn không có quyền xóa cây thông này."})
                    return

                tree_data = json.loads(data_json)
                actual_name = str(tree_data.get("owner") or "").strip().casefold()
                if not confirm_name or confirm_name != actual_name:
                    self._send_json(
                        HTTPStatus.BAD_REQUEST,
                        {"error": "Tên cây thông nhập xác nhận không khớp."},
                    )
                    return

                conn.execute("DELETE FROM trees WHERE id = ?", (tree_id,))
                conn.commit()
            finally:
                conn.close()

        self._send_json(HTTPStatus.OK, {"ok": True, "deletedId": tree_id})

    def _serve_media_file(self, rel_name: str) -> None:
        safe_name = Path(rel_name).name
        if not safe_name or safe_name != rel_name:
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return

        file_path = MEDIA_DIR / safe_name
        if not file_path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Media not found")
            return

        ctype, _ = mimetypes.guess_type(str(file_path))
        content_type = ctype or "application/octet-stream"
        file_size = file_path.stat().st_size
        range_header = self.headers.get("Range")

        if range_header and range_header.startswith("bytes="):
            m = re.match(r"bytes=(\d+)-(\d*)", range_header)
            if m:
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else file_size - 1
                end = min(end, file_size - 1)
                if start <= end < file_size:
                    length = end - start + 1
                    self.send_response(HTTPStatus.PARTIAL_CONTENT)
                    self.send_header("Content-Type", content_type)
                    self.send_header("Accept-Ranges", "bytes")
                    self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
                    self.send_header("Content-Length", str(length))
                    self.end_headers()
                    with file_path.open("rb") as f:
                        f.seek(start)
                        self.wfile.write(f.read(length))
                    return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(file_size))
        self.end_headers()
        self.wfile.write(file_path.read_bytes())


def run_server() -> None:
    init_storage()
    port = int(os.environ.get("PORT", "8766"))
    host = os.environ.get("HOST", "0.0.0.0")
    server = ThreadingHTTPServer((host, port), ChristmasRequestHandler)
    lan_ip = get_lan_ip()
    print(f"Christmas Tree Server listening on http://127.0.0.1:{port}/")
    if lan_ip:
        print(f"LAN access for phones/other devices: http://{lan_ip}:{port}/")
    server.serve_forever()


if __name__ == "__main__":
    run_server()
