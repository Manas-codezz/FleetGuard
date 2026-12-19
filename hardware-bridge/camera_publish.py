"""Relay ESP32-CAM snapshots or a local sample to Fleet Guard over HTTP."""

import argparse
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

MAX_JPEG_BYTES = 512 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def jpeg_frames(args, http):
    if args.snapshot_url:
        while True:
            try:
                with http.open(args.snapshot_url, timeout=4) as response:
                    if response.headers.get_content_type() != "image/jpeg":
                        raise ValueError("Camera snapshot endpoint did not return a JPEG")
                    yield response.read(MAX_JPEG_BYTES + 1)
            except (OSError, ValueError) as error:
                print(f"Camera unavailable: {error}. Retrying.", file=sys.stderr)
                sleep(args.interval)
    elif args.jpeg:
        with args.jpeg.open("rb") as source:
            jpeg = source.read(MAX_JPEG_BYTES + 1)
        while True:
            yield jpeg
    else:
        import cv2

        clip = cv2.VideoCapture(str(args.video))
        try:
            if not clip.isOpened():
                raise ValueError("Could not open the sample video")
            stride = max(1, round((clip.get(cv2.CAP_PROP_FPS) or 1) * args.interval))
            while True:
                ok, frame = clip.read()
                if not ok:
                    clip.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    ok, frame = clip.read()
                if not ok:
                    raise ValueError("Could not read a frame from the sample video")
                height, width = frame.shape[:2]
                if max(width, height) > 1280:
                    scale = 1280 / max(width, height)
                    frame = cv2.resize(frame, (max(1, round(width * scale)), max(1, round(height * scale))))
                ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
                if not ok:
                    raise ValueError("Could not encode a sample frame")
                yield encoded.tobytes()
                for _ in range(stride - 1):
                    if not clip.grab():
                        break
        finally:
            clip.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default="http://127.0.0.1:8000", help="Fleet Guard API base URL")
    parser.add_argument("--mac", required=True, help="Enrolled six-byte camera address")
    parser.add_argument("--interval", type=float, default=1.0, help="Seconds between uploads, at least 1")
    parser.add_argument("--count", type=int, help="Exit after this many accepted uploads")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--snapshot-url", help="ESP32-CAM JPEG endpoint on a private camera network")
    source.add_argument("--video", type=Path, help="Loop a local video with OpenCV")
    source.add_argument("--jpeg", type=Path, help="Repeat a local JPEG")
    args = parser.parse_args()
    token = os.environ.get("FLEETGUARD_CAMERA_TOKEN")
    mac = re.sub("[:-]", "", args.mac).lower()
    api = urlsplit(args.api)
    if not token or not re.fullmatch(r"[0-9a-f]{12}", mac):
        parser.error("Set FLEETGUARD_CAMERA_TOKEN and supply the enrolled camera MAC")
    if args.interval < 1 or (args.count is not None and args.count < 1):
        parser.error("Use --interval >= 1 and a positive --count")
    if api.scheme != "https" and (api.scheme != "http" or api.hostname not in {"localhost", "127.0.0.1", "::1"}):
        parser.error("Use HTTPS for a remote Fleet Guard API")

    http = build_opener(NoRedirect())
    accepted = 0
    try:
        for jpeg in jpeg_frames(args, http):
            if not jpeg or len(jpeg) > MAX_JPEG_BYTES:
                raise ValueError("Camera JPEG must be no larger than 512 KiB. Lower the camera resolution or quality.")
            capture_id = uuid4()
            query = urlencode({
                "mac": mac, "capture_id": capture_id, "captured_at": datetime.now(timezone.utc).isoformat(),
            })
            request = Request(f"{args.api.rstrip('/')}/api/v1/gateway/camera/frames?{query}", data=jpeg, headers={
                "Authorization": f"Bearer {token}", "Content-Type": "image/jpeg",
            })
            try:
                with http.open(request, timeout=30) as response:
                    response.read()
                print(f"Accepted camera frame {capture_id}", flush=True)
                accepted += 1
                if accepted == args.count:
                    break
            except HTTPError as error:
                if error.code not in {429, 500, 502, 503, 504}:
                    raise ValueError(f"Fleet Guard rejected the frame (HTTP {error.code}): {error.read(512).decode(errors='replace')}") from error
                print(f"Fleet Guard unavailable (HTTP {error.code}). Retrying with a fresh frame.", file=sys.stderr)
            except (URLError, TimeoutError, ConnectionError) as error:
                print(f"Fleet Guard unavailable: {error}. Retrying with a fresh frame.", file=sys.stderr)
            sleep(args.interval)
    except KeyboardInterrupt:
        return
    except (ImportError, OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
