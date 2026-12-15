import os,sys,json,subprocess,time,datetime
from playwright.sync_api import sync_playwright
root=sys.argv[1];out=sys.argv[2]
priv={k:json.load(open(os.path.join(root,'data',k+'.json'),encoding='utf-8')) for k in ('wait','activity','schedule')}
T='أيمن المرسى'
mine={'schedule':[r for r in priv['schedule'] if r[2]==T],'activity':[],'plan':[],'wait':{}}
print('his Sunday periods',sorted(r[4] for r in mine['schedule'] if r[3]==0))
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'raid','name':'x','data':priv,'duties':[]} if b['p_code']=='703105' else {'role':'teacher','name':T,'data':mine,'duties':[]})
    if f=='portal_duties': return J([])
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8773'],cwd=os.path.join(root,'dist'),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'))
    def run(code,when):
        ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
        pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.clock.set_fixed_time(when)
        pg.goto('http://localhost:8773/#login');pg.fill('#code',code);pg.wait_for_timeout(800);return pg,errs
    # Sunday 15 Nov 2026, winter. 07:50 = inside period 2 (7:45-8:30); 09:20 = break; 13:00 = after school
    for hh,mm in ((6,50),(7,50),(9,20),(13,0)):
        pg,errs=run('620105',datetime.datetime(2026,11,15,hh,mm))
        print('%02d:%02d'%(hh,mm),'|',' / '.join(pg.locator('.next').all_inner_texts()).replace('\n',' ') or '(no card)','| errs',errs)
        if (hh,mm)==(7,50): print('   times',[x.split('·')[-1].strip() for x in pg.locator('.per small').all_inner_texts()]);pg.screenshot(path=os.path.join(out,'s_me.png'))
    pg,errs=run('703105',datetime.datetime(2026,11,15,10,20))
    print('principal default period',pg.evaluate("location.hash"),);pg.click('main [data-go="principal"]');print('   pressed',pg.inner_text('.seg [aria-pressed="true"]'),'|',pg.inner_text('.card b >> nth=0'))
    pg.click('nav.tabs button >> nth=-1');pg.click('[data-bell="1"]');pg.wait_for_timeout(200);print('   summer note',pg.inner_text('.card .note'),'| save bar',pg.locator('#save:not([hidden])').count(),'| errs',errs)
finally: srv.terminate()
