"""
Extract per-hand action frequencies from Monker-style range chart images.

Color legend (user-supplied): yellow=raise, green=call, white=fold (or check
in BB-facing-limp scenarios).

Each chart is a 13x13 hand grid. Cell (i,j) maps to a hand as follows:
  ranks = ['A','K','Q','J','T','9','8','7','6','5','4','3','2']
  i==j  -> pair (ranks[i] + ranks[i])
  j>i   -> suited (ranks[i] + ranks[j] + 's'), top rank from row
  j<i   -> offsuit (ranks[j] + ranks[i] + 'o'), top rank from col

Outputs ranges.json with one entry per scenario.
"""
import json, os, re
from PIL import Image

IMG_DIR = "/Users/bholguin/Downloads/Claude test/Poker flash cards/extracted_imgs"
OUT_JSON = "/Users/bholguin/Downloads/Claude test/.claude/worktrees/compassionate-proskuriakova-f3b151/ranges.json"

RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

def hand_at(i, j):
    if i == j:
        return RANKS[i] * 2
    if j > i:
        return RANKS[i] + RANKS[j] + 's'
    return RANKS[j] + RANKS[i] + 'o'

def classify_pixel(r, g, b):
    """Return 'yellow', 'green', 'white', or None (text/border/other)."""
    # Yellow: high R, high G, low B
    if r > 200 and g > 180 and b < 110:
        return 'yellow'
    # Green: moderate-to-high G, R+B noticeably lower
    if g > 120 and g > r * 1.05 and g > b * 1.05 and not (r > 200 and g > 180):
        return 'green'
    # White: all high, close together
    if r > 225 and g > 225 and b > 225:
        return 'white'
    return None

def analyze_cell(img, i, j, cell_w, cell_h):
    """Sample interior pixels of cell (i,j) and return (raise, call, fold) freqs."""
    x0 = int(j * cell_w)
    y0 = int(i * cell_h)
    x1 = int((j + 1) * cell_w)
    y1 = int((i + 1) * cell_h)
    # Shrink to interior (avoid borders, but keep most of the cell so split-color is visible)
    pad_x = max(2, int(cell_w * 0.08))
    pad_y = max(2, int(cell_h * 0.08))
    x0, x1 = x0 + pad_x, x1 - pad_x
    y0, y1 = y0 + pad_y, y1 - pad_y
    if x1 <= x0 or y1 <= y0:
        return 0.0, 0.0, 1.0
    counts = {'yellow': 0, 'green': 0, 'white': 0}
    total = 0
    px = img.load()
    # Sample on a stride to be quick
    stride_x = max(1, (x1 - x0) // 30)
    stride_y = max(1, (y1 - y0) // 12)
    for y in range(y0, y1, stride_y):
        for x in range(x0, x1, stride_x):
            p = px[x, y]
            if isinstance(p, int):
                r = g = b = p
            else:
                r, g, b = p[0], p[1], p[2]
            c = classify_pixel(r, g, b)
            if c:
                counts[c] += 1
            total += 1
    colored = counts['yellow'] + counts['green'] + counts['white']
    if colored < total * 0.10:
        # cell is mostly black/text — treat as off-range (fold)
        return 0.0, 0.0, 1.0
    # Legend: green = raise, yellow = call, white = fold
    return (
        counts['green']  / colored,  # raise
        counts['yellow'] / colored,  # call
        counts['white']  / colored,  # fold
    )

def extract_chart(image_path):
    img = Image.open(image_path).convert('RGB')
    w, h = img.size
    cell_w = w / 13.0
    cell_h = h / 13.0
    out = {}
    for i in range(13):
        for j in range(13):
            hand = hand_at(i, j)
            raise_f, call_f, passive_f = analyze_cell(img, i, j, cell_w, cell_h)
            out[hand] = {
                'raise': round(raise_f, 3),
                'call':  round(call_f, 3),
                'fold':  round(passive_f, 3),
            }
    return out

def main():
    with open(os.path.join(IMG_DIR, 'manifest.json')) as f:
        manifest = json.load(f)
    scenarios = []
    for entry in manifest:
        path = os.path.join(IMG_DIR, entry['file'])
        ranges = extract_chart(path)
        scenarios.append({
            'sheet':  entry['sheet'],
            'label':  entry['label'],
            'file':   entry['file'],
            'ranges': ranges,
        })
    with open(OUT_JSON, 'w') as f:
        json.dump({'scenarios': scenarios}, f, indent=2)
    print(f"Wrote {len(scenarios)} scenarios to {OUT_JSON}")

if __name__ == '__main__':
    main()
