# Two schools: chooser, per-school activities / register / numbers, report header, choice remembered.
# Run: python tests\schools_mock.py   (PW_CHROME as for e2e_mock.py)
import os,sys,json,subprocess,time
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};priv['plan']=json.load(open('data/plan10.json',encoding='utf-8'))
state=json.load(open('data/state.json',encoding='utf-8'))
state['acts']=[{'id':1,'k':'مبادرة','t':'نشاط عام قديم','cls':['ثاني عام'],'pub':1,'n':0},      # old, placed by its classes
               {'id':2,'k':'مبادرة','t':'نشاط تحفيظ قديم','cls':['ثاني ت'],'pub':1,'n':0},
               {'id':3,'k':'مبادرة','t':'نشاط تحفيظ جديد','s':'t','cls':[],'pub':1,'n':0},
               {'id':4,'k':'مبادرة','t':'مخفي عن الزوار','s':'g','cls':[],'pub':0,'n':0}]
def handler(route,req):
    u=req.url
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{k:v for k,v in state.items()}|{'acts':[a for a in state['acts'] if a['pub']]}}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'raid','name':'x','data':priv,'duties':[],'state':state})
    if f=='portal_duties': return J([])
    if f=='portal_photos_get': return J([])
    if f=='portal_save': return J(True)
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8774'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8774/');pg.wait_for_timeout(800)
    assert pg.locator('main [data-sch]').count()==2 and pg.locator('.sw').count()==0, 'chooser first'
    pg.goto('http://localhost:8774/#register');pg.wait_for_timeout(300);assert pg.locator('main [data-sch]').count()==2, 'school pages need a school'
    def titles(): pg.click('nav.tabs [data-go="achievements"]');pg.wait_for_timeout(300);return pg.locator('.item h3').all_inner_texts()
    def students(): pg.click('nav.tabs [data-go="home"]');pg.wait_for_timeout(1200);return [x for x in pg.locator('.stat').all_inner_texts() if 'مستفيد' in x][0].split()[0]
    pg.click('main [data-sch="g"]');pg.wait_for_timeout(300)
    assert 'مدرسة المثال الابتدائية' == pg.inner_text('.top small'), pg.inner_text('.top small')
    assert students()=='125', students()
    assert titles()==['نشاط عام قديم'], titles()
    pg.click('nav.tabs [data-go="register"]');pg.wait_for_timeout(300);assert pg.locator('[data-seg^="typ"]').count()==0
    pg.click('.sw');pg.wait_for_timeout(300)                                   # switch to تحفيظ
    assert 'تحفيظ' in pg.inner_text('.top small')
    assert 'ثاني ت' in pg.inner_text('.card .note'), pg.inner_text('.card .note')
    assert students()=='100', students()
    assert titles()==['نشاط تحفيظ جديد','نشاط تحفيظ قديم'], titles()
    pg.reload();pg.wait_for_timeout(800);assert pg.locator('.sw').count()==1 and 'تحفيظ' in pg.inner_text('.top small'), 'choice remembered'
    # raid: a new activity lands in the chosen school, shows only that school's classes, prints that school's header
    pg.click('nav.tabs button >> nth=-1');pg.fill('#code','703105');pg.wait_for_timeout(800)
    pg.click('main [data-go="achievements"]');pg.click('#editToggle');pg.fill('#at','جديد');pg.click('#actf button');pg.wait_for_timeout(300)
    assert pg.locator('.item >> nth=0').locator('[data-acl]').all_inner_texts()==['ثاني ت','ثالث ت','رابع ت','خامس ت','سادس ت']
    assert pg.evaluate("1") and len(pg.locator('.item h3').all_inner_texts())==3
    pg.evaluate("window.print=function(){}");pg.click('[data-rep] >> nth=0');pg.wait_for_timeout(200);pg.click('#prt');pg.wait_for_timeout(400)
    assert pg.locator('#print .rp').count()==1 and 'لتحفيظ القرآن' in pg.inner_text('#print header',timeout=2000) if False else pg.locator('#print .rp header').inner_html().count('لتحفيظ القرآن')==1
    pg.click('#repBack');pg.click('.sw');pg.wait_for_timeout(300)
    assert pg.locator('.item h3').all_inner_texts()==['مخفي عن الزوار','نشاط عام قديم'], pg.locator('.item h3').all_inner_texts()
    assert errs==[],errs
    print('schools ok')
finally: srv.terminate()
