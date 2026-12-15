# 10% plan with a faked date: automatic completion, «لم تُنفذ», register link, counters, report, Excel sheet.
# Run: python tests\plan10_mock.py   (PW_CHROME as for e2e_mock.py; needs openpyxl)
import os,sys,json,subprocess,time,datetime,tempfile
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
import openpyxl
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};P=json.load(open('data/plan10.json',encoding='utf-8'));priv['plan']=P
pub=json.load(open('dist/data/plan10pub.json',encoding='utf-8'));state=json.load(open('data/state.json',encoding='utf-8'));state['acts']=[]
NOW=datetime.datetime(2026,10,1,9,0);TODAY='2026-10-01'
exp=[r for r in P if r[0]<TODAY];print('lessons before',TODAY,':',len(exp),'of',len(P))
low=('ثاني ت','ثالث ت')
def rows_done(stage,skip=()):
    o=set()
    for r in exp:
        if (r[0],r[5],r[4]) in skip or (r[5] in low)!=(stage=='low'): continue
        for x in pub['map'][r[9]][stage]: o.add(x)
    return o
extra=len({r[9] for r in exp if not pub['map'][r[9]]['low'] and not pub['map'][r[9]]['up']})
saved=[]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':state}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'raid','name':'x','data':priv,'duties':[],'state':state})
    if f=='portal_duties': return J([])
    if f=='portal_save': saved.append(b['p_data']);return J(True)
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8777'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block',accept_downloads=True);ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.clock.set_fixed_time(NOW)
    stat=lambda word:[x for x in pg.locator('.stat, .lead-stat').all_inner_texts() if word in x][0].split()[0]
    # visitor, تحفيظ: numbers come from the plan with nobody pressing anything
    pg.goto('http://localhost:8777/');pg.wait_for_timeout(800);pg.click('main [data-sch="t"]');pg.wait_for_timeout(1300)
    want=len(rows_done('low'))+len(rows_done('up'))+extra
    assert stat('برنامج نشاط')==str(want),(stat('برنامج نشاط'),want)
    assert stat('حصة نشاط منفّذة')==str(len(exp)),stat('حصة نشاط منفّذة')
    pg.click('nav.tabs [data-go="register"]');pg.wait_for_timeout(300);assert pg.locator('#rlist .item').count()==len(rows_done('low')),pg.locator('#rlist .item').count()
    assert 'plan10pub' and not any(t in json.dumps(pub,ensure_ascii=False) for t in {r[7] for r in P}), 'no teacher names in the public copy'
    # عام is untouched by the plan
    pg.click('.sw');pg.click('nav.tabs [data-go="home"]');pg.wait_for_timeout(1300);assert stat('برنامج نشاط')=='32',stat('برنامج نشاط');pg.click('.sw')
    # raid marks one passed lesson «لم تُنفذ»; only that exception is saved, and its register row drops if nothing else covers it
    pg.click('nav.tabs button >> nth=-1');pg.fill('#code','703105');pg.wait_for_timeout(800);pg.click('main [data-go="tahfeez"]');pg.wait_for_timeout(300)
    assert pg.inner_text('.stat >> nth=0').split()[0]==str(len(exp))
    pg.click('[data-seg="by|class"]');pg.wait_for_timeout(200);cls=pg.input_value('#twho');first=[r for r in exp if r[5]==cls][0]
    pg.click('[data-px] >> nth=0');pg.wait_for_timeout(200);assert pg.inner_text('.stat >> nth=0').split()[0]==str(len(exp)-1) and pg.inner_text('.stat >> nth=2').split()[0]=='1'
    pg.click('#saveBtn');pg.wait_for_timeout(500);assert list(saved[-1]['p10x'].keys())==[f'{first[0]}|{first[5]}|{first[4]}'],saved[-1].get('p10x')
    stage='low' if cls in low else 'up';skip={(first[0],first[5],first[4])}
    pg.click('nav.tabs [data-go="home"]');pg.wait_for_timeout(1300)
    assert stat('برنامج نشاط')==str(len(rows_done('low',skip))+len(rows_done('up',skip))+extra)
    # report up to an earlier date
    pg.click('nav.tabs button >> nth=-1');pg.click('main [data-go="tahfeez"]');pg.fill('#asof','2026-09-10');pg.wait_for_timeout(300)
    assert pg.inner_text('.stat >> nth=0').split()[0]==str(len([r for r in P if r[0]<='2026-09-10'])-(1 if first[0]<='2026-09-10' else 0))
    pg.evaluate("window.print=function(){window.__p=1}");pg.click('#prtPlan');pg.wait_for_timeout(300);assert pg.evaluate("window.__p")==1 and 'لتحفيظ القرآن' in pg.locator('#print header').inner_html() and pg.locator('#print table').count()>=4
    # by hand wins: raid switches a plan-completed register cell off, then on again
    pg.click('nav.tabs [data-go="register"]');pg.click('#editToggle');pg.click('#ronly');pg.wait_for_timeout(200)
    n0=pg.locator('#rlist .chip.on').count();pg.click('#rlist .chip.on >> nth=0');pg.wait_for_timeout(200);assert pg.locator('#rlist .chip.on').count()==n0-1
    pg.uncheck('#ronly');pg.wait_for_timeout(200);pg.click('#rlist button.chip:not(.on) >> nth=0');pg.wait_for_timeout(200)
    # Excel: mapped rows ticked, extra sheet with the plan and its total, ministry sheets still there
    pg.click('[data-seg="grp|up"]');pg.wait_for_timeout(200)
    with pg.expect_download() as dl: pg.click('[data-x="up"]')
    f=os.path.join(tempfile.mkdtemp(),'t.xlsx');dl.value.save_as(f);wb=openpyxl.load_workbook(f);ws=wb['خطة 10%'];rows=list(ws.iter_rows(values_only=True))
    upP=[r for r in P if r[5] not in low];assert len(wb.sheetnames)==3 and len(rows)==len(upP)+2,(wb.sheetnames,len(rows))
    assert rows[0][6:8]==('المادة','المعلم') and rows[-1][0]=='الإجمالي' and rows[-1][3]==len(upP),rows[-1]
    s1=wb.worksheets[0];r0=sorted(rows_done('up',skip))[0];assert any(str(s1.cell(row=r0,column=c).value)=='1' for c in (4,5,6)),r0
    assert errs==[],errs;print('plan10 ok')
finally: srv.terminate()
