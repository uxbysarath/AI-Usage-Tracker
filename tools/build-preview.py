"""Bundle the offline comparison, including the legacy iframe, for file sharing."""
import base64
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parents[1]
docs = root / "docs"


def inline(page):
    def script(match):
        source = (docs / match[1]).read_text()
        return f"<script>\n{source}\n</script>"
    return re.sub(r'<script src="([^"]+)"></script>', script, (docs / page).read_text())


fixture = inline("preview-case.html").replace("URLSearchParams(location.search)",
                                             "URLSearchParams('__STUDY_SETTINGS__')")
encoded = json.dumps(fixture).replace("<", r"\u003c")
html = inline("preview.html").replace(
    "frame.src='preview-case.html?'+new URLSearchParams(params);",
    f"frame.srcdoc={encoded}.replace('__STUDY_SETTINGS__',new URLSearchParams(params).toString());"
).replace("frame.removeAttribute('src')", "frame.removeAttribute('srcdoc')")
logo = base64.b64encode((root / "icons/48.png").read_bytes()).decode()
html = html.replace('../icons/48.png', 'data:image/png;base64,' + logo)
html = html.replace('<link rel="stylesheet" href="compare.css">',
                    '<style>\n' + (docs / 'compare.css').read_text() + '</style>')
(root / "review/quota-studies.html").write_text(html)
