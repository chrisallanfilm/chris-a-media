#!/usr/bin/env python3
"""Finds the cuts (shot changes) in the Vimeo videos that have clips set in the work list,
and saves them to cuts.json, so the clips behind Chris's name start and stop on real cuts.

Run by .github/workflows/cuts.yml on GitHub. Needs yt-dlp and ffmpeg.
Only videos not yet in cuts.json are looked at. Set REDO to a Vimeo number (or "all") to look again.
"""
import csv, io, json, os, re, subprocess, sys, tempfile, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'cuts.json')
SITE = 'https://www.chris-a.media/'
THRESHOLD = float(os.environ.get('THRESHOLD') or 0.3)  # how big a change in picture counts as a cut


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


def download(vid, link, h, folder):
    player = f'https://player.vimeo.com/video/{vid}' + (f'?h={h}' if h else '')
    for url in (player, link):
        out = os.path.join(folder, vid + '.%(ext)s')
        cmd = ['yt-dlp', '--quiet', '--no-warnings', '--no-playlist', '--referer', SITE,
               '-f', 'worstvideo[height>=240]/worstvideo/worst', '-o', out, url]
        if subprocess.run(cmd).returncode == 0:
            for f in os.listdir(folder):
                if f.startswith(vid + '.'):
                    return os.path.join(folder, f)
    return None


def find_cuts(path):
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                               capture_output=True, text=True).stdout.strip() or 0)
    vf = f"scale=320:-2,select='gt(scene,{THRESHOLD})',showinfo"
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-an', '-vf', vf, '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    cuts = []
    for t in sorted(float(x) for x in re.findall(r'pts_time:\s*([\d.]+)', err)):
        if 0.3 < t < dur - 0.3 and (not cuts or t - cuts[-1] > 0.4):
            cuts.append(round(t, 2))
    return round(dur, 2), cuts


def main():
    data = json.load(open(OUT)) if os.path.exists(OUT) else {}
    redo = (os.environ.get('REDO') or '').strip()
    vids = videos()
    todo = [v for v in vids if v not in data or redo == 'all' or v in re.split(r'[\s,]+', redo)]
    print(f'{len(vids)} videos with clips, {len(todo)} to look at')
    failed = 0
    with tempfile.TemporaryDirectory() as folder:
        for vid in todo:
            link, h = vids[vid]
            path = download(vid, link, h, folder)
            if not path:
                print(vid, 'could not be downloaded'); failed += 1; continue
            dur, cuts = find_cuts(path)
            os.remove(path)
            if not dur:
                print(vid, 'could not be read'); failed += 1; continue
            data[vid] = {'length': dur, 'cuts': cuts}
            print(vid, f'{len(cuts)} cuts in {dur:.0f}s')
    with open(OUT, 'w') as f:
        json.dump(dict(sorted(data.items())), f, indent=1)
        f.write('\n')
    if failed and failed == len(todo):
        sys.exit(1)


if __name__ == '__main__':
    main()
