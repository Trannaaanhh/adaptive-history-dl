"""Brevo (Sendinblue) Transactional Email Service for OTP verification."""
import json
import logging
import random
import string
import urllib.error
import urllib.request
from src.core.config import settings

logger = logging.getLogger(__name__)

def generate_otp(length: int = 6) -> str:
    """Generate a random numeric OTP."""
    return "".join(random.choices(string.digits, k=length))

def build_otp_email_html(full_name: str, otp_code: str) -> str:
    """Build a rich, responsive HTML email template for registration OTP."""
    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Mã Xác Thực Kích Hoạt Tài Khoản</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f3ee; margin: 0; padding: 20px; color: #2b2520; }}
    .container {{ max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e0d7cb; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }}
    .header {{ background: linear-gradient(135deg, #7c1c1c 0%, #4a0e0e 100%); padding: 32px 24px; text-align: center; color: #fef3c7; }}
    .header h1 {{ margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }}
    .header p {{ margin: 8px 0 0; font-size: 13px; color: #fde68a; opacity: 0.9; }}
    .content {{ padding: 32px 28px; line-height: 1.6; font-size: 15px; }}
    .greeting {{ font-size: 16px; font-weight: 600; color: #1c1917; margin-bottom: 12px; }}
    .otp-box {{ background: #fffbeb; border: 2px dashed #d97706; border-radius: 10px; padding: 20px; text-align: center; margin: 24px 0; }}
    .otp-code {{ font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #9a3412; font-family: 'Courier New', Courier, monospace; margin: 8px 0; }}
    .otp-exp {{ font-size: 13px; color: #b45309; margin: 0; }}
    .footer {{ background: #faf8f5; border-top: 1px solid #eee8df; padding: 20px 24px; text-align: center; font-size: 12px; color: #78716c; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Học Viện Công Nghệ Bưu Chính Viễn Thông</h1>
      <p>Cổng Học Tập Thích Ứng Môn Lịch Sử Việt Nam (Adaptive History LMS)</p>
    </div>
    <div class="content">
      <div class="greeting">Xin chào {full_name},</div>
      <p>Cảm ơn bạn đã đăng ký tài khoản trên nền tảng học tập thích ứng lịch sử. Để hoàn tất việc đăng ký và kích hoạt tài khoản của mình, vui lòng sử dụng mã xác thực OTP bên dưới:</p>
      
      <div class="otp-box">
        <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #78350f; font-weight: 600;">Mã Xác Thực Của Bạn</div>
        <div class="otp-code">{otp_code}</div>
        <p class="otp-exp">Mã có hiệu lực trong vòng <strong>{settings.EMAIL_VERIFICATION_EXPIRY_MINUTES} phút</strong>. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.</p>
      </div>

      <p style="font-size: 13px; color: #57534e;">Nếu bạn không thực hiện yêu cầu đăng ký này, xin vui lòng bỏ qua email hoặc liên hệ với ban quản trị hệ thống.</p>
    </div>
    <div class="footer">
      <p style="margin: 0;">© 2026 Adaptive History Deep Learning Platform. All rights reserved.</p>
      <p style="margin: 4px 0 0;">Phát triển phục vụ Đồ án Tốt nghiệp CNTT - PTIT.</p>
    </div>
  </div>
</body>
</html>"""

def send_registration_otp(email: str, full_name: str, otp_code: str) -> bool:
    """Send registration OTP email via Brevo Transactional Email API or fallback console log."""
    api_key = settings.BREVO_API_KEY.strip()

    if not api_key:
        print("\n" + "=" * 65)
        print(" [BREVO EMAIL DEV MODE] BREVO_API_KEY is not configured.")
        print(f" [EMAIL TO]:  {email} ({full_name})")
        print(f" [OTP CODE]:  >>> {otp_code} <<<")
        print(f" [EXPIRY]:    {settings.EMAIL_VERIFICATION_EXPIRY_MINUTES} minutes")
        print("=" * 65 + "\n")
        logger.warning(f"BREVO DEV MODE: Simulated OTP {otp_code} sent to {email}")
        return True

    payload = {
        "sender": {
            "name": settings.BREVO_SENDER_NAME,
            "email": settings.BREVO_SENDER_EMAIL
        },
        "to": [
            {
                "email": email,
                "name": full_name
            }
        ],
        "subject": f"[{otp_code}] Mã xác thực tài khoản Cổng Học Tập Thích Ứng Lịch Sử",
        "htmlContent": build_otp_email_html(full_name, otp_code)
    }

    try:
        req = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "AdaptiveHistory-Core/1.0"
            },
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            resp_body = resp.read().decode("utf-8")
            logger.info(f"Brevo email sent successfully to {email}: {resp_body}")
            return True
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8", errors="ignore")
        logger.error(f"Brevo HTTP error {e.code}: {err_msg}")
        print("\n" + "=" * 65)
        print(f" [BREVO ERROR {e.code}] Falling back to console log:")
        print(f" [EMAIL TO]:  {email} ({full_name})")
        print(f" [OTP CODE]:  >>> {otp_code} <<<")
        print("=" * 65 + "\n")
        return True
    except Exception as e:
        logger.error(f"Failed to send email via Brevo: {e}")
        print("\n" + "=" * 65)
        print(f" [BREVO EXCEPTION] Falling back to console log: {e}")
        print(f" [EMAIL TO]:  {email} ({full_name})")
        print(f" [OTP CODE]:  >>> {otp_code} <<<")
        print("=" * 65 + "\n")
        return True
