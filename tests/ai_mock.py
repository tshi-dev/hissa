# AI helper with a fake provider: write report, edit one field, refuse stray keys, failure and limit messages,
# «تقارير لم تُنجز» with hide-for-good, WhatsApp tidy-up and saved wording, teacher's decline message.
# Run: python tests\ai_mock.py   (PW_CHROME as for e2e_mock.py)
import os,sys,json,subprocess,time,datetime,urllib.parse
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};priv['plan']=json.load(open('data/plan10.json',encoding='utf-8'))
state=json.load(open('data/state.json',encoding='utf-8'));state['acts']=[{'id':1,'k':'مبادرة','t':'يوم الشجرة','d':'1448/5/20','s':'g','cls':[],'pub':0,'n':0},{'id':2,'k':'مبادرة','t':'نشاط آخر','s':'g','cls':[],'pub':0,'n':0}]
T='أيمن المرسى';F=T.split()[0];calls=[];mode={'v':'ok'};wa_saved=[];duty=[{'id':9,'day':'2026-11-15','period':3,'absent':'x','cover':T,'cls':'خامس عام'}]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x: route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    if 'portal-push' in u: return J({'ok':True,'sent':0})
    if 'portal-ai' in u:
        calls.append(b)
        if mode['v']!='ok': return J({'ok':False,'error':mode['v']})
        if b['kind']=='report': return J({'ok':True,'fields':{'target':'طلاب المدرسة','goals':'تعزيز حب البيئة\nتنمية المسؤولية','method':'التهيئة: شرح\nالتنفيذ: غرس','caps':'غرس، سقي، مشاركة','header':'مدرسة أخرى','when':'1400/1/1'},'by':'DeepSeek'})
        if b['kind']=='edit': return J({'ok':True,'fields':{'goals':'تعزيز حب البيئة'},'by':'OpenRouter'})
        if b['kind']=='wa': return J({'ok':True,'text':'مرحبًا {الاسم}،\n{اليوم} لديك انتظار في الحصة {الحصة} بفصل {الفصل}.\nشكرًا لك.'})
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login':
        if b['p_code']=='620105': return J({'role':'teacher','name':T,'data':{'schedule':[r for r in priv['schedule'] if r[2]==T],'activity':[],'plan':[],'wait':{}},'duties':duty})
        return J({'role':'raid','name':'x','data':priv,'duties':duty,'state':state,'wa':'أهلًا {الاسم}، {اليوم} الحصة {الحصة} انتظار بفصل {الفصل}.'})
    if f=='portal_duties': return J(duty)
    if f=='portal_wa_set': wa_saved.append(b['p_text']);return J(True)
    if f in ('portal_photos_get',): return J([])
    return J(True if f=='portal_save' else None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8780'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'))
    def session(code):
        ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
        pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.clock.set_fixed_time(datetime.datetime(2026,11,15,7,10))
        pg.goto('http://localhost:8780/');pg.click('main [data-sch="g"]');pg.click('nav.tabs button >> nth=-1');pg.fill('#code',code);pg.wait_for_timeout(800);pg.evaluate("window.open=function(u){window.__u=u}");return pg,errs
    pg,errs=session('703105')
    pg.click('main [data-go="achievements"]');pg.click('#editToggle');pg.wait_for_timeout(200)
    assert pg.locator('.alert [data-rep]').count()==2, 'every activity is listed until approved'
    pg.click('.alert [data-rhide] >> nth=1');pg.wait_for_timeout(200);assert pg.locator('.alert [data-rep]').count()==1 and pg.locator('.item h3').count()==2, 'hidden for good, activity stays'
    pg.click('.alert [data-rep]');pg.wait_for_timeout(200);pg.click('#aiWrite');pg.wait_for_timeout(500)
    assert calls[-1]['kind']=='report' and calls[-1]['act']['t']=='يوم الشجرة' and calls[-1]['act']['school']=='مدرسة المثال الابتدائية' and 'ph' not in json.dumps(calls[-1])
    assert pg.input_value('#rg')=='تعزيز حب البيئة\nتنمية المسؤولية' and pg.input_value('#rc')=='غرس، سقي، مشاركة'
    assert pg.input_value('#rw')=='1448/5/20', 'the date stays the activity date, not the model one'
    assert not pg.is_checked('#rdone'), 'nothing is approved automatically'
    assert 'أجاب: DeepSeek.' in pg.inner_text('.msg >> nth=-1'), pg.inner_text('.msg >> nth=-1')
    m0=pg.input_value('#rm');pg.fill('#aiAsk','قصّر الأهداف');pg.click('#aiSend');pg.wait_for_timeout(500)
    assert calls[-1]['kind']=='edit' and calls[-1]['ask']=='قصّر الأهداف' and pg.input_value('#rg')=='تعزيز حب البيئة' and pg.input_value('#rm')==m0, 'only the asked field changes'
    assert 'أجاب: OpenRouter (الاحتياطي).' in pg.inner_text('.msg >> nth=-1')
    for v,word in (('ai','تواصل مع مسؤول البوابة'),('limit','حدّه اليومي')):
        mode['v']=v;pg.click('#aiWrite');pg.wait_for_timeout(400);assert word in pg.inner_text('[role=alert]') and pg.input_value('#rg')=='تعزيز حب البيئة', 'the editor still works by hand'
    mode['v']='ok';pg.evaluate("window.print=function(){}");pg.click('#prt');pg.wait_for_timeout(300);assert 'مدرسة أخرى' not in pg.inner_html('#print')
    # principal's message: wording comes from the database, the helper tidies it, his sent wording is saved back
    pg.click('nav.tabs button >> nth=-1');pg.click('main [data-go="principal"]');pg.click('[data-wa]');pg.wait_for_timeout(200)
    assert pg.input_value('#waT')=='أهلًا '+F+'، اليوم الحصة الثالثة انتظار بفصل خامس عام.'
    pg.click('#waAi');pg.wait_for_timeout(400);assert pg.input_value('#waT').startswith('مرحبًا '+F+'،\nاليوم لديك انتظار في الحصة الثالثة بفصل خامس عام.') and '{' in calls[-1]['text'] and ''+F+'' not in calls[-1]['text'], 'the model sees the template, not the name'
    pg.click('#waGo');pg.wait_for_timeout(300);assert '{الاسم}' in wa_saved[-1] and 'لديك انتظار' in wa_saved[-1]
    assert errs==[],errs
    # teacher: decline goes to the principal by WhatsApp with room for the reason
    pg,errs=session('620105');pg.click('[data-dec]');u=urllib.parse.unquote(pg.evaluate("window.__u"))
    assert u.startswith('https://wa.me/?text=السلام عليكم') and 'الحصة الثالثة اليوم بفصل خامس عام' in u and u.rstrip().endswith('السبب:'),u
    assert errs==[],errs;print('ai ok')
finally: srv.terminate()
