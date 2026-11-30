#!/usr/bin/env python3
"""Capture static builds in the isolated CI container, not in the repository."""
import argparse
import io
import json
import re
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
from PIL import Image
from playwright.sync_api import sync_playwright

RUN = re.compile(r"^[a-z0-9][a-z0-9.-]{0,99}__[a-z0-9][a-z0-9.-]{0,99}__\d{4}-\d{2}-\d{2}(?:__r[1-9]\d*)?$")
PID = re.compile(r"^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$")


class ProjectHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def list_directory(self, _):
        self.send_error(403)
        return None

    def send_head(self):
        candidate = Path(self.translate_path(self.path)).resolve()
        if not candidate.is_relative_to(Path(self.directory).resolve()):
            self.send_error(403)
            return None
        return super().send_head()


def complete(dest):
    try:
        for name, size in (("desktop.webp", (1280, 720)), ("thumb.webp", (480, 270))):
            with Image.open(dest / name) as image:
                if image.size != size or image.format != "WEBP":
                    return False
                image.verify()
        return True
    except (OSError, ValueError):
        return False


def capture(browser, project, dest):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(ProjectHandler, directory=str(project)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    ctx = None
    try:
        ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1,
                                  service_workers="block", accept_downloads=False,
                                  reduced_motion="reduce", locale="en-US")
        def guard(route):
            u = urlsplit(route.request.url)
            if (u.scheme == "http" and u.netloc == urlsplit(origin).netloc
                and route.request.method in ("GET", "HEAD")
                and (not route.request.is_navigation_request() or unquote(u.path) == "/index.html")):
                route.continue_()
            else:
                route.abort()
        ctx.route("**/*", guard)
        ctx.route_web_socket("**/*", lambda ws: ws.close())
        page = ctx.new_page()
        ctx.on("page", lambda popup: popup.close() if popup != page else None)
        page.on("dialog", lambda dialog: dialog.dismiss())
        response = page.goto(origin + "/index.html", wait_until="domcontentloaded", timeout=12000)
        if response is None or not response.ok:
            raise RuntimeError("entry page did not load")
        try:
            page.wait_for_load_state("load", timeout=2500)
        except Exception:
            pass
        page.wait_for_timeout(1100)
        png = page.screenshot(type="png", full_page=False, animations="disabled", timeout=10000)
        with Image.open(io.BytesIO(png)) as raw:
            image = raw.convert("RGB")
            if image.size != (1280, 720):
                raise RuntimeError("unexpected screenshot dimensions")
            dest.mkdir(parents=True, exist_ok=True)
            for name, variant in (("desktop.webp", image), ("thumb.webp", image.resize((480, 270), Image.Resampling.LANCZOS))):
                temporary = dest / (name + ".tmp")
                variant.save(temporary, format="WEBP", quality=85, method=4)
                temporary.replace(dest / name)
        if not complete(dest):
            raise RuntimeError("screenshot validation failed")
    finally:
        try:
            if ctx is not None:
                ctx.close()
        finally:
            server.shutdown()
            server.server_close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", type=Path, required=True)
    ap.add_argument("--previews", type=Path, required=True)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    args.previews.mkdir(parents=True, exist_ok=True)
    index = json.loads((args.runs / "index.json").read_text(encoding="utf-8"))
    saved = skipped = failed = 0
    with sync_playwright() as pw:
        # Network-disabled, unprivileged, read-only CI container; no Git credentials.
        browser = pw.chromium.launch(headless=True, args=["--disable-background-networking"])
        for run in index["runs"]:
            name = run["run"]
            if not RUN.fullmatch(name):
                raise ValueError("invalid run identity in index")
            for pid, relative in run["outputs"].items():
                if not PID.fullmatch(pid) or relative != pid + "/index.html":
                    raise ValueError("invalid output identity in index")
                project = args.runs / name / pid
                dest = args.previews / name / pid
                if not args.force and complete(dest):
                    skipped += 1
                    continue
                try:
                    capture(browser, project, dest)
                    saved += 1
                    print(f"Captured {name}/{pid}", flush=True)
                except Exception as error:
                    failed += 1
                    print(f"::warning::Preview unavailable for {name}/{pid}: {type(error).__name__}", flush=True)
                    if not complete(dest):
                        for image in ("desktop.webp", "thumb.webp", "desktop.webp.tmp", "thumb.webp.tmp"):
                            (dest / image).unlink(missing_ok=True)
        browser.close()
    print(f"Preview capture: {saved} captured, {skipped} existing, {failed} unavailable.", flush=True)


if __name__ == "__main__":
    main()
