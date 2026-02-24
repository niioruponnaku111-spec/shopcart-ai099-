from flask import Flask, request, jsonify, send_from_directory
import os
import smtplib
import ssl
from email.message import EmailMessage
import uuid
import json
from datetime import datetime, timedelta
import requests

app = Flask(__name__, static_folder='.')

# Simple CORS handling for development
from flask_cors import CORS
CORS(app)

SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
SMTP_USER = os.environ.get('SMTP_USER')
SMTP_PASS = os.environ.get('SMTP_PASS')
FROM_EMAIL = os.environ.get('FROM_EMAIL', SMTP_USER)

# Twilio config (optional)
TWILIO_SID = os.environ.get('TWILIO_SID')
TWILIO_TOKEN = os.environ.get('TWILIO_TOKEN')
TWILIO_FROM = os.environ.get('TWILIO_FROM')

# Dev mode: when set to '1' the server will return the generated code in responses for testing
DEV_MODE = os.environ.get('DEV_MODE') == '1'

# Files to persist verification data
VERIFIED_FILE = 'verified_emails.json'
PENDING_TOKENS_FILE = 'pending_tokens.json'
MENU_FILE = 'menu.json'
PAYMENTS_FILE = 'payment_history.json'
ORDERS_FILE = 'order_history.json'
UPLOAD_DIR = 'uploads'

def read_json(path):
    if not os.path.exists(path):
        return {}
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}

def write_json(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)


def ensure_upload_dir():
    if not os.path.exists(UPLOAD_DIR):
        os.makedirs(UPLOAD_DIR, exist_ok=True)

def add_verified_email(email):
    data = read_json(VERIFIED_FILE) or {"verified": []}
    if 'verified' not in data:
        data['verified'] = []
    if email.lower() not in data['verified']:
        data['verified'].append(email.lower())
        write_json(VERIFIED_FILE, data)

def is_email_verified(email):
    data = read_json(VERIFIED_FILE) or {"verified": []}
    return email.lower() in data.get('verified', [])


def add_verified_phone(phone):
    data = read_json(VERIFIED_FILE) or {"verified": []}
    if 'verified' not in data:
        data['verified'] = []
    if phone not in data['verified']:
        data['verified'].append(phone)
        write_json(VERIFIED_FILE, data)


def is_phone_verified(phone):
    data = read_json(VERIFIED_FILE) or {"verified": []}
    return phone in data.get('verified', [])


def send_sms_via_twilio(to_number, body):
    if not (TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM):
        raise RuntimeError('Twilio credentials not configured')
    url = f'https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json'
    data = {
        'From': TWILIO_FROM,
        'To': to_number,
        'Body': body
    }
    resp = requests.post(url, data=data, auth=(TWILIO_SID, TWILIO_TOKEN), timeout=10)
    resp.raise_for_status()
    return resp.json()


def _ensure_whatsapp_prefix(number_or_value):
    if not number_or_value:
        return number_or_value
    return number_or_value if str(number_or_value).startswith('whatsapp:') else f'whatsapp:{number_or_value}'


def send_whatsapp_via_twilio(to_number, body):
    if not (TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM):
        raise RuntimeError('Twilio credentials not configured')
    url = f'https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json'
    data = {
        'From': _ensure_whatsapp_prefix(TWILIO_FROM),
        'To': _ensure_whatsapp_prefix(to_number),
        'Body': body
    }
    resp = requests.post(url, data=data, auth=(TWILIO_SID, TWILIO_TOKEN), timeout=10)
    resp.raise_for_status()
    return resp.json()



@app.route('/')
def index():
    return send_from_directory('.', 'login.html')


@app.route('/<path:path>')
def static_proxy(path):
    # serve static files (css, js, images, etc.)
    return send_from_directory('.', path)


# Admin API: read/write menu (categories/products)
@app.route('/admin/menu', methods=['GET', 'POST'])
def admin_menu():
    if request.method == 'GET':
        return send_from_directory('.', MENU_FILE)
    try:
        data = request.get_json()
        if data is None:
            return jsonify({'success': False, 'error': 'No JSON body'}), 400
        write_json(MENU_FILE, data)
        return jsonify({'success': True})
    except Exception as e:
        app.logger.exception('Failed to save menu')
        return jsonify({'success': False, 'error': str(e)}), 500


# Admin API: payments
@app.route('/admin/payments', methods=['GET', 'POST'])
def admin_payments():
    if request.method == 'GET':
        return send_from_directory('.', PAYMENTS_FILE)
    try:
        data = request.get_json()
        write_json(PAYMENTS_FILE, data or [])
        return jsonify({'success': True})
    except Exception as e:
        app.logger.exception('Failed to save payments')
        return jsonify({'success': False, 'error': str(e)}), 500


# Admin API: orders
@app.route('/admin/orders', methods=['GET', 'POST'])
def admin_orders():
    if request.method == 'GET':
        return send_from_directory('.', ORDERS_FILE)
    try:
        data = request.get_json()
        write_json(ORDERS_FILE, data or [])
        return jsonify({'success': True})
    except Exception as e:
        app.logger.exception('Failed to save orders')
        return jsonify({'success': False, 'error': str(e)}), 500


# Upload images for categories/products
@app.route('/admin/upload_image', methods=['POST'])
def upload_image():
    ensure_upload_dir()
    if 'file' not in request.files:
        return jsonify({'success': False, 'error': 'No file uploaded'}), 400
    f = request.files['file']
    filename = f.filename
    # Basic sanitization
    filename = filename.replace('..', '')
    target = os.path.join(UPLOAD_DIR, filename)
    try:
        f.save(target)
        return jsonify({'success': True, 'path': f'/{UPLOAD_DIR}/{filename}'})
    except Exception as e:
        app.logger.exception('Failed to save upload')
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/send_otp', methods=['POST'])
def send_otp():
    data = request.get_json() or {}
    to_email = data.get('email')
    otp = data.get('otp')

    if not to_email or not otp:
        return jsonify({'success': False, 'error': 'Missing email or otp'}), 400

    if not SMTP_USER or not SMTP_PASS:
        return jsonify({'success': False, 'error': 'SMTP credentials not configured on server'}), 500

    try:
        msg = EmailMessage()
        msg['Subject'] = f'ShopHub — Your verification code'
        msg['From'] = FROM_EMAIL
        msg['To'] = to_email
        msg.set_content(f'Your ShopHub verification code is: {otp}\nIt will expire in 10 minutes.')

        context = ssl.create_default_context()
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls(context=context)
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)

        return jsonify({'success': True})
    except Exception as e:
        app.logger.exception('Failed to send email')
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/request_sms', methods=['POST'])
def request_sms():
    data = request.get_json() or {}
    phone = data.get('phone')
    if not phone:
        return jsonify({'success': False, 'error': 'Missing phone'}), 400

    # Normalize phone (basic) — in production use proper validation
    phone = phone.strip()

    # Generate 6-digit code
    code = str(100000 + (uuid.uuid4().int % 900000))
    expiry = (datetime.utcnow() + timedelta(minutes=10)).isoformat()

    pending = read_json(PENDING_TOKENS_FILE) or {}
    pending_key = f'sms:{phone}'
    pending[pending_key] = {'phone': phone, 'code': code, 'expiry': expiry}
    write_json(PENDING_TOKENS_FILE, pending)

    body = f'Your ShopHub verification code is: {code}. It expires in 10 minutes.'

    # Try Twilio first
    last_exc = None
    try:
        via = data.get('via', 'sms') if isinstance(data, dict) else 'sms'
        if TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM:
            if via == 'whatsapp':
                send_whatsapp_via_twilio(phone, body)
            else:
                send_sms_via_twilio(phone, body)
            return jsonify({'success': True})
    except Exception as e:
        last_exc = str(e)
        app.logger.exception('Twilio send failed')

    # If Twilio not configured, but in DEV_MODE, return code in response for testing
    if DEV_MODE:
        return jsonify({'success': True, 'dev_code': code})

    # Return useful error for debugging
    return jsonify({'success': False, 'error': 'SMS/WhatsApp provider error', 'details': last_exc}), 500


@app.route('/verify_sms', methods=['POST'])
def verify_sms():
    data = request.get_json() or {}
    phone = data.get('phone')
    code = data.get('code')
    if not phone or not code:
        return jsonify({'success': False, 'error': 'Missing phone or code'}), 400

    pending = read_json(PENDING_TOKENS_FILE) or {}
    pending_key = f'sms:{phone}'
    info = pending.get(pending_key)
    if not info:
        return jsonify({'success': False, 'error': 'No pending code for this phone'}), 400

    try:
        expiry = datetime.fromisoformat(info.get('expiry'))
    except Exception:
        expiry = datetime.utcnow() - timedelta(seconds=1)

    if datetime.utcnow() > expiry:
        pending.pop(pending_key, None)
        write_json(PENDING_TOKENS_FILE, pending)
        return jsonify({'success': False, 'error': 'Code expired'}), 400

    if str(info.get('code')) != str(code):
        return jsonify({'success': False, 'error': 'Invalid code'}), 400

    # Verified
    add_verified_phone(phone)
    pending.pop(pending_key, None)
    write_json(PENDING_TOKENS_FILE, pending)
    return jsonify({'success': True})


@app.route('/request_verify', methods=['POST'])
def request_verify():
    # Create a verification token and send a verification link to the email
    data = request.get_json() or {}
    to_email = data.get('email')
    if not to_email:
        return jsonify({'success': False, 'error': 'Missing email'}), 400

    if not SMTP_USER or not SMTP_PASS:
        return jsonify({'success': False, 'error': 'SMTP credentials not configured on server'}), 500

    token = str(uuid.uuid4())
    expiry = (datetime.utcnow() + timedelta(hours=24)).isoformat()

    pending = read_json(PENDING_TOKENS_FILE) or {}
    pending[token] = {'email': to_email.lower(), 'expiry': expiry}
    write_json(PENDING_TOKENS_FILE, pending)

    # Build verification link
    host = request.host_url.rstrip('/')
    verify_link = f"{host}/verify?token={token}"

    # Send verification email
    try:
        msg = EmailMessage()
        msg['Subject'] = 'ShopHub — Verify your email'
        msg['From'] = FROM_EMAIL
        msg['To'] = to_email
        msg.set_content(f"Click the link to verify your email for ShopHub:\n\n{verify_link}\n\nThis link expires in 24 hours.")

        if SMTP_USER and SMTP_PASS:
            context = ssl.create_default_context()
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
                server.starttls(context=context)
                server.login(SMTP_USER, SMTP_PASS)
                server.send_message(msg)
            return jsonify({'success': True})

        # If SMTP not configured but in DEV_MODE, return the link in response for testing
        if DEV_MODE:
            return jsonify({'success': True, 'dev_link': verify_link, 'token': token})

        return jsonify({'success': False, 'error': 'SMTP not configured on server'}), 500
    except Exception as e:
        app.logger.exception('Failed to send verification email')
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/test_whatsapp', methods=['POST'])
def test_whatsapp():
    # Debug helper to attempt a WhatsApp send and return Twilio response or error
    data = request.get_json() or {}
    phone = data.get('phone')
    body = data.get('body', 'ShopHub test WhatsApp message')
    if not phone:
        return jsonify({'success': False, 'error': 'Missing phone'}), 400
    if not (TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM):
        return jsonify({'success': False, 'error': 'Twilio credentials not configured on server'}), 500
    try:
        resp = send_whatsapp_via_twilio(phone, body)
        return jsonify({'success': True, 'twilio': resp})
    except Exception as e:
        app.logger.exception('Test WhatsApp send failed')
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/verify')
def verify():
    token = request.args.get('token')
    if not token:
        return 'Invalid verification link', 400

    pending = read_json(PENDING_TOKENS_FILE) or {}
    info = pending.get(token)
    if not info:
        return '<h3>Invalid or expired verification link.</h3>', 400

    # Check expiry
    try:
        expiry = datetime.fromisoformat(info.get('expiry'))
    except Exception:
        expiry = datetime.utcnow() - timedelta(seconds=1)

    if datetime.utcnow() > expiry:
        # remove token
        pending.pop(token, None)
        write_json(PENDING_TOKENS_FILE, pending)
        return '<h3>Verification link expired.</h3>', 400

    email = info.get('email')
    add_verified_email(email)
    # remove token
    pending.pop(token, None)
    write_json(PENDING_TOKENS_FILE, pending)

    return f"<h3>Email {email} verified successfully.</h3><p><a href=\"/login.html\">Return to login</a></p>"


@app.route('/is_verified')
def is_verified():
    # Support both email and phone queries
    email = request.args.get('email')
    phone = request.args.get('phone')
    if phone:
        return jsonify({'verified': is_phone_verified(phone)})
    if email:
        return jsonify({'verified': is_email_verified(email)})
    return jsonify({'verified': False})


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
