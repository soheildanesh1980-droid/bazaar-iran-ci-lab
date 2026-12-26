#!/usr/bin/env python3
"""Dependency-free syntax and structure checks for public lab source files."""
from __future__ import annotations
import subprocess
from html.parser import HTMLParser
from pathlib import Path
ROOT = Path(__file__).resolve().parent
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
class StrictHTMLParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.stack: list[str] = []
    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag not in VOID: self.stack.append(tag)
    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        return
    def handle_endtag(self, tag: str) -> None:
        if tag in VOID: raise ValueError(f"void element has closing tag: {tag}")
        if not self.stack or self.stack[-1] != tag:
            expected = self.stack[-1] if self.stack else "(none)"
            raise ValueError(f"unexpected </{tag}>; expected {expected}")
        self.stack.pop()
def validate_css(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    stack: list[str] = []
    quote = None
    escaped = False
    comment = False
    pairs = {"}": "{", ")": "(", "]": "["}
    index = 0
    while index < len(text):
        char = text[index]
        nxt = text[index + 1] if index + 1 < len(text) else ""
        if comment:
            if char == "*" and nxt == "/": comment = False; index += 2; continue
            index += 1; continue
        if quote:
            if escaped: escaped = False
            elif char == "\\": escaped = True
            elif char == quote: quote = None
            index += 1; continue
        if char == "/" and nxt == "*": comment = True; index += 2; continue
        if char in {"'", '"'}: quote = char
        elif char in "{([": stack.append(char)
        elif char in "})]":
            if not stack or stack[-1] != pairs[char]: raise ValueError(f"{path}: unbalanced {char}")
            stack.pop()
        index += 1
    if comment or quote or stack: raise ValueError(f"{path}: unclosed CSS comment, string or delimiter")
def main() -> int:
    py = sorted(ROOT.rglob("*.py"))
    js = sorted([*ROOT.rglob("*.js"), *ROOT.rglob("*.cjs")])
    html = sorted(ROOT.rglob("*.html"))
    css = sorted(ROOT.rglob("*.css"))
    shell = sorted(ROOT.rglob("*.sh"))
    for path in py: compile(path.read_text(encoding="utf-8"), str(path), "exec")
    for path in js: subprocess.run(["node", "--check", str(path)], check=True)
    for path in html:
        parser = StrictHTMLParser()
        parser.feed(path.read_text(encoding="utf-8")); parser.close()
        if parser.stack: raise ValueError(f"{path}: unclosed tags: {parser.stack}")
    for path in css: validate_css(path)
    for path in shell: subprocess.run(["bash", "-n", str(path)], check=True)
    print(f"Static validation passed: {len(py)} Python, {len(js)} JavaScript, {len(html)} HTML, {len(css)} CSS, {len(shell)} Shell files.")
    return 0
if __name__ == "__main__": raise SystemExit(main())
