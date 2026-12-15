import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import subprocess,time,json,sys
from playwright.sync_api import sync_playwright
priv={k:json.load(open(f'data/{k}.json',encoding='utf-8')) for k in ('wait','activity','schedule')};priv['plan']=json.load(open('data/plan10.json',encoding='utf-8'))
duties=[];photos=[];import datetime
today=datetime.date.today().isoformat()
ME='تركي الفنار';others=sorted({r[2] for r in priv['schedule']}-{ME})
roles={'620105':('teacher',ME),'620111':('staff',None),'4080':('principal','مدير المدرسة'),'70310':('raid','رائد النشاط')}
def data_for(role,name): # mirrors the server: each role gets only its own rows
    if role=='teacher': return {'schedule':[r for r in priv['schedule'] if r[2]==name],'activity':[r for r in priv['activity'] if r[3]==name],'plan':[r for r in priv['plan'] if r[7]==name],'wait':{k:v for k,v in priv['wait'].items() if v==name}}
    if role=='principal': return {'schedule':priv['schedule'],'wait':priv['wait']}
    return priv if role=='raid' else None
def handler(route,req):
    u=req.url;b=json.loads(req.post_data or '{}')
    def J(x): route.fulfill(status=200,content_type='application/json',body=json.dumps(x,ensure_ascii=False))
    if 'portal_state' in u and req.method=='GET': return J([{'data':{}}])
    f=u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if 'portal-push' in u: return J({'ok':True,'sent':0})
    if f=='portal_login':
        r=roles.get(b['p_code']);return J({'role':r[0],'name':r[1],'data':data_for(*r),'duties':[] if r[0]=='staff' else duties} if r else None)
    if f=='portal_duties': return J(duties)
    if f=='portal_assign': duties.append({'id':len(duties)+1,'day':b['p_day'],'period':b['p_period'],'absent':b['p_absent'],'cover':b['p_cover'],'cls':b['p_cls']});return J(len(duties))
    if f=='portal_unassign': duties[:]=[d for d in duties if d['id']!=b['p_id']];return J(True)
    if f=='portal_save': return J(True)
    if f=='portal_photo_add': photos.append({'id':len(photos)+1,'act':b['p_act'],'img':b['p_img']});return J(len(photos))
    if f=='portal_photos_get': return J([{'id':p['id'],'img':p['img']} for p in photos if p['act']==b['p_act']])
    return J(None)
srv=subprocess.Popen([sys.executable,'-m','http.server','8770'],cwd='dist',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(4)
R={};shots=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME'));ctx=b.new_context(viewport={'width':400,'height':860},device_scale_factor=1.25,service_workers='block');ctx.route('**/your-project.supabase.co/**',handler)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    def shot(n): pg.wait_for_timeout(500);pg.screenshot(path=f'z_{n}.png');shots.append(n)
    def code(c):
        pg.fill('#code',c)
        if len(c)<6: pg.click('#codeOk')
        pg.wait_for_timeout(700)
    pg.goto('http://localhost:8770/');pg.wait_for_timeout(1500);R['choose']=pg.locator('main [data-sch]').count();pg.click('main [data-sch="g"]');shot('home')
    R['w']=pg.evaluate("document.documentElement.scrollWidth")
    R['tab0']=pg.inner_text('nav.tabs button >> nth=-1');pg.click('nav.tabs button >> nth=-1');shot('login');code('999999');R['bad']=pg.inner_text('.lmsg')
    code('620111');R['staff']=pg.inner_text('.lmsg');R['staff_in']=pg.locator('#logout').count();R['staff_code']=pg.evaluate("localStorage.getItem('portal_code')")
    code('620105');R['me_h2']=pg.locator('main h2').all_inner_texts();R['me_per']=pg.locator('.per').count();R['tab1']=pg.inner_text('nav.tabs button >> nth=-1');shot('me')
    txt=pg.inner_text('#app');pg.click('[data-seg="mv|week"]');txt+=pg.inner_text('#app');R['lands']=[]
    for hs in ('schedule','activity','tahfeez','waiting','principal','pick','tools'):
        pg.evaluate(f"location.hash='{hs}'");pg.wait_for_timeout(150);R['lands'].append(pg.inner_text('main h2 >> nth=0'));txt+=pg.inner_text('#app')
    R['leak']=[n for n in others if n in txt]
    pg.click('#logout');pg.wait_for_timeout(300)
    pg.click('.btn.big');code('4080');R['prin_note']=pg.locator('main .note:has-text("الإشعار يصل فقط")').count();R['prin_btns']=pg.locator('main [data-go="schedule"],main [data-go="waiting"]').count();R['prin']=pg.locator('.nm').count();pg.click('[data-seg="pp|2"]');pg.wait_for_timeout(200);pg.click('.nm >> nth=0');pg.wait_for_timeout(200);R['sug']=pg.locator('[data-asg]').count()
    cover=pg.get_attribute('[data-asg] >> nth=0','data-asg');pg.click('[data-asg] >> nth=0');pg.wait_for_timeout(600);R['assigned']=pg.locator('[data-unasg]').count();R['cover']=cover;R['chip']=pg.locator('span.chip.no').all_inner_texts();shot('principal')
    R['prin_lands']=[]
    for hs in ('schedule','waiting','tahfeez','tools','principal'):
        pg.evaluate(f"location.hash='{hs}'");pg.wait_for_timeout(150);R['prin_lands'].append(pg.inner_text('main h2 >> nth=0'))
    pg.click('#logout');pg.wait_for_timeout(300)
    # the covering teacher sees the duty on his own page
    roles['620106']=('teacher',cover);pg.click('.btn.big');code('620106');R['alert']=pg.locator('.alert').count();shot('duty')
    pg.click('#logout');pg.wait_for_timeout(300)
    pg.click('.btn.big');code('70310');pg.wait_for_timeout(300);R['tools_h2']=pg.inner_text('main h2 >> nth=0');R['tools']=pg.locator('main .tile').count();shot('tools')
    pg.click('main [data-go="me"]');pg.wait_for_timeout(200);R['raid_pick']=pg.inner_text('main h2 >> nth=0');pg.click('nav.tabs [data-go="achievements"]');pg.click('#editToggle');pg.fill('#at','حملة وعيك يحمي وطنك');pg.fill('#ad','1448/5/10');pg.click('#actf button');pg.wait_for_timeout(300)
    pg.click('[data-aall]');pg.wait_for_timeout(200)
    from PIL import Image;Image.new('RGB',(1600,1200),(40,120,110)).save('t1.jpg')
    pg.set_input_files('[data-up]',['t1.jpg','t1.jpg','t1.jpg']);pg.wait_for_timeout(2500);R['photos']=pg.locator('.ph img').count();R['missing']=pg.locator('.alert').count();shot('acts')
    pg.click('[data-rep]');pg.wait_for_timeout(300);pg.fill('#rg','تعزيز وعي الطلاب\nالتحذير من الشائعات');pg.fill('#rm','الإذاعة الصباحية: فقرات توعوية\nشاشة العرض: عرض الشرائح');pg.fill('#rc','الإذاعة، الشاشة، الفصول');shot('rep')
    pg.click('#tplFill') if pg.locator('#tplFill').count() else None;R['tpl']=pg.locator('#tplFill').count();pg.click('[data-ev3] >> nth=2');pg.wait_for_timeout(200);R['ev_sel']=pg.locator('.pick3.on').count()
    pg.evaluate("window.print=function(){window.__p=1}");pg.click('#prt');pg.wait_for_timeout(800);R['print_pages']=pg.locator('#print .rp').count();R['printed']=pg.evaluate("window.__p")
    pg.emulate_media(media='print');pg.pdf(path='rep.pdf',format='A4',print_background=True);pg.emulate_media(media='screen')
    pg.click('#rdone');pg.click('#repBack');pg.wait_for_timeout(300);R['done_badge']=pg.locator('.chip.on:has-text("له تقرير")').count();R['miss_after']=pg.locator('.alert').count();pg.click('#prtLog');pg.wait_for_timeout(300);R['log_rows']=pg.locator('#print table.lg tr').count()
    pg.click('#saveBtn');pg.wait_for_timeout(600);R['save']=pg.inner_text('#saveTxt') if pg.locator('#save:not([hidden])').count() else 'hidden'
    pg.click('[data-c] >> nth=0') if False else None
    pg.click('nav.tabs [data-go="register"]');pg.wait_for_timeout(300);R['reg_edit']=pg.locator('#editToggle').count()
    R['errs']=errs
finally:
    srv.terminate()
print(json.dumps(R,ensure_ascii=False))
from PIL import Image
ims=[Image.open(f'z_{n}.png') for n in shots];w,h=ims[0].size
im=Image.new('RGB',(w*4,h*2),'white');[im.paste(x,((i%4)*w,(i//4)*h)) for i,x in enumerate(ims[:8])];im.save('zz.png')
T='المنسوبون'
assert R['errs']==[],R['errs']
assert R['tab0']==T and R['tab1']==T
assert R['staff']=='الرمز المشترك أُوقف. ادخل برمزك الشخصي.' and R['staff_in']==0 and R['staff_code'] is None
assert R['me_h2'][0]==ME and R['me_h2'][1:]==['حصص النشاط','حصص نشاط التحفيظ','انتظاري'],R['me_h2']
assert R['lands']==[ME]*7 and R['leak']==[],(R['lands'],R['leak'])
assert R['prin_note']==1 and R['prin_btns']==2 and R['assigned']==1 and R['chip']==['لم يصل إشعار، أبلغه مباشرة'],R['chip']
assert R['prin_lands']==['جدول المدرسة','منتظر اليوم','تكليف الانتظار','تكليف الانتظار','تكليف الانتظار'],R['prin_lands']
assert R['tools_h2']=='أدوات رائد النشاط' and R['tools']==9 and R['raid_pick']=='راشد الواحة'
assert R['photos']==3 and R['print_pages']==1 and R['choose']==2 and R['done_badge']==1 and R['log_rows']==2
print('assertions ok')
