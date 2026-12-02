"""把 web/ 裡的 index.html、app.css、logic.js、app.js 合併成一個檔案，
輸出到 app/src/main/assets/index.html（App 用 loadDataWithBaseURL 載入，所以必須是單一檔案）。

用法：python web/build.py [版本號]
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "app", "src", "main", "assets", "index.html")


def read(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return f.read()


def build(version="dev", out=OUT):
    html = read("index.html")
    js = read("logic.js") + "\n" + read("app.js").replace("__VERSION__", version)
    html = html.replace("/*__CSS__*/", read("app.css")).replace("/*__JS__*/", js)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    return out


if __name__ == "__main__":
    path = build(sys.argv[1] if len(sys.argv) > 1 else "dev")
    print("built", os.path.relpath(path), os.path.getsize(path), "bytes")
