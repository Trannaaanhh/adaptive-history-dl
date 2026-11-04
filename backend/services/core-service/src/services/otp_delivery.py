"""OTP delivery adapters. Provider acceptance is not proof of handset delivery."""
import logging
import os
import re
import httpx
from html import escape
from src.core.config import settings
log=logging.getLogger(__name__)
BREVO_SMS_URL = 'https://api.brevo.com/v3/transactionalSMS/send'
SMS_LABELS = {'REGISTER_OTP': 'xac thuc tai khoan', 'RESET_PASSWORD': 'dat lai mat khau'}
def normalize_phone(value):
    value=value.strip().replace(' ','').replace('-','')
    if value.startswith('+84'):value='0'+value[3:]
    if not re.fullmatch(r'0[0-9]{9}',value):raise ValueError('Số điện thoại Việt Nam phải có 10 chữ số')
    return value

async def _brevo_sms(phone, code, purpose):
    key = settings.BREVO_API_KEY.strip()
    sender = settings.BREVO_SMS_SENDER.strip()
    if not key or not re.fullmatch(r'[A-Za-z0-9]{3,11}', sender) or not any(c.isalpha() for c in sender):
        log.warning('OTP provider=brevo_sms configuration_missing_or_invalid (API key or registered sender)')
        return False
    try:
        recipient = '84' + normalize_phone(phone)[1:]
    except (ValueError, AttributeError):
        log.warning('OTP provider=brevo_sms invalid_recipient')
        return False
    if purpose not in SMS_LABELS or not re.fullmatch(r'[0-9]{6}', code):
        log.warning('OTP provider=brevo_sms invalid_purpose_or_code')
        return False
    payload = {
        'sender': sender, 'recipient': recipient,
        'content': f'Hanh Trinh Lich Su: Ma {SMS_LABELS[purpose]} cua ban la {code}. '
                   'Hieu luc 15 phut. Khong chia se ma.',
        'type': 'transactional', 'unicodeEnabled': False, 'tag': purpose,
    }
    try:
        # Do not retry/fallback: timeout can occur after the provider accepted SMS.
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(BREVO_SMS_URL,
                headers={'api-key': key, 'Accept': 'application/json'}, json=payload)
    except httpx.HTTPError as exc:
        log.warning('OTP provider=brevo_sms transport_error=%s', type(exc).__name__)
        return False
    if not response.is_success:
        log.warning('OTP provider=brevo_sms rejected status=%s', response.status_code)
        return False
    try:
        body = response.json()
        message_id = body.get('messageId') if isinstance(body, dict) else None
        accepted = (isinstance(message_id, (int, str)) and not isinstance(message_id, bool)
                    and bool(str(message_id).strip()) and message_id != 0)
    except ValueError:
        accepted = False
    if not accepted:
        log.warning('OTP provider=brevo_sms invalid_acknowledgement status=%s', response.status_code)
        return False
    log.info('OTP provider=brevo_sms accepted')
    return True
async def deliver(user,code,purpose):
    if settings.ENVIRONMENT=='development' and settings.DEV_ALLOW_DEFAULT_OTP:
        log.warning('Development %s OTP for %s: %s',purpose,user.username,code);return True
    if user.email:
        if not settings.BREVO_API_KEY.strip() or not settings.BREVO_SENDER_EMAIL.strip():
            log.warning('OTP provider=brevo_email configuration_missing (API key or verified sender email)')
            return False
        label='đặt lại mật khẩu' if purpose=='RESET_PASSWORD' else 'xác thực tài khoản'
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                response=await client.post('https://api.brevo.com/v3/smtp/email',headers={'api-key':settings.BREVO_API_KEY},json={'sender':{'name':settings.BREVO_SENDER_NAME,'email':settings.BREVO_SENDER_EMAIL},'to':[{'email':user.email,'name':user.full_name}],'subject':'Mã '+label+' · Hành trình Lịch sử Việt Nam','htmlContent':'<p>Xin chào '+escape(user.full_name)+'</p><p>Mã '+label+': <strong>'+code+'</strong>. Hiệu lực 15 phút. Không chia sẻ mã.</p>'})
        except httpx.HTTPError as exc:
            log.warning('OTP provider=brevo_email transport_error=%s', type(exc).__name__)
            return False
        if not response.is_success:
            log.warning('OTP provider=brevo_email rejected status=%s', response.status_code)
            return False
        log.info('OTP provider=brevo_email accepted')
        return True
    provider = settings.SMS_PROVIDER.strip().lower()
    if provider == 'auto':
        provider = 'gateway' if os.getenv('SMS_GATEWAY_URL', '').strip() else 'brevo'
    if provider == 'brevo':
        return await _brevo_sms(user.phone_number, code, purpose)
    if provider != 'gateway':
        log.warning('OTP SMS provider disabled_or_unknown')
        return False
    # Existing deployment-owned HTTPS adapter remains available explicitly.
    url=os.getenv('SMS_GATEWAY_URL','');token=os.getenv('SMS_GATEWAY_TOKEN','')
    if not url.startswith('https://') or not token:return False
    async with httpx.AsyncClient(timeout=15) as client:
        response=await client.post(url,headers={'Authorization':'Bearer '+token},json={'to':user.phone_number,'message':'Ma '+purpose+': '+code+'. Hieu luc 15 phut. Khong chia se ma.','purpose':purpose})
    return response.is_success
