import os,sys,json,subprocess,time,datetime
from playwright.sync_api import sync_playwright
root=sys.argv[1]
priv={k:json.load(open(os.path.join(root,'data',k+'.json'),encoding='utf-8')) for k in ('wait','activity','schedule')}
duties=[];sent=[]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'principal','name':'x','data':priv,'duties':duties})
    if f=='portal_duties': return J(duties)
    if f=='portal_assign': sent.append(b['p_day']);duties.append({'id':1,'day':b['p_day'],'period':b['p_period'],'absent':b['p_absent'],'cover':b['p_cover'],'cls':b['p_cls']});return J(1)
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8771'],cwd=os.path.join(root,'dist'),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();pg.clock.set_fixed_time(datetime.datetime(2026,11,13,10,0))  # a Friday
    pg.goto('http://localhost:8771/');pg.click('.btn.big')
    pg.fill('#code','4080');pg.click('#codeOk');pg.wait_for_timeout(700);pg.click('.nm >> nth=0');pg.wait_for_timeout(200);pg.click('[data-asg] >> nth=0');pg.wait_for_timeout(700)
    print('sent day',sent,'listed',pg.locator('[data-unasg]').count())
    assert sent==['2026-11-15'] and pg.locator('[data-unasg]').count()==1
    print('OK')
finally: srv.terminate()
