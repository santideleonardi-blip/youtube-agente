import sys,json,base64,gzip
from playwright.sync_api import sync_playwright
name,*b=sys.argv[1:]
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=br.new_page(); pg.on("pageerror",lambda e:print("ERR",str(e)[:300]))
    pg.goto("about:blank"); pg.add_script_tag(path="/tmp/dump/d.js")
    n=pg.evaluate("([n,b])=>{window.R=go(n,...b);return R.map(r=>[r.key,r.col,r.P.length/9,r.img.length])}",[name,[float(x) for x in b]])
    for r in n: print(r)
    out=[pg.evaluate("i=>R[i]",i) for i in range(len(n))]
    json.dump(out,open(f"/tmp/dump/{name}.json","w")); br.close()
