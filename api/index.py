"""Entry point of the serverless function (Vercel looks for `app` in this file)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from phosphofit_api.main import app  # noqa: E402,F401
