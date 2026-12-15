# Principal's WhatsApp message for a duty, and the تحفيظ register export header.
# Run: python tests\wa_mock.py   (PW_CHROME as for e2e_mock.py; needs openpyxl)
import os,sys,json,subprocess,time,datetime,urllib.parse,tempfile
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
import openpyxl
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};priv['plan']=json.load(open('data/plan10.json',encoding='utf-8'))
duties=[]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    if 'portal-push' in u: return J({'ok':True,'sent':0})
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'raid','name':'x','data':priv,'duties':duties})
    if f=='portal_duties': return J(duties)
    if f=='portal_assign': duties.append({'id':7,'day':b['p_day'],'period':b['p_period'],'absent':b['p_absent'],'cover':b['p_cover'],'cls':b['p_cls']});return J(7)
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8776'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block',accept_downloads=True);ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.clock.set_fixed_time(datetime.datetime(2026,11,15,7,10))   # a Sunday
    pg.goto('http://localhost:8776/#login');pg.fill('#code','703105');pg.wait_for_timeout(800)
    pg.click('main [data-go="principal"]');pg.click('[data-seg="pp|3"]');pg.click('button.nm >> nth=0');pg.wait_for_timeout(200)
    cover=pg.get_attribute('[data-asg] >> nth=0','data-asg');cls=pg.locator('button.nm.sel small').inner_text().split(' · ')[0]
    pg.click('[data-asg] >> nth=0');pg.wait_for_timeout(600);pg.click('[data-wa]');pg.wait_for_timeout(200)
    msg=pg.input_value('#waT');print(msg)
    assert msg.startswith('مرحبًا '+cover.split(' ')[0]+'،') and 'اليوم الحصة الثالثة عندك انتظار بفصل '+cls+'.' in msg, msg
    pg.evaluate("window.open=function(u){window.__u=u}")
    pg.fill('#waT',msg.replace('شكرًا لك وموفق.','بارك الله فيك.'));pg.click('#waGo')
    sent=urllib.parse.unquote(pg.evaluate("window.__u"));assert sent.startswith('https://wa.me/?text=مرحبًا') and 'بارك الله فيك.' in sent, sent
    tpl=pg.evaluate("localStorage.getItem('portal_wa')");assert '{الاسم}' in tpl and '{الحصة}' in tpl and '{الفصل}' in tpl and 'بارك الله فيك.' in tpl, tpl
    pg.click('[data-wa]');pg.click('[data-wa]');assert 'بارك الله فيك.' in pg.input_value('#waT'), 'his wording is kept'
    # تحفيظ export: school name and class names are تحفيظ's
    pg.click('.sw') if pg.locator('.sw').count() else (pg.click('nav.tabs [data-go="home"]'),pg.click('main [data-sch="t"]'))
    if 'تحفيظ' not in pg.inner_text('.top small'): pg.click('.sw')
    pg.click('nav.tabs [data-go="register"]');pg.wait_for_timeout(300)
    with pg.expect_download() as dl: pg.click('[data-x="up"]')
    f=os.path.join(tempfile.mkdtemp(),'t.xlsx');dl.value.save_as(f);ws=openpyxl.load_workbook(f).worksheets[0]
    print(ws['D4'].value,'|',ws['D13'].value,ws['E13'].value,ws['F13'].value,'|',ws['L7'].value)
    assert ws['D4'].value=='مدرسة المثال لتحفيظ القرآن الكريم' and [ws['D13'].value,ws['E13'].value,ws['F13'].value]==['رابع ت','خامس ت','سادس ت'] and str(ws['L7'].value)=='60'
    assert errs==[],errs;print('wa ok')
finally: srv.terminate()
