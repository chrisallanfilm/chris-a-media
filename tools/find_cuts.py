#!/usr/bin/env python3
"""Finds the cuts (shot changes) in the Vimeo videos that have clips set in the work list, and how
much the picture moves (so clips can skip frozen moments and ease-outs at their ends), and saves
them to cuts.json, so the clips behind Chris's name start and stop cleanly.

Run by .github/workflows/cuts.yml on GitHub. Needs ffmpeg, and a Vimeo key from Chris's own
Vimeo account saved on GitHub as the secret VIMEO_TOKEN (scopes: public, private, video_files).
Only videos not yet in cuts.json are looked at. Set REDO to a Vimeo number (or "all") to look again.
"""
import csv, io, json, math, os, re, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'cuts.json')
TOKEN = (os.environ.get('VIMEO_TOKEN') or '').strip()
THRESHOLD = float(os.environ.get('THRESHOLD') or 0.3)  # how big a change in picture counts as a cut
FINE = float(os.environ.get('FINE') or 0.1)            # the most sensitive it goes when a video seems to have too few cuts


def work_rows():
    cfg = open(os.path.join(ROOT, 'config.js'), encoding='utf-8').read()
    m = re.search(r"\bsheet:\s*'([^']*)'", cfg)
    text = ''
    if m and m.group(1):
        try:
            with urllib.request.urlopen(m.group(1), timeout=30) as r:
                text = r.read().decode('utf-8')
            if text.lstrip().startswith('<'):
                text = ''
        except Exception as e:
            print('Sheet not reachable, using work.csv:', e)
    if not text:
        text = open(os.path.join(ROOT, 'work.csv'), encoding='utf-8').read()
    rows = list(csv.reader(io.StringIO(text)))
    head = [h.strip().lower() for h in rows[0]]
    return [dict(zip(head, r)) for r in rows[1:]]


def videos():
    seen = {}
    for r in work_rows():
        link, clips = (r.get('link') or '').strip(), (r.get('clips') or '').strip()
        m = re.search(r'vimeo\.com/(?:.*/)?(\d{6,})(?:/([0-9a-f]{6,}))?', link, re.I)
        if m and clips and not link.startswith('#'):
            h = m.group(2) or (re.search(r'[?&]h=([0-9a-f]+)', link) or [None, ''])[1]
            seen[m.group(1)] = (link, h)
    return seen


def source(vid):
    """A link to the video itself, from Vimeo's API with Chris's own key (repo secret VIMEO_TOKEN)."""
    req = urllib.request.Request(
        f'https://api.vimeo.com/videos/{vid}?fields=duration,play,download',
        headers={'Authorization': 'bearer ' + TOKEN, 'Accept': 'application/vnd.vimeo.*+json;version=3.4'})
    with urllib.request.urlopen(req, timeout=30) as r:
        d = json.load(r)
    files = [f for f in ((d.get('play') or {}).get('progressive') or []) + (d.get('download') or []) if f.get('link')]
    files = [f for f in files if (f.get('height') or 0) >= 240] or files
    if files:
        return min(files, key=lambda f: f.get('size') or f.get('height') or 1e12)['link']
    hls = ((d.get('play') or {}).get('hls') or {}).get('link')
    if hls:
        return hls
    raise RuntimeError('Vimeo gave no file or stream for this video')


def scan(path, dur, threshold):
    vf = f"scale=320:-2,select='gt(scene,{threshold})',showinfo"
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-an', '-vf', vf, '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    cuts = []
    for t in sorted(float(x) for x in re.findall(r'pts_time:\s*([\d.]+)', err)):
        if 0.3 < t < dur - 0.3 and (not cuts or t - cuts[-1] > 0.4):
            cuts.append(round(t, 2))
    return cuts


def motion(path, dur):
    """How much the picture changes, in 0.1-second steps: one character per step, '0' = still, up to 'z'.
    Each step is the biggest frame-to-frame change inside it (ffmpeg's scene score), on a log scale."""
    vf = "scale=160:-2,select='gte(scene,0)',metadata=print:key=lavfi.scene_score"
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-an', '-vf', vf, '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    bins = [0.0] * (int(dur * 10) + 1)
    t = None
    for line in err.splitlines():
        m = re.search(r'pts_time:\s*([\d.]+)', line)
        if m:
            t = float(m.group(1)); continue
        m = re.search(r'lavfi\.scene_score=([\d.eE+-]+)', line)
        if m and t is not None:
            i = min(len(bins) - 1, int(t * 10))
            bins[i] = max(bins[i], float(m.group(1)))
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    def level(v):
        if v <= 0: return 0
        return max(0, min(35, round((math.log10(v) + 4) * 8)))   # 0.0001 -> 0, 0.001 -> 8, 0.01 -> 16, 0.1 -> 24, 1 -> 32
    return ''.join(digits[level(v)] for v in bins)


def find_cuts(path):
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                               capture_output=True, text=True).stdout.strip() or 0)
    cuts = scan(path, dur, THRESHOLD)
    # Few cuts for the length (motion graphics, or similar-looking AI shots) usually means cuts were missed:
    # look again, more sensitively, down to FINE, until there is about one cut every 6 seconds.
    t = THRESHOLD
    while len(cuts) < dur / 6 and t > FINE + 1e-9:
        t = max(FINE, round(t - 0.08, 2))
        finer = scan(path, dur, t)
        print(f'   few cuts ({len(cuts)} in {dur:.0f}s), looked again at {t}: {len(finer)}')
        if len(finer) > len(cuts):
            cuts = finer
    return round(dur, 2), cuts, motion(path, dur)


def main():
    data = json.load(open(OUT)) if os.path.exists(OUT) else {}
    redo = (os.environ.get('REDO') or '').strip()
    vids = videos()
    todo = [v for v in vids if v not in data or 'motion' not in data[v] or redo == 'all' or v in re.split(r'[\s,]+', redo)]
    print(f'{len(vids)} videos with clips, {len(todo)} to look at')
    if todo and not TOKEN:
        print('No VIMEO_TOKEN secret yet, so nothing to do. See HOW-TO-UPDATE.md.')
        return
    failed = 0
    for vid in todo:
        try:
            dur, cuts, mo = find_cuts(source(vid))
        except Exception as e:
            print(vid, 'could not be read:', e); failed += 1; continue
        if not dur:
            print(vid, 'could not be read'); failed += 1; continue
        data[vid] = {'length': dur, 'cuts': cuts, 'motion': mo}
        print(vid, f'{len(cuts)} cuts in {dur:.0f}s, motion recorded')
    with open(OUT, 'w') as f:
        json.dump(dict(sorted(data.items())), f, indent=1)
        f.write('\n')
    if failed and failed == len(todo):
        sys.exit(1)


if __name__ == '__main__':
    main()
