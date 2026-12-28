# Reads his mailbox for the OS, and can leave a draft. It never sends, deletes, moves or marks anything. One request in on stdin, one answer out.
import email, email.policy, email.utils, html, imaplib, json, re, socket, ssl, sys, time
from email.message import EmailMessage

def words(m):
    part = m.get_body(preferencelist=('plain', 'html')) if m.is_multipart() or m.get_content_maintype() == 'text' else None
    if part is None: return ''
    try: t = part.get_content()
    except Exception: t = (part.get_payload(decode=True) or b'').decode('utf-8', 'replace')
    if part.get_content_subtype() == 'html':
        t = re.sub(r'(?is)<(script|style|head)[^>]*>.*?</\1>', ' ', t); t = re.sub(r'(?i)<br\s*/?>|</(p|div|tr|li|h\d)>', '\n', t); t = html.unescape(re.sub(r'<[^>]+>', ' ', t))
    return re.sub(r'\n\s*\n\s*\n+', '\n\n', re.sub(r'[ \t\u200b\u034f\u00ad]+', ' ', t)).strip()

def main():
    q = json.load(sys.stdin); host = q.get('host') or 'imap.gmail.com'; port = int(q.get('port') or 993); socket.setdefaulttimeout(25)
    ctx = ssl.create_default_context()
    if q.get('test'): ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
    b = imaplib.IMAP4_SSL(host, port, ssl_context=ctx)
    try: b.login(q['user'], q['pass'].replace(' ', ''))
    except imaplib.IMAP4.error: return {'error': 'signin'}
    gmail = 'X-GM-EXT-1' in b.capabilities or b'X-GM-EXT-1' in b.capabilities or 'gmail' in host
    try:
        do = q['do']
        if do == 'test': b.select('INBOX', readonly=True); return {'ok': True}
        if do == 'draft':
            m = EmailMessage(); m['From'] = q['user']; m['To'] = re.sub(r'[\r\n]', ' ', q.get('to', '')); m['Subject'] = re.sub(r'[\r\n]', ' ', q.get('subject', '')); m['Date'] = email.utils.formatdate(localtime=True); m['Message-ID'] = email.utils.make_msgid()
            if q.get('reply'): m['In-Reply-To'] = q['reply']; m['References'] = q['reply']
            m.set_content(q.get('text', '')); box = 'Drafts'
            for l in b.list()[1] or []:
                s = l.decode('utf-8', 'replace') if isinstance(l, bytes) else ''
                if '\\Drafts' in s: box = s.split(' "/" ')[-1].strip().strip('"')
            ok, d = b.append('"%s"' % box, '\\Draft', imaplib.Time2Internaldate(time.time()), m.as_bytes()); return {'ok': ok == 'OK'}
        every = gmail and (q.get('all') if do == 'search' else str(q.get('id', '')).startswith('a')); b.select('"[Gmail]/All Mail"' if every else 'INBOX', readonly=True)
        if do == 'search':
            t = (q.get('query') or '').replace('\\', ' ').replace('"', '\\"').replace('\r', ' ').replace('\n', ' ')
            if gmail: b.literal = (t or 'newer_than:2d').replace('\\"', '"').encode('utf-8'); ok, d = b.uid('SEARCH', 'CHARSET', 'UTF-8', 'X-GM-RAW')
            elif t: ok, d = b.uid('SEARCH', None, 'TEXT', '"%s"' % t)
            else: ok, d = b.uid('SEARCH', None, 'ALL')
            ids = (d[0] or b'').split()[-int(q.get('count') or 15):][::-1]; out = []
        else: ids = [re.sub(r'\D', '', str(q['id'])).encode()]; out = []
        for i in ids:
            ok, d = b.uid('FETCH', i, '(FLAGS BODY.PEEK[]<0.%d>)' % (60000 if do == 'search' else 900000)); raw = next((x[1] for x in d or [] if isinstance(x, tuple)), None)
            if raw is None: continue
            head = b' '.join(x if isinstance(x, bytes) else x[0] for x in d if x); m = email.message_from_bytes(raw, policy=email.policy.default)
            try: when = int(email.utils.parsedate_to_datetime(str(m['date'])).timestamp() * 1000)
            except Exception: when = 0
            body = words(m); o = {'id': ('a' if every else '') + i.decode(), 'from': str(m['from'] or '')[:200], 'to': str(m['to'] or '')[:300], 'subject': str(m['subject'] or '')[:300], 'when': when, 'unread': b'\\Seen' not in head}
            if do == 'search': o['snip'] = re.sub(r'\s+', ' ', body)[:260]
            else: o.update(text=body[:20000], reply=str(m['message-id'] or ''), files=[p.get_filename() for p in m.iter_attachments() if p.get_filename()][:20] if m.is_multipart() else [])
            out.append(o)
        return {'items': out}
    finally:
        try: b.logout()
        except Exception: pass

try: print(json.dumps(main()))
except (socket.timeout, OSError) as e: print(json.dumps({'error': 'reach', 'why': type(e).__name__}))
except Exception as e: print(json.dumps({'error': 'other', 'why': type(e).__name__}))
