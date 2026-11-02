"""Explicit delivery adapters. No success fallback when a channel is unavailable."""
import asyncio,os,logging
import httpx
from html import escape
from src.core.config import settings
from src.services.email_service import send_registration_otp
log=logging.getLogger(__name__)
def normalize_phone(value):
    value=value.strip().replace(' ','').replace('-','')
    if value.startswith('+84'):value='0'+value[3:]
    if len(value)!=10 or not value.isdecimal() or not value.startswith('0'):raise ValueError('Số điện thoại Việt Nam phải có 10 chữ số')
    return value
async def deliver(user,code,purpose):
    if settings.ENVIRONMENT=='development' and settings.DEV_ALLOW_DEFAULT_OTP:
        log.warning('Development %s OTP for %s: %s',purpose,user.username,code);return True
    if user.email:
        if not settings.BREVO_API_KEY:return False
        label='đặt lại mật khẩu' if purpose=='RESET_PASSWORD' else 'xác thực tài khoản'
        async with httpx.AsyncClient(timeout=15) as client:
            response=await client.post('https://api.brevo.com/v3/smtp/email',headers={'api-key':settings.BREVO_API_KEY},json={'sender':{'name':settings.BREVO_SENDER_NAME,'email':settings.BREVO_SENDER_EMAIL},'to':[{'email':user.email,'name':user.full_name}],'subject':'Mã '+label+' · Hành trình Lịch sử Việt Nam','htmlContent':'<p>Xin chào '+escape(user.full_name)+'</p><p>Mã '+label+': <strong>'+code+'</strong>. Hiệu lực 15 phút. Không chia sẻ mã.</p>'})
        return response.is_success
    # Deployment-owned HTTPS adapter maps this contract to the chosen SMS provider.
    url=os.getenv('SMS_GATEWAY_URL','');token=os.getenv('SMS_GATEWAY_TOKEN','')
    if not url.startswith('https://') or not token:return False
    async with httpx.AsyncClient(timeout=15) as client:
        response=await client.post(url,headers={'Authorization':'Bearer '+token},json={'to':user.phone_number,'message':'Ma '+purpose+': '+code+'. Hieu luc 15 phut. Khong chia se ma.','purpose':purpose})
    return response.is_success
