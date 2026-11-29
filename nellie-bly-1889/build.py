#!/usr/bin/env python3
"""Concatenate src/*.js into template.html -> dist/seventy-two-days.html"""
import pathlib
root = pathlib.Path(__file__).parent
code = "\n".join(p.read_text() for p in sorted((root / "src").glob("*.js")))
out = (root / "template.html").read_text().replace("/*__GAME__*/", "{\n" + code + "\n}")
(root / "dist").mkdir(exist_ok=True)
(root / "dist" / "seventy-two-days.html").write_text(out)
print("built", len(out), "bytes")
