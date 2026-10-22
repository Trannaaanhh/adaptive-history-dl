"""Unit and integration tests for Authentication, Brevo OTP and RBAC."""
try:
    import pytest
except ImportError:
    pytest = None
from datetime import timedelta
import os
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/core-service'))

from src.core.security import (
    verify_password, get_password_hash, create_access_token, 
    create_refresh_token, decode_token
)
from src.services.email_service import generate_otp, build_otp_email_html, send_registration_otp

def test_password_hashing():
    pw = "SecretPassword@2026"
    hashed = get_password_hash(pw)
    assert hashed != pw
    assert verify_password(pw, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_tokens():
    user_id = "11111111-1111-1111-1111-111111111111"
    access = create_access_token(user_id, expires_delta=timedelta(minutes=15))
    payload = decode_token(access)
    assert payload is not None
    assert payload["sub"] == user_id
    assert payload["type"] == "access"

    refresh = create_refresh_token(user_id, expires_delta=timedelta(days=7))
    r_payload = decode_token(refresh)
    assert r_payload is not None
    assert r_payload["sub"] == user_id
    assert r_payload["type"] == "refresh"

def test_otp_generation():
    otp = generate_otp(6)
    assert len(otp) == 6
    assert otp.isdigit()

def test_brevo_email_template():
    html = build_otp_email_html("Nguyễn Văn Hùng", "849201")
    assert "Nguyễn Văn Hùng" in html
    assert "849201" in html
    assert "Học Viện Công Nghệ Bưu Chính Viễn Thông" in html

def test_brevo_dev_fallback_send():
    # In dev mode without API key, send_registration_otp logs to console and returns True
    res = send_registration_otp("student@ptit.edu.vn", "Học sinh Test", "123456")
    assert res is True

if __name__ == '__main__':
    test_password_hashing()
    test_jwt_tokens()
    test_otp_generation()
    test_brevo_email_template()
    test_brevo_dev_fallback_send()
    print(">>> ALL 5 AUTH & BREVO UNIT TESTS PASSED SUCCESSFULLY! <<<")

