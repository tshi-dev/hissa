import json,os,shutil,re,sys,functools
open=functools.partial(open,encoding='utf-8') # Windows default codec is not UTF-8
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
# config.json holds every name and address; {{key}} in src is replaced here. The values land inside JS strings and HTML, so quotes and tags are refused.
CFG=json.load(open('config.json'))
assert not any(c in v for v in CFG.values() for c in '<>&"\'\\'),'config.json values cannot contain < > & quotes or backslashes'
def conf(s): return re.sub(r'\{\{(\w+)\}\}',lambda m:CFG[m[1]],s)
src=conf(open('src/app.src.js').read())
def cut(s,a,b):
    i=s.index(a);j=s.index(b,i);return s[:i]+s[j:]
s=src
s=cut(s,'function vHome(){','function tile(t,a,b,lock)')
s=cut(s,'function logItem(e)','function vSchedule(){')
s=cut(s,'function gate(t)','var ICON=')
s=cut(s,'function render(){','function paintSave()')
s=cut(s,'app.addEventListener("submit"','/* ---------- save')
i=s.index('tab=hashTab();try{var st=sessionStorage');s=s[:i]
s=s.replace('"tahfeez","waiting","activity","schedule"].indexOf(t)','"tahfeez","waiting","activity","schedule","login","pick","me","principal","tools","backups"].indexOf(t)')
s=s.replace('var PAGE_TPL=__PAGE_TPL__, SKEL_HEAD=__SKEL_HEAD__;','').replace('__SA__','true')
ext=conf(open('src/ext.js').read())
js=s+ext
out='dist';shutil.rmtree(out,ignore_errors=True);os.makedirs(out+'/data',exist_ok=True)
open(out+'/app.js','w').write(js)
for n in ('register','comps'): shutil.copy(f'data/{n}.json',out+'/data/')
# public, name-free copy of the 10% plan + programme -> register row numbers (matched on the cleaned register names; the build fails if one stops matching)
P10=json.load(open('data/plan10.json'));RG=json.load(open('data/register.json'))
ALIAS={'الاحتفاء باليوم الوطني (96)':['اليوم الوطني'],'الذكاء الاصطناعي (1)':['الذكاء الاصطناعي'],'الذكاء الاصطناعي (2)':['الذكاء الاصطناعي'],'تطبيقات STEM':['برنامج تطبيقات STEM'],
 'منافسات المهارات الرياضية الفردية':['منافسة المهارات الرياضية الفردية'],'الأولمبياد الرياضي المدرسي':['الأولمبياد الرياضي'],'الإسعافات الأولية واللياقة البدنية':['الإسعافات الأولية','اللياقة والصحة البدنية'],
 'الإسعافات الأولية والتحكيم الرياضي':['الإسعافات الأولية','مهارات التحكيم الرياضي (أنا حكم)'],'الاستدامة وسفراء البيئة':['سفراء الاستدامة والوعي البيئي'],'الفن السابع':['الفن السابع (السينما)'],'حكايات مرئية':['حكايات مرئية (إنمي ستديو)'],'المعرض الختامي':[]}
RIDX={g:{re.sub(r' \(\d+ (حصص|حصة)\)$','',p['n']):p['r'] for p in RG[g]['progs']} for g in RG};PMAP={}
for pr in sorted(set(r[9] for r in P10)):
    names=ALIAS.get(pr,[pr]);PMAP[pr]={g:[RIDX[g][n] for n in names if n in RIDX[g]] for g in ('low','up')}
    for r in P10:
        if r[9]==pr and names: assert PMAP[pr]['low' if r[5].split()[0] in ('ثاني','ثالث') else 'up'],(pr,r[5])
json.dump({'rows':[[r[0],r[1],r[2],r[3],r[4],r[5],r[8],r[9]] for r in P10],'map':PMAP},open(out+'/data/plan10pub.json','w'),ensure_ascii=False,separators=(',',':'))
shutil.copy('assets/jszip.min.js',out);shutil.copy('assets/html2canvas.min.js',out)
im=Image.open('assets/logo.png');im.save(out+'/logo.png')
for n in (192,512):
    c=Image.new('RGB',(n,n),'white');l=im.copy();l.thumbnail((int(n*.8),int(n*.8)));c.paste(l,((n-l.width)//2,(n-l.height)//2),l);c.save(f'{out}/icon-{n}.png')
json.dump({"name":CFG["portal"],"short_name":CFG["short"],"id":"./","start_url":"./","scope":"./","display":"standalone","description":"النشاط الطلابي: الجدول والانتظار والأنشطة","dir":"rtl","lang":"ar","background_color":"#1b8354","theme_color":"#1b8354","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},open(out+'/manifest.webmanifest','w'),ensure_ascii=False)
open(out+'/sw.js','w').write('''const C="portal-v1";
self.addEventListener("install",e=>{self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(!r.ok)return r;const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)))});
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){}e.waitUntil(self.registration.showNotification(d.title||"تكليف انتظار",{body:d.body||"لديك تكليف انتظار جديد. اضغط لعرض التفاصيل.",icon:"icon-192.png",badge:"icon-192.png",tag:d.tag||"duty",renotify:true,requireInteraction:true,vibrate:[200,100,200],dir:"rtl",lang:"ar",data:{url:"./#me"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.matchAll({type:"window"}).then(l=>{for(const c of l){if("focus" in c)return c.focus()}return clients.openWindow("./#me")}))});
''')
S=json.load(open('data/state.json'));S['acts']=[]
css=open('src/app.css').read()
v2=open('src/v2.css').read();pr=[]
for m in re.finditer(r'@media print\{',v2):
    i=m.end();d=1
    while d: d+=(v2[i]=='{')-(v2[i]=='}');i+=1
    for sel,body in re.findall(r'([^{}]+)\{([^{}]*)\}',v2[m.end():i-1]):
        if sel.strip().startswith('.rp'): pr.append(','.join('#pdfbox '+x.strip() for x in sel.split(','))+'{'+body+'}')
assert len(pr)>10
box="#pdfbox{position:fixed;left:-10000px;top:0;width:794px;background:#fff}#pdfbox .rp{width:794px;min-height:1123px;padding:45px;box-sizing:border-box;background:#fff}"+"#pdfbox .rp ol{list-style:none;padding:0;counter-reset:n}#pdfbox .rp li{counter-increment:n}#pdfbox .rp li::before{content:counter(n) \". \"}"  # the drawing library puts RTL list markers on the wrong side, so the box numbers its own lines
open(out+'/app.css','w').write(css+v2+open('src/gov.css').read()+box+''.join(pr))
open(out+'/index.html','w').write(conf('''<!doctype html><html lang="ar" dir="rtl" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' {{supabase_url}}; base-uri 'none'; form-action 'none'"><meta name="theme-color" content="#1b8354">
<title>{{portal}}</title><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-192.png"><link rel="icon" href="icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="{{short}}"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="stylesheet" href="app.css"></head><body>
<div id="app"></div><div id="print"></div><div id="pdfbox"></div>
<script id="state" type="application/json">''')+json.dumps(S,ensure_ascii=False).replace('<','\\u003c')+'''</script>
<script src="jszip.min.js"></script><script src="html2canvas.min.js"></script><script src="app.js"></script></body></html>''')
open(out+'/_headers','w').write('/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n')
assert 'var PW=' not in js
# Excel register. Put your authority's own workbooks in data/tpl.json ({"low":base64,"up":base64}) to export into those instead: same cells, "__SCHOOL__" in the school name cell.
import xlsx_template
tpl=json.load(open('data/tpl.json')) if os.path.exists('data/tpl.json') else {g:xlsx_template.make(RG[g],CFG) for g in ('low','up')}
json.dump(tpl,open(out+'/data/tpl.json','w'))
print('built',out,len(js))
