# Principal's «المتفرغون» list checked against the timetable for every day and period (35 slots),
# plus the two day-of rules: an absent teacher is out for the whole day, a teacher already covering that period is out.
# Run: python tests\free_mock.py   (PW_CHROME as for e2e_mock.py)
import os,sys,json,subprocess,time,datetime
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
S=json.load(open('data/schedule.json',encoding='utf-8'));W=json.load(open('data/wait.json',encoding='utf-8'))
priv={'schedule':S,'wait':W};T=sorted({r[2] for r in S})
DAYS=[datetime.datetime(2026,11,15+i,7,0) for i in range(5)]   # Sunday..Thursday
duties=[]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'principal','name':'مدير المدرسة','data':priv,'duties':duties})
    if f=='portal_duties': return J(duties)
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8782'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
checked=0
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'))
    for di,when in enumerate(DAYS):
        ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
        pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.clock.set_fixed_time(when)
        pg.goto('http://localhost:8782/#login');pg.fill('#code','4080');pg.click('#codeOk');pg.wait_for_timeout(700)
        for per in range(1,8):
            pg.click(f'[data-seg="pp|{per}"]');pg.wait_for_timeout(100)
            if not pg.locator('button.nm').count(): continue
            pg.click('button.nm >> nth=0');pg.wait_for_timeout(100)
            ws=pg.locator('[data-asg]').evaluate_all("e=>e.map(x=>x.dataset.asg)");want_w=[W[f'{di}|{per}|{k}'] for k in range(3) if W.get(f'{di}|{per}|{k}') and W[f'{di}|{per}|{k}'] not in {r[2] for r in S if r[3]==di and r[4]==per}]
            assert ws==want_w,(di,per,ws,want_w)
            got=sorted(ws+pg.locator('#other option').evaluate_all("e=>e.map(x=>x.value).filter(Boolean)"))
            busy={r[2] for r in S if r[3]==di and r[4]==per}
            want=sorted(t for t in T if t not in busy)
            assert got==want,(di,per,set(got)^set(want));checked+=1
        assert errs==[],errs;ctx.close()
    # day-of rules on Sunday period 2
    d0='2026-11-15';busy2={r[2] for r in S if r[3]==0 and r[4]==2};free2=sorted(t for t in T if t not in busy2)
    absent=free2[0];cover=free2[1]
    duties[:]=[{'id':1,'day':d0,'period':5,'absent':absent,'cover':free2[2],'cls':'x'},{'id':2,'day':d0,'period':2,'absent':'z','cover':cover,'cls':'y'}]
    ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();pg.clock.set_fixed_time(DAYS[0]);pg.goto('http://localhost:8782/#login');pg.fill('#code','4080');pg.click('#codeOk');pg.wait_for_timeout(700)
    pg.click('[data-seg="pp|2"]');pg.click('button.nm >> nth=0');pg.wait_for_timeout(100)
    got=set(pg.locator('[data-asg]').evaluate_all("e=>e.map(x=>x.dataset.asg)"))|set(pg.locator('#other option').evaluate_all("e=>e.map(x=>x.value).filter(Boolean)"))
    assert absent not in got and cover not in got and free2[2] in got and len(got)==len(free2)-2,(absent,cover,len(got))
  print('free ok,',checked,'slots match the timetable')
finally: srv.terminate()
