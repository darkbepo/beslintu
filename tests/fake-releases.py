#!/usr/bin/env python3
"""A fake GitHub releases site for the container test (no real downloads).

  fake-releases.py ROOT PORT

ROOT/<owner>/<repo>/latest holds the newest tag; ROOT/<owner>/<repo>/<tag>/
holds that release's files. Serves what vendor-apps reads from GitHub:
  /<owner>/<repo>/releases/latest               -> 302 to .../releases/tag/<tag>
  /<owner>/<repo>/releases/tag/<tag>            -> 200 (a page)
  /<owner>/<repo>/releases/expanded_assets/<tag> -> links to the files, each with its SHA-256
      (a wrong one when the release has a file called .bad)
  /<owner>/<repo>/releases/download/<tag>/<f>    -> the file
"""
import hashlib
import html
import http.server
import os
import re
import sys

ROOT, PORT = sys.argv[1], int(sys.argv[2])



def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body=b"", headers=()):
        self.send_response(code)
        for k, v in headers:
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        m = re.match(r"^/([^/]+)/([^/]+)/releases/(latest|tag/[^/]+|expanded_assets/[^/]+|download/[^/]+/[^/]+)$", self.path)
        if not m:
            return self.send(404)
        repo = os.path.join(ROOT, m.group(1), m.group(2))
        what = m.group(3)
        if what == "latest":
            try:
                tag = open(os.path.join(repo, "latest")).read().strip()
            except OSError:
                return self.send(404)
            return self.send(302, headers=[("Location", f"/{m.group(1)}/{m.group(2)}/releases/tag/{tag}")])
        kind, _, rest = what.partition("/")
        if kind == "tag":
            return self.send(200 if os.path.isdir(os.path.join(repo, rest)) else 404, b"<html>release</html>")
        if kind == "expanded_assets":
            d = os.path.join(repo, rest)
            if not os.path.isdir(d):
                return self.send(404)
            bad = os.path.exists(os.path.join(d, ".bad"))
            links = "".join(f'<a href="/{m.group(1)}/{m.group(2)}/releases/download/{html.escape(rest)}/{html.escape(f)}">{html.escape(f)}</a>'
                            f'<span>sha256:{"0" * 64 if bad else sha256(os.path.join(d, f))}</span>\n'
                            for f in sorted(os.listdir(d)) if not f.startswith("."))
            return self.send(200, links.encode())
        tag, _, name = rest.partition("/")
        p = os.path.join(repo, tag, name)
        if not os.path.isfile(p):
            return self.send(404)
        return self.send(200, open(p, "rb").read())


http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
