#!/usr/bin/env python3
"""Build stamp for AcadaBee.

The stamp is a short hash of every file the page loads. It is written into index.html (window.AB_V and ?v= on each script)
and into sw.js (the cache name). A saved copy on a phone is looked up by address, and the stamp is part of the address,
so a phone can never mix files from two versions.

  python3 stamp.py <site folder>           write the stamp
  python3 stamp.py <site folder> --check   exit 1 if the stamp does not match the files (run before every deploy)
"""
import hashlib, re, sys, os
ASSETS = ['config.js', 'vendor/supabase.js', 'vendor/react.production.min.js', 'vendor/react-dom.production.min.js',
          'site.js', 'support.js', 'acadabee-lib.js', 'acadabee-data.js']
FONTS = ['fonts/fredoka-latin.woff2', 'fonts/fredoka-latin-ext.woff2', 'fonts/nunito-latin.woff2', 'fonts/nunito-latin-ext.woff2']
def blank(s):
    s = re.sub(r'<script>window\.AB_V="[0-9a-f]*"</script>', '', s)
    return re.sub(r'(src="\./[^"?]+)\?v=[0-9a-f]+"', r'\1"', s)
def compute(root):
    h = hashlib.sha256()
    for a in ASSETS + FONTS:
        h.update(a.encode()); h.update(open(os.path.join(root, a), 'rb').read())
    idx = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
    h.update(blank(idx).encode('utf-8'))
    return h.hexdigest()[:10], idx
def main():
    root = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else '.'
    check = '--check' in sys.argv
    v, idx = compute(root)
    sw_path = os.path.join(root, 'sw.js'); sw = open(sw_path, encoding='utf-8').read()
    new_idx = blank(idx)
    for a in ASSETS:
        if a.endswith('lib.js') or a.endswith('data.js'): continue          # these two are loaded by import(), with the same stamp
        tag = 'src="./%s"' % a
        if new_idx.count(tag) != 1: sys.exit('stamp: expected one %s in index.html, found %d' % (tag, new_idx.count(tag)))
        new_idx = new_idx.replace(tag, 'src="./%s?v=%s"' % (a, v))
    first = '<script src="./config.js?v=%s"></script>' % v
    if new_idx.count(first) != 1: sys.exit('stamp: config.js tag not found')
    new_idx = new_idx.replace(first, '<script>window.AB_V="%s"</script>%s' % (v, first))
    new_sw, n = re.subn(r'const V = "[0-9a-f]*";', 'const V = "%s";' % v, sw)
    if n != 1: sys.exit('stamp: const V not found in sw.js')
    if check:
        ok = (new_idx == idx and new_sw == sw)
        print('stamp %s: %s' % (v, 'matches the files' if ok else 'DOES NOT MATCH (run stamp.py)')); sys.exit(0 if ok else 1)
    open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(new_idx); open(sw_path, 'w', encoding='utf-8').write(new_sw)
    print('stamp', v)
if __name__ == '__main__': main()
