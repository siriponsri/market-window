from pathlib import Path

from PIL import Image

icons = Path(__file__).resolve().parent / "tauri" / "src-tauri" / "icons"
icons.mkdir(exist_ok=True)
Image.new("RGBA", (64, 64), "#168b65").save(icons / "icon.ico")
