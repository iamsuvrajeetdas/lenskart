#!/bin/zsh
set -eu
cd "${0:A:h}"
ip=$(ipconfig getifaddr en0) || { echo 'Connect your Mac to Wi-Fi first.'; exit 1; }
python3 -u - "$ip" <<'PY'
import http.server,ipaddress,sys,secrets,time,pathlib
host=sys.argv[1]
if not ipaddress.ip_address(host).is_private: raise SystemExit("Please use a private network.")
path="/"+secrets.token_urlsafe(12)
page=pathlib.Path("Buddy-Pay.html").read_bytes()
class Demo(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path!=path: return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type","text/html; charset=utf-8")
        self.send_header("Content-Length",str(len(page)))
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("Cache-Control","private, max-age=1800")
        self.end_headers()
        self.wfile.write(page)
with http.server.ThreadingHTTPServer((host,8765),Demo) as server:
    print("On the same trusted Wi-Fi, open this address on your phone:")
    print("http://"+host+":8765"+path)
    print("Serves only the wallet page for 45 minutes. Ctrl+C stops it sooner.")
    end=time.monotonic()+2700
    server.timeout=2
    try:
        while time.monotonic()<end: server.handle_request()
    except KeyboardInterrupt: pass
PY
