# Cloud copies and backups with a fake Drive: picture PDF on approval, failure does not block approval, retry,
# photo copies, register copy, backups list and restore.
# Run: python tests\drive_mock.py [folder to keep the generated PDF and its page image]   (PW_CHROME as for e2e_mock.py; needs pillow)
import os,sys,json,subprocess,time,datetime,base64,tempfile
out=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else tempfile.mkdtemp()
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from playwright.sync_api import sync_playwright
from PIL import Image
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};priv['plan']=json.load(open('data/plan10.json',encoding='utf-8'))
state=json.load(open('data/state.json',encoding='utf-8'));state['rev']=5
state['acts']=[{'id':1,'k':'مبادرة','t':'حملة وعيك يحمي وطنك','d':'1448/5/10','s':'t','cls':['ثاني ت','ثالث ت'],'pub':0,'n':0,
  'rep':{'target':'طلاب الصفوف الأولية','when':'1448/5/10','sup':'معلم الصف  سعد الريحان','goals':'تعزيز وعي الطلاب بأهمية الأمن\nالتحذير من الشائعات\nغرس حب الوطن','method':'الإذاعة الصباحية: فقرات توعوية قصيرة\nشاشة العرض: عرض شرائح مصورة','caps':'الإذاعة، الشاشة، الفصول'}}]
calls=[];fail={'v':False};photos=[];restored=[]
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    J=lambda x,s=200: route.fulfill(status=s,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u: return J([{'data':{}}])
    if 'portal-drive' in u:
        calls.append(b);return J({'ok':False,'error':'drive'}) if fail['v'] else J({'ok':True})
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f=='portal_login': return J({'role':'raid','name':'x','data':priv,'duties':[],'state':state})
    if f=='portal_duties': return J([])
    if f=='portal_photo_add': photos.append({'id':len(photos)+1,'img':b['p_img']});return J(len(photos))
    if f=='portal_photos_get': return J(photos)
    if f=='portal_photo_del': return J(True)
    if f=='portal_backups': return J([{'id':3,'at':'2026-11-12 08:10','rev':4,'acts':0,'progs':32},{'id':2,'at':'2026-11-11 14:03','rev':3,'acts':0,'progs':30}])
    if f=='portal_restore': restored.append(b['p_id']);old=dict(state);old['acts']=[];old['rev']=6;old['upd']='restored';return J(old)
    return J(True if f=='portal_save' else None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8781'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(viewport={'width':400,'height':900},service_workers='block',accept_downloads=True);ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();errs=[];cons=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:cons.append(m.text) if m.type=='error' else None);pg.on('dialog',lambda d:d.accept())
    pg.clock.set_fixed_time(datetime.datetime(2026,11,12,9,0))
    pg.goto('http://localhost:8781/');pg.click('main [data-sch="t"]');pg.click('nav.tabs button >> nth=-1');pg.fill('#code','703105');pg.wait_for_timeout(800)
    pg.click('main [data-go="achievements"]');pg.click('#editToggle')
    Image.new('RGB',(1600,1200),(40,120,110)).save(os.path.join(out,'t1.jpg'));pg.set_input_files('[data-up]',[os.path.join(out,'t1.jpg')]*3);pg.wait_for_timeout(2500)
    ph=[c for c in calls if c['kind']=='photo'];assert len(ph)==3 and ph[0]['school']=='مدرسة المثال لتحفيظ القرآن الكريم' and ph[0]['folder']=='1448-5-10 - حملة وعيك يحمي وطنك' and ph[0]['name']=='1.jpg',ph[0]['folder']
    # approval when Drive is down: still approved, marked «لم يُرفع», retry works
    fail['v']=True;pg.click('[data-rep] >> nth=-1');pg.wait_for_timeout(400);pg.check('#rdone');pg.wait_for_timeout(6000)
    assert pg.is_checked('#rdone') and pg.locator('#repRetry').count()==1, 'approval is not blocked by a failed upload'
    fail['v']=False;pg.click('#repRetry');pg.wait_for_timeout(6000);assert pg.locator('#repRetry').count()==0 and 'محفوظة في التخزين' in pg.inner_text('main')
    rep=[c for c in calls if c['kind']=='report'][-1];pdf=base64.b64decode(rep['b64'])
    assert pdf[:8]==b'%PDF-1.4' and b'/DCTDecode' in pdf and pdf.rstrip().endswith(b'%%EOF') and rep['folder']=='1448-5-10 - حملة وعيك يحمي وطنك'
    open(os.path.join(out,'report.pdf'),'wb').write(pdf);i=pdf.index(b'stream\n\xff\xd8')+7;j=pdf.index(b'\nendstream',i);open(os.path.join(out,'report_page.jpg'),'wb').write(pdf[i:j])
    im=Image.open(os.path.join(out,'report_page.jpg'));print('pdf',len(pdf)//1024,'KB | page image',im.size)
    assert im.size==(1588,2246) and len(pdf)<2_000_000
    # register file exported by raid: a copy goes to Drive under that school
    pg.click('#repBack');pg.click('nav.tabs [data-go="register"]');pg.wait_for_timeout(300)
    with pg.expect_download(): pg.click('[data-x="low"]')
    pg.wait_for_timeout(800);rg=[c for c in calls if c['kind']=='register'][-1];assert rg['name']=='سجل رائد النشاط - الصفوف الأولية (تحفيظ).xlsx' and base64.b64decode(rg['b64'])[:2]==b'PK'
    # backups: list, restore replaces the state and moves rev forward
    pg.click('nav.tabs button >> nth=-1');pg.click('main [data-go="backups"]');pg.wait_for_timeout(500);assert pg.locator('[data-bkr]').count()==2
    if pg.locator('#save:not([hidden])').count(): pg.click('#saveBtn');pg.wait_for_timeout(600)
    pg.click('[data-bkr] >> nth=1');pg.wait_for_timeout(600);assert restored==[2] and 'تم الاسترجاع' in pg.inner_text('main'),pg.inner_text('main')[:200]
    pg.click('nav.tabs [data-go="achievements"]') if pg.locator('nav.tabs [data-go="achievements"]').count() else None
    assert pg.evaluate("document.querySelectorAll('.item h3').length")==0, 'restored state is shown'
    assert errs==[],errs;assert not [c for c in cons if 'Content Security' in c],cons;print('drive ok')
finally: srv.terminate()
