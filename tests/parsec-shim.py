#!/usr/bin/env python3
"""Spec 025: Parsec's client finds avcodec_close in libavcodec.so.62.

Opens the library by name and looks the functions up on that handle, as
Parsec does (dlopen + dlsym). Run with LD_LIBRARY_PATH=/usr/lib/beslintu/parsec
to test the shim; without it, FFmpeg 8 alone must lack avcodec_close (shows the
check can fail). Prints the missing names; exits 0 when none are missing."""
import ctypes
import sys

NAMES = ("avcodec_close", "avcodec_open2", "avcodec_send_packet",
         "avcodec_find_decoder", "avcodec_free_context")
lib = ctypes.CDLL("libavcodec.so.62")
missing = [n for n in NAMES if not hasattr(lib, n)]
if not missing and lib.avcodec_close(None) != 0:
    missing.append("avcodec_close returns 0")
print(" ".join(missing))
sys.exit(1 if missing else 0)
