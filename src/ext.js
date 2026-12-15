/* ================= v2: accounts, my schedule, principal, activities, reports, PWA ================= */
var me=null,duties=[],seen={},sent={},P={},VAPID="{{vapid_public}}",CLS=["ثاني عام","ثالث عام","رابع عام","خامس عام","سادس عام","ثاني ت","ثالث ت","رابع ت","خامس ت","سادس ت"];
if(!S.acts)S.acts=[];
/* ---------- two schools in one building: ui.typ is the chosen school, "g" عام or "t" تحفيظ. One staff, one timetable: teacher and principal pages ignore it. */
var SCH={g:"{{school_g}}",t:"{{school_t}}"},HDR={g:"{{school_g}}",t:"{{school_t}}"},SEED=JSON.parse(JSON.stringify(S));
try{ui.typ=localStorage.getItem("portal_sch")||""}catch(e){}
/* an activity belongs to one school; older ones without `s` are placed by their classes (mixed or none = عام) */
function sch(a){if(a.s)return a.s;var k=kinds(a);return k.t&&!k.g?"t":"g"}
function mine(){return S.acts.filter(function(a){return sch(a)===ui.typ})}
function myCls(){return CLS.filter(function(c){return (ui.typ==="t")===/ ت$/.test(c)})}
function rks(){var x=ui.typ==="t"?"t":"";return ["low"+x,"up"+x]}
function vChoose(){
  return '<section class="hero"><div class="hero-in"><p class="tag">توثيق · إنجاز · أثر</p><h2>{{portal}}</h2><p>النشاط الطلابي · الفصل الدراسي الأول 1448هـ</p></div></section>'+
  '<h2>اختر المدرسة</h2><div class="tiles">'+["g","t"].map(function(k){return '<button type="button" class="tile" data-sch="'+k+'"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON.principal+'</svg></span><b>'+SCH[k].replace("مدرسة ","")+'</b><small>الصفوف الدنيا والعليا</small></button>'}).join("")+'</div>'+
  (me?'<button type="button" class="hello" data-go="'+rolePage()+'"><span>مرحبًا</span><b>'+h(me.role==="raid"?"رائد النشاط":me.role==="principal"?"مدير المدرسة":me.name)+'</b><small>صفحتي ←</small></button>':'<button type="button" class="btn big" data-go="login">دخول المنسوبين</button>');
}

ui.code="";ui.lmsg="";ui.busy=false;ui.mv="today";ui.pp=1;ui.pa="";ui.rep="";ui.pd=0;ui.pmsg="";
function rpc(f,b){return sb("rpc/"+f,b)}
function tIdx(){var d=new Date().getDay();return d>=0&&d<=4?d:-1}
if(tIdx()>=0)ui.wd=tIdx();
/* on Fri/Sat the principal plans the coming Sunday, so duties are dated Sunday, not today */
function dutyDay(){var d=new Date().getDay();return iso(d===5?2:d===6?1:0)}
function iso(off){var d=new Date();d.setDate(d.getDate()+(off||0));return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function myName(){if(!me)return"";return me.role==="teacher"?me.name:me.role==="raid"?"{{coordinator_short}}":""}
function rolePage(){return !me?"login":me.role==="principal"?"principal":me.role==="raid"?"tools":"me"}
function teachers(){var o={};(D.schedule||[]).forEach(function(r){o[r[2]]=1});return Object.keys(o).sort(function(a,b){return a.localeCompare(b,"ar")})}
function setMe(r,code){me={role:r.role,name:r.name,code:code};rp=code;can=r.role==="raid";duties=r.duties||[];duties.forEach(function(d){seen[d.id]=1});
  ["plan","wait","activity","schedule"].forEach(function(k){if(r.data&&r.data[k])D[k]=r.data[k]});try{localStorage.setItem("portal_code",code)}catch(e){}
  if(r.wa)try{localStorage.setItem("portal_wa",r.wa)}catch(e){}
  if(r.state&&r.state.reg&&!dirty){S=r.state;norm()}ui.pp=curPeriod()||1;ensureSub()}
function norm(){S.acts=S.acts||[];S.partners=S.partners||[];S.reg=S.reg||{};S.comp=S.comp||{};S.tot=S.tot||{};["low","up","lowt","upt"].forEach(function(g){S.tot[g]=S.tot[g]||SEED.tot[g]||{}})}
/* public state; never over a logged-in (fuller) or edited copy */
function pull(){sb("portal_state?id=eq.1&select=data").then(function(r){if(r&&r[0]&&r[0].data&&r[0].data.reg&&!dirty&&!me){S=r[0].data;norm();render()}}).catch(function(){})}
function doLogin(code,silent){ui.busy=true;if(!silent)render();
  return rpc("portal_login",{p_code:code}).then(function(r){ui.busy=false;if(!r||r.role==="staff"){ui.lmsg=r?"الرمز المشترك أُوقف. ادخل برمزك الشخصي.":"الرمز غير صحيح";ui.code="";if(silent||r){try{localStorage.removeItem("portal_code");if(r)localStorage.removeItem("portal_name")}catch(e){}}render();return}
    setMe(r,code);ui.code="";ui.lmsg="";if(!silent)go(rolePage());else render()})
  .catch(function(s){ui.busy=false;ui.lmsg=s===400?"محاولات كثيرة. انتظر عشر دقائق ثم حاول.":"تعذّر الاتصال، حاول مرة أخرى";render()})}
function logout(){me=null;can=false;edit=false;rp="";duties=[];["plan","wait","activity","schedule"].forEach(function(k){delete D[k]});try{localStorage.removeItem("portal_code");localStorage.removeItem("portal_name")}catch(e){}S.acts=S.acts.filter(function(a){return a.pub});pull();go("home")}
function showLog(){return can||!!me||mine().some(function(a){return a.pub})}
function gate(){return vLogin()}

/* ---------- login keypad ---------- */
function vLogin(){
  var bx="";for(var i=0;i<6;i++)bx+='<i class="'+(i<ui.code.length?"on":i===ui.code.length?"cur":"")+'"></i>';
  return '<div class="login"><h2>دخول المنسوبين</h2><p class="lead">أدخل رمزك الشخصي لفتح صفحتك.</p>'+
  '<label class="otp'+(ui.lmsg?" shake":"")+'"><input id="code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="6" aria-label="الرمز" value="'+h(ui.code)+'"'+(ui.busy?" disabled":"")+'>'+bx+'</label>'+
  '<p class="lmsg" aria-live="polite">'+(ui.busy?"جارٍ التحقق…":h(ui.lmsg))+'</p><button type="button" class="btn big" id="codeOk">دخول</button></div>';
}
/* one real input stretched over six boxes: the phone's own number keyboard, no focus juggling between boxes. Arabic-Indic digits are accepted. */
function typed(t){ui.code=t.value=t.value.replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632}).replace(/\D/g,"").slice(0,6);ui.lmsg="";
  var d=document.querySelectorAll(".otp i");for(var i=0;i<d.length;i++)d[i].className=i<ui.code.length?"on":i===ui.code.length?"cur":"";var m=document.querySelector(".lmsg");if(m)m.textContent="";
  if(ui.code.length===6)doLogin(ui.code)}
app.addEventListener("keydown",function(e){if(e.target.id==="code"&&e.key==="Enter"&&ui.code.length>=4)doLogin(ui.code)});

/* ---------- pick name ---------- */
function vPick(){
  if(!me)return vLogin();var T=teachers(),letters=[],out="",cur="";
  T.forEach(function(n){var L=n.charAt(0).replace(/[أإآ]/,"ا");if(L!==cur){if(cur)out+='</div>';cur=L;letters.push(L);out+='<h3 class="lt" id="L'+L.charCodeAt(0)+'">'+L+'</h3><div class="names">'}
    out+='<button type="button" class="nm" data-pick="'+h(n)+'">'+h(n)+'</button>'});
  return '<h2>اختر اسمك</h2><p class="lead">يُحفظ اختيارك على هذا الجهاز.</p><div class="pick"><div class="pick-list">'+out+'</div></div></div>'+
  '<nav class="rail" aria-label="الحروف">'+letters.map(function(L){return '<button type="button" data-jump="L'+L.charCodeAt(0)+'">'+L+'</button>'}).join("")+'</nav>';
}

/* ---------- bell times: summer period 1 at 6:30, winter 30 min later; lessons 45 min; one 15 min break after period 3. S.sum=1 means summer. */
function bell(p){var s=(S.sum?390:420)+(p-1)*45+(p>3?15:0);return [s,s+45]}
function hm(m){return Math.floor(m/60)+":"+("0"+m%60).slice(-2)}
function nowMin(){var d=new Date();return d.getHours()*60+d.getMinutes()}
function curPeriod(){var n=nowMin();for(var p=1;p<=7;p++)if(n<bell(p)[1])return p;return 0}
/* the teacher's lesson running now, else his next one today */
function nextCard(g,t){var n=nowMin();for(var p=1;p<=7;p++){var r=g[t+"|"+p],b=bell(p);if(!r||n>=b[1])continue;var on=n>=b[0],left=on?b[1]-n:b[0]-n;
    return '<section class="next"><span class="n">'+p+'</span><div><small>'+(on?"الحصة الحالية":"الحصة القادمة")+'</small><b>'+h(r[0])+'</b><i>'+h(r[1])+' · '+hm(b[0])+'</i></div><em>'+(on?"تنتهي بعد "+left+" د":left<=90?"بعد "+left+" د":hm(b[0]))+'</em></section>'}
  return ""}
/* ---------- 10% activity plan for تحفيظ. Source: data/plan10.json (the activity coordinator's plan).
   A lesson counts as done once its date has passed, with no one pressing anything; raid can mark one «لم تُنفذ» (S.p10x, the only thing saved).
   PP is the public, name-free copy built by build.py: {rows:[[iso,hijri,week,day,period,class,domain,programme]],map:{programme:{low:[register rows],up:[...]}}}.
   D.plan (staff only) has the same first six columns, then subject, teacher, domain, programme. */
var PP=null;
function today(){return new Date(Date.now()+3*36e5).toISOString().slice(0,10)} /* the date in Riyadh, whatever the device clock zone */
function pid(r){return r[0]+"|"+r[5]+"|"+r[4]}
function passed(r,asOf){return r[0]<today()&&(!asOf||r[0]<=asOf)}
function pdone(r,asOf){return passed(r,asOf)&&!(S.p10x||{})[pid(r)]}
autoReg=function(g,raw){if(!PP||g.slice(-1)!=="t")return null;var st=g==="lowt"?"low":"up",C=st==="low"?["ثاني ت","ثالث ت"]:["رابع ت","خامس ت","سادس ت"],o={};
  PP.rows.forEach(function(r){var k=C.indexOf(r[5]);if(k<0||!pdone(r))return;((PP.map[r[7]]||{})[st]||[]).forEach(function(row){if(!raw&&(S.rx||{})[g+"|"+row+"|"+k])return;(o[row]=o[row]||{})[k]={p:0,s:0,a:1}})});return o};
/* programmes in the plan with no register row (المعرض الختامي) still count once they have run */
function planExtra(){if(!PP)return 0;var o={};PP.rows.forEach(function(r){var m=PP.map[r[7]]||{};if(!(m.low||[]).length&&!(m.up||[]).length&&pdone(r))o[r[7]]=1});return Object.keys(o).length}
function planStats(asOf){var o={n:0,d:0,cls:{},dom:{},prog:{},no:[]},add=function(m,k,dn){m[k]=m[k]||[0,0];m[k][1]++;if(dn)m[k][0]++};
  (PP?PP.rows:[]).forEach(function(r){var dn=pdone(r,asOf);o.n++;if(dn)o.d++;add(o.cls,r[5],dn);add(o.dom,r[6],dn);add(o.prog,r[7],dn);if(passed(r,asOf)&&!dn)o.no.push(r)});return o}
function pct(a,b){return b?Math.round(a*100/b):0}
function vPlan(){
  if(!D.plan)return vLogin();if(!PP)return loading();
  var as=ui.asof||today(),st=planStats(as),idx=ui.by==="teacher"?7:5,vals=[];D.plan.forEach(function(r){if(vals.indexOf(r[idx])<0)vals.push(r[idx])});
  if(ui.by==="teacher")vals.sort(function(a,b){return String(a).localeCompare(b,"ar")});if(vals.indexOf(ui.who)<0)ui.who=vals[0];
  var rows=D.plan.filter(function(r){return r[idx]===ui.who}),bar=function(m){return Object.keys(m).map(function(k){return '<div><span>'+h(k)+'</span><b>'+m[k][0]+' من '+m[k][1]+'</b></div>'}).join("")};
  return '<h2>خطة نشاط التحفيظ (10%)</h2><p class="lead">الحصة تُحسب منفّذة تلقائيًا بعد مرور تاريخها.</p>'+
  '<div class="card" style="display:grid;gap:10px"><div class="row"><label for="asof"><b>تقرير حتى تاريخ</b></label><input type="date" id="asof" value="'+h(as)+'" max="'+today()+'" style="flex:1"></div>'+
   '<div class="grid"><div class="card stat"><b>'+st.d+'</b><span>منفّذة من '+st.n+'</span></div><div class="card stat"><b>'+pct(st.d,st.n)+'%</b><span>نسبة الإنجاز</span></div><div class="card stat"><b>'+st.no.length+'</b><span>لم تُنفذ</span></div></div>'+
   '<div class="who">'+bar(st.cls)+'</div><button type="button" class="btn" id="prtPlan">طباعة التقرير</button></div>'+
  '<div class="seg" role="group" aria-label="طريقة العرض">'+seg("by","teacher","حسب المعلم")+seg("by","class","حسب الفصل")+'</div>'+
  '<select class="full" id="twho" aria-label="'+(ui.by==="teacher"?"المعلم":"الفصل")+'">'+vals.map(function(v){return '<option'+(v===ui.who?' selected':'')+'>'+h(v)+'</option>'}).join("")+'</select>'+
  '<div class="nav">'+rows.map(function(r){var x=(S.p10x||{})[pid(r)],ps=passed(r);
    return '<div class="item"><div class="chips"><span class="chip">الأسبوع '+h(r[2])+'</span><span class="chip" dir="ltr">'+h(r[1])+'</span>'+(ps?(x?'<span class="chip no">لم تُنفذ</span>':'<span class="chip on">منفّذة</span>'):'<span class="chip">قادمة</span>')+'</div>'+
    '<h3>'+h(r[9]||"")+'</h3><div class="meta"><span>'+h(r[3])+' · الحصة '+h(r[4])+' · '+h(ui.by==="teacher"?r[5]:r[7])+' · '+h(r[6])+(r[8]?' · '+h(r[8]):'')+'</span></div>'+
    (ps&&can?'<div class="chips"><button type="button" class="chip'+(x?'':' no')+'" data-px="'+h(pid(r))+'">'+(x?'تراجع: نُفذت':'لم تُنفذ')+'</button></div>':'')+'</div>'}).join("")+'</div><p class="note">'+rows.length+' حصة.</p>';
}
function printPlan(){var as=ui.asof||today(),st=planStats(as),tb=function(t,m){return '<h3>'+t+'</h3><table class="lg"><tr><th>'+t+'</th><th>المنفّذ</th><th>المخطط</th><th>النسبة</th></tr>'+Object.keys(m).map(function(k){return '<tr><td>'+h(k)+'</td><td>'+m[k][0]+'</td><td>'+m[k][1]+'</td><td>'+pct(m[k][0],m[k][1])+'%</td></tr>'}).join("")+'</table>'};
  document.getElementById("print").innerHTML='<section class="rp"><header><div><b>المملكة العربية السعودية</b><b>وزارة التعليم</b><b>{{department}}</b><b>'+HDR.t+'</b></div><img src="logo.png" alt=""><div><b>النشاط الطلابي</b><b>العام الدراسي 1448هـ</b><b>الفصل الدراسي الأول</b></div></header>'+
  '<h1>تقرير خطة النشاط (10%)</h1><h2>حتى تاريخ '+h(as)+'</h2><table><tr><th>المنفّذ</th><td>'+st.d+' من '+st.n+'</td><th>النسبة</th><td>'+pct(st.d,st.n)+'%</td></tr></table>'+tb("الفصل",st.cls)+tb("المجال",st.dom)+tb("البرنامج",st.prog)+
  (st.no.length?'<h3>حصص لم تُنفذ</h3><table class="lg"><tr><th>الأسبوع</th><th>التاريخ</th><th>الفصل</th><th>البرنامج</th></tr>'+st.no.map(function(r){return '<tr><td>'+h(r[2])+'</td><td>'+h(r[1])+'</td><td>'+h(r[5])+'</td><td>'+h(r[7])+'</td></tr>'}).join("")+'</table>':'')+
  '<footer><div><b>رائد النشاط</b><span>{{coordinator}}</span></div><div><b>مدير المدرسة</b><span>{{principal}}</span></div></footer></section>';window.print()}
/* extra sheet «خطة 10%» in the تحفيظ register workbook; the ministry's own sheets are left alone. Teacher and subject columns only when the staff copy is loaded. */
planSheet=function(z,g){if(ui.typ!=="t"||!PP)return Promise.resolve();
  var C=g==="low"?["ثاني ت","ثالث ت"]:["رابع ت","خامس ت","سادس ت"],full=!!D.plan&&D.plan[0]&&D.plan[0].length>9,src=(full?D.plan:PP.rows).filter(function(r){return C.indexOf(r[5])>=0}),dn=0,
   c=function(v){return typeof v==="number"?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+h(v)+'</t></is></c>'},row=function(a){return '<row>'+a.map(c).join("")+'</row>'},
   head=["الأسبوع","التاريخ الهجري","التاريخ الميلادي","اليوم","الحصة","الفصل"].concat(full?["المادة","المعلم"]:[],["المجال","البرنامج","الحالة"]),
   body=src.map(function(r){var d=pdone(r);if(d)dn++;return row([r[2],r[1],r[0],r[3],r[4],r[5]].concat(full?[r[6],r[7],r[8],r[9]]:[r[6],r[7]],[d?"منفّذة":passed(r)?"لم تُنفذ":"قادمة"]))}).join(""),
   xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetData>'+row(head)+body+row(["الإجمالي",dn,"من",src.length,"النسبة",pct(dn,src.length)+"%"])+'</sheetData></worksheet>',
   ins=function(f,before,what){return z.file(f).async("string").then(function(t){z.file(f,t.replace(before,what+before))})};
  z.file("xl/worksheets/sheetP10.xml",xml);
  return ins("xl/workbook.xml","</sheets>",'<sheet name="خطة 10%" sheetId="99" r:id="rIdP10"/>').then(function(){return ins("xl/_rels/workbook.xml.rels","</Relationships>",'<Relationship Id="rIdP10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheetP10.xml"/>')})
   .then(function(){return ins("[Content_Types].xml","</Types>",'<Override PartName="/xl/worksheets/sheetP10.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>')})};
/* ---------- phone setup on the teacher page: notifications first, then installing the portal as an app.
   On iPhone, web notifications only exist inside the installed app (iOS 16.4+), so there the install step comes first. */
var instEvt=null;window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();instEvt=e;if(tab==="me")render()});
window.addEventListener("appinstalled",function(){instEvt=null;if(tab==="me")render()});
function isApp(){return (window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}
function isIOS(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
function phoneCard(){var N="Notification" in window,P=N?Notification.permission:"",out="";
  if(isIOS()&&!isApp())out+='<div class="setup"><b>ثبّت البوابة على جوالك لتصلك التنبيهات</b><ol><li>اضغط زر المشاركة <span aria-hidden="true">⬆</span> أسفل سفاري.</li><li>اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».</li><li>افتح البوابة من الأيقونة الجديدة وادخل برمزك مرة واحدة.</li></ol><p class="note">في الآيفون لا تصل التنبيهات إلا من البوابة المثبّتة.</p></div>';
  else if(N&&P==="default")out+='<div class="setup"><b>فعّل التنبيهات</b><p class="note">ليصلك تكليف الانتظار فور إسناده إليك، حتى والبوابة مغلقة.</p><button type="button" class="btn big" id="notif">تفعيل التنبيهات</button></div>';
  else if(N&&P==="denied")out+='<div class="setup warn"><b>التنبيهات موقوفة لهذا الموقع</b><p class="note">افتح إعدادات الجوال أو المتصفح، ثم الإشعارات، واسمح لهذا الموقع. لن يصلك تكليف الانتظار حتى تفعّلها.</p></div>';
  else if(!N)out+='<div class="setup warn"><b>هذا المتصفح لا يدعم التنبيهات</b><p class="note">افتح البوابة في سفاري (آيفون) أو كروم (أندرويد).</p></div>';
  if(!isApp()&&!isIOS()&&instEvt)out+='<div class="setup"><b>ثبّت البوابة على جوالك</b><p class="note">تفتح كتطبيق، ويبقى دخولك محفوظًا، وتصلك التحديثات تلقائيًا.</p><button type="button" class="btn ghost" id="install">تثبيت البوابة</button></div>';
  if(N&&P==="granted")out+='<p class="note ok-line">التنبيهات مفعّلة على هذا الجهاز.</p>';
  return out}
/* the same wording for the push sent by the principal and for the in-page notice */
function dutyMsg(d){var x=new Date(d.day+"T12:00").getDay(),day=d.day===iso()?"اليوم":"يوم "+(DAYS[x]||"");
  return {title:"تكليف انتظار · الحصة "+(ORD[d.period-1]||d.period),body:day+" الساعة "+hm(bell(d.period)[0])+(d.cls?" بفصل "+d.cls:"")+(d.absent?" بدل "+d.absent:"")+".\nاضغط لعرض التفاصيل أو للاعتذار."}}
/* ---------- my schedule ---------- */
function myDuties(n,day){return duties.filter(function(d){return d.cover===n&&(!day||d.day===day)})}
function vMe(){
  if(!me)return vLogin();var n=myName();if(!n)return vPick();if(!D.schedule)return loading();
  var t=tIdx(),g={},wk=0;D.schedule.forEach(function(r){if(r[2]===n){g[r[3]+"|"+r[4]]=r;wk++}});
  var out='<div class="row" style="justify-content:space-between"><h2>'+h(n)+'</h2><button type="button" class="btn ghost sm" id="logout">خروج</button></div>'+(me.role==="teacher"?phoneCard():"")+
  myDuties(n,dutyDay()).map(function(d){return '<div class="alert"><b>'+(tIdx()<0?'تكليف انتظار يوم الأحد':'تكليف انتظار اليوم')+'</b><span>الحصة '+d.period+(d.cls?' · '+h(d.cls):'')+(d.absent?' · بدل '+h(d.absent):'')+'</span><button type="button" class="chip" data-dec="'+d.id+'" style="justify-self:start">اعتذار للمدير بالواتساب</button></div>'}).join("")+
  '<div class="seg" role="group" aria-label="العرض">'+seg("mv","today","اليوم")+seg("mv","week","الأسبوع")+'</div>';
  if(ui.mv==="today"){
    if(t<0)out+='<div class="msg">اليوم إجازة نهاية الأسبوع. اضغط «الأسبوع» لعرض جدولك.</div>';
    else{out+=nextCard(g,t)+'<p class="lead">'+DAYS[t]+' · التوقيت '+(S.sum?'الصيفي':'الشتوي')+'</p><div class="day">';
      for(var p=1;p<=7;p++){var r=g[t+"|"+p],w=-1;for(var k=0;k<3;k++)if(D.wait&&D.wait[t+"|"+p+"|"+k]===n)w=k;
        out+='<div class="per'+(r?(r[1]==="حصة نشاط"?" act":" has"):"")+'"><span class="pn">'+p+'</span><div>'+(r?'<b>'+h(r[0])+'</b><small>'+h(r[1])+' · '+hm(bell(p)[0])+'</small>':'<small>فراغ · '+hm(bell(p)[0])+'</small>')+'</div>'+(w>=0?'<span class="chip on">منتظر '+(w+1)+'</span>':'')+'</div>'}
      out+='</div>'}
  }else{
    out+='<div class="week">'+DAYS.map(function(d,di){var c="";for(var p=1;p<=7;p++){var r=g[di+"|"+p];if(r)c+='<div class="wl'+(r[1]==="حصة نشاط"?" act":"")+'"><span>'+p+'</span><b>'+h(r[0])+'</b><small>'+h(r[1])+'</small></div>'}
      return '<div class="wd'+(di===t?" now":"")+'"><h3>'+d+(di===t?' <em>اليوم</em>':'')+'</h3>'+(c||'<p class="note">لا توجد حصص</p>')+'</div>'}).join("")+'</div><p class="note">'+wk+' حصة في الأسبوع.</p>'}
  var av=(D.activity||[]).filter(function(r){return r[3]===n}),pl=(D.plan||[]).filter(function(r){return r[7]===n}),wt=[],tb=function(t,hd,rows){return '<h2>'+t+'</h2><div class="card scroll"><table><thead><tr>'+hd.map(function(x){return '<th>'+x+'</th>'}).join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>'};
  DAYS.forEach(function(d,di){for(var p=1;p<=7;p++)for(var k=0;k<3;k++)if(D.wait&&D.wait[di+"|"+p+"|"+k]===n)wt.push('<tr><td>'+d+'</td><td>'+p+'</td><td>منتظر '+(k+1)+'</td></tr>')});
  if(av.length)out+=tb("حصص النشاط",["اليوم","الحصة","الفصل"],av.map(function(r){return '<tr><td>'+h(r[1])+'</td><td>'+h(r[2])+'</td><td>'+h(r[0])+'</td></tr>'}));
  if(pl.length)out+=tb("حصص نشاط التحفيظ",["الأسبوع","التاريخ الهجري","اليوم","الحصة","الفصل","المادة","البرنامج"],pl.map(function(r){return '<tr><td>'+h(r[2])+'</td><td dir="ltr">'+h(r[1])+'</td><td>'+h(r[3])+'</td><td>'+h(r[4])+'</td><td>'+h(r[5])+'</td><td>'+h(r[6])+'</td><td>'+h(r[9]||"")+'</td></tr>'}));
  if(wt.length)out+=tb("انتظاري",["اليوم","الحصة","الترتيب"],wt);

  return out;
}

/* ---------- principal ---------- */
/* ---------- principal: WhatsApp message for a duty. Push is unreliable, so he can always send the details himself. He edits the text; his wording is kept as the template for next time (this device). */
var ORD=["الأولى","الثانية","الثالثة","الرابعة","الخامسة","السادسة","السابعة"],WA0="مرحبًا {الاسم}،\n{اليوم} الحصة {الحصة} عندك انتظار بفصل {الفصل}.\nاتمنى حضورك ولو عندك مشكله او ما تقدر اعطيني خبر. شكرًا لك وموفق.";
function waVals(d){var x=new Date(d.day+"T12:00").getDay();return {"{الاسم}":String(d.cover).split(" ")[0],"{اليوم}":d.day===iso()?"اليوم":"يوم "+(DAYS[x]||""),"{الحصة}":ORD[d.period-1]||d.period,"{الفصل}":d.cls||""}}
function waTpl(){try{return localStorage.getItem("portal_wa")||WA0}catch(e){return WA0}}
function waFill(d,t){var v=waVals(d);for(var k in v)t=t.split(k).join(v[k]);return t}
function waText(d){return waFill(d,waTpl())}
/* turn his edited message back into a template; a value he removed simply stops being a placeholder */
function waBack(d,t){var v=waVals(d);["{الاسم}","{الفصل}","{الحصة}","{اليوم}"].forEach(function(k){if(v[k])t=t.split(v[k]).join(k)});return t}
function waKeep(d,t){t=waBack(d,t);try{localStorage.setItem("portal_wa",t)}catch(e){}rpc("portal_wa_set",{p_code:me.code,p_text:t}).catch(function(){})}

/* teachers free at (day, period): no lesson then, not marked absent anywhere today, not already covering that period. Waiters first, then fewest lessons today. */
function freeAt(di,p,busy){var dd=duties.filter(function(d){return d.day===dutyDay()}),gone={},cov={},cnt={},les={},wr={};
  dd.forEach(function(d){if(d.absent)gone[d.absent]=1;if(d.period===p)cov[d.cover]=1;cnt[d.cover]=(cnt[d.cover]||0)+1});
  D.schedule.forEach(function(r){if(r[3]===di)les[r[2]]=(les[r[2]]||0)+1});
  [0,1,2].forEach(function(k){var n=D.wait[di+"|"+p+"|"+k];if(n)wr[n]=k+1});
  return teachers().filter(function(n){return !busy[n]&&!gone[n]&&!cov[n]}).map(function(n){return {n:n,w:wr[n]||0,k:les[n]||0,c:cnt[n]||0}})
   .sort(function(x,y){return (x.w||9)-(y.w||9)||x.k-y.k||x.c-y.c||x.n.localeCompare(y.n,"ar")})}
function vPrincipal(){
  if(!me||(me.role!=="principal"&&me.role!=="raid"))return vLogin();if(!D.schedule)return loading();
  var t=tIdx(),di=t<0?0:t,p=ui.pp,busy={},at={};D.schedule.forEach(function(r){if(r[3]===di&&r[4]===p){busy[r[2]]=r;at[r[0]]=r}});
  if(!busy[ui.pa])ui.pa="";var sug=[0,1,2].map(function(k){return D.wait[di+"|"+p+"|"+k]}).filter(Boolean);
  var out='<div class="row" style="justify-content:space-between"><h2>تكليف الانتظار</h2><button type="button" class="btn ghost sm" id="logout">خروج</button></div>'+
  '<p class="lead">'+(t<0?'اليوم إجازة، يُعرض جدول الأحد. ':'')+DAYS[di]+' · اختر الحصة.</p>'+
  '<p class="note">الإشعار يصل فقط لمن فعّل التنبيهات في جواله. المعلم يرى التكليف أيضًا عند فتح صفحته.</p>'+
  '<div class="row"><button type="button" class="btn ghost sm" data-go="schedule">جدول المدرسة</button><button type="button" class="btn ghost sm" data-go="waiting">منتظر اليوم</button></div>'+
  '<div class="seg" role="group" aria-label="الحصة">'+[1,2,3,4,5,6,7].map(function(x){return seg("pp",x,x)}).join("")+'</div>'+
  '<div class="card"><b>منتظرو الحصة '+p+' · '+hm(bell(p)[0])+'</b><div class="who" style="margin-top:8px">'+(sug.length?sug.map(function(n,k){return '<div><span>منتظر '+(k+1)+'</span><b>'+h(n)+'</b></div>'}).join(""):'<p class="note">لا يوجد منتظر مسجّل لهذه الحصة.</p>')+'</div></div>'+
  '<h2>معلمو الحصة '+p+'</h2><p class="lead">اضغط على المعلم الغائب لتكليف منتظر بدله.</p>'+
  '<div class="names">'+CLS.map(function(c){var r=at[c];return r?'<button type="button" class="nm'+(ui.pa===r[2]?" sel":"")+'" data-abs="'+h(r[2])+'"><small>'+h(c)+' · '+h(r[1])+'</small>'+h(r[2])+'</button>':'<div class="nm off"><small>'+h(c)+'</small>لا توجد حصة</div>'}).join("")+'</div>';
  if(ui.pa){var r=busy[ui.pa],F=freeAt(di,p,busy),ok={},row=function(f){return '<div><span><b>'+h(f.n)+'</b><small class="note" style="display:block">'+(f.w?'منتظر '+f.w+' · ':'')+'حصصه اليوم '+f.k+(f.c?' · انتظار اليوم '+f.c:'')+'</small></span><button type="button" class="btn sm" data-asg="'+h(f.n)+'">تكليف</button></div>'};
    F.forEach(function(f){ok[f.n]=f});var oth=F.filter(function(f){return !f.w});
    /* the three waiters come from the approved roster; others only on request */
    out+='<div class="card"><b>'+h(ui.pa)+'</b><p class="note">'+h(r[0])+' · '+h(r[1])+' · الحصة '+p+'</p>'+
    '<b style="display:block;margin-top:10px">المنتظرون</b><div class="who">'+(sug.length?sug.map(function(n,k){return ok[n]?row(ok[n]):'<div><span><b>'+h(n)+'</b><small class="note" style="display:block">منتظر '+(k+1)+' · غير متاح اليوم (غائب أو مكلَّف في هذه الحصة)</small></span></div>'}).join(""):'<p class="note">لا يوجد منتظر مسجّل لهذه الحصة.</p>')+'</div>'+
    /* optional: any other teacher free in this period (no lesson, not absent today, not already covering it); fewest lessons first */
    (oth.length?'<label for="other" class="note" style="display:block;margin-top:12px">اختياري</label><div class="row"><select id="other" style="flex:1" aria-label="معلمون آخرون متفرغون"><option value="">معلمون آخرون متفرغون ('+oth.length+')</option>'+oth.map(function(f){return '<option value="'+h(f.n)+'">'+h(f.n)+' · حصصه اليوم '+f.k+(f.c?' · انتظار '+f.c:'')+'</option>'}).join("")+'</select><button type="button" class="btn ghost sm" id="asgOther">تكليف</button></div>':'<p class="note" style="margin-top:10px">لا يوجد معلمون آخرون متفرغون في هذه الحصة.</p>')+'</div>'}
  var td=duties.filter(function(d){return d.day===dutyDay()});
  out+=(ui.pmsg?'<div class="msg" role="alert">'+h(ui.pmsg)+'</div>':'')+'<h2>'+(t<0?'تكليفات الأحد':'تكليفات اليوم')+'</h2><div class="nav">'+(td.length?td.map(function(d){return '<div class="item"><h3>الحصة '+d.period+' · '+h(d.cover)+'</h3><div class="meta"><span>'+h(d.cls||"")+(d.absent?' · بدل '+h(d.absent):'')+'</span></div><div class="chips">'+(d.id in sent?'<span class="chip '+(sent[d.id]?'on">أُرسل الإشعار':'no">لم يصل إشعار، أبلغه مباشرة')+'</span>':'')+'<button type="button" class="chip on" data-wa="'+d.id+'">رسالة واتساب</button><button type="button" class="chip no" data-unasg="'+d.id+'">إلغاء</button></div>'+(String(ui.wa)===String(d.id)?'<label for="waT" class="note">عدّل الرسالة إن أردت. صياغتك تُحفظ للمرة القادمة.</label><textarea id="waT" rows="5">'+h(waText(d))+'</textarea><div class="row"><button type="button" class="btn" id="waGo">إرسال بالواتساب</button><button type="button" class="btn ghost" id="waAi">رتّبها بالمساعد</button></div><p class="note" id="waM"></p>':'')+'</div>'}).join(""):'<p class="note">لم يُكلَّف أحد بعد.</p>')+'</div>';
  return out;
}
function assign(n){var t=tIdx(),di=t<0?0:t,r=null;D.schedule.forEach(function(x){if(x[3]===di&&x[4]===ui.pp&&x[2]===ui.pa)r=x});
  var bad=function(){ui.pmsg="تعذّر حفظ التكليف، حاول مرة أخرى.";render()};ui.pmsg="";
  rpc("portal_assign",{p_code:me.code,p_day:dutyDay(),p_period:ui.pp,p_absent:ui.pa,p_cover:n,p_cls:r?r[0]:""}).then(function(id){if(!id)return bad();ui.pa="";refresh(true);pushSend(n,dutyMsg({day:dutyDay(),period:ui.pp,cls:r?r[0]:"",absent:ui.pa}),id)}).catch(bad)}
function pushSend(n,m,id){fetch(SB+"/functions/v1/portal-push",{method:"POST",headers:{apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"application/json"},body:JSON.stringify({code:me.code,name:n,title:m.title,body:m.body})}).then(function(r){return r.json()}).then(function(j){sent[id]=j&&j.sent>0?1:0},function(){sent[id]=0}).then(function(){if(tab==="principal")render()})}
function refresh(force){if(!me)return;rpc("portal_duties",{p_code:me.code}).then(function(r){if(!r)return;var n=myName(),nw=r.filter(function(d){return !seen[d.id]&&d.cover===n&&d.day===dutyDay()});
  r.forEach(function(d){seen[d.id]=1});var ch=JSON.stringify(r)!==JSON.stringify(duties);duties=r;
  if(nw.length&&"Notification" in window&&Notification.permission==="granted"&&navigator.serviceWorker)navigator.serviceWorker.ready.then(function(g){var m=dutyMsg(nw[0]);g.showNotification(m.title,{body:m.body,icon:"icon-192.png",badge:"icon-192.png",tag:"duty-"+nw[0].id,dir:"rtl",lang:"ar",data:{url:"./#me"}})}).catch(function(){});
  if((ch||force)&&(tab==="me"||tab==="principal"))render()}).catch(function(){})}
setInterval(function(){if(document.visibilityState!=="visible")return;refresh();if(tab==="me")render()},60000);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")refresh()});
function enableNotif(){Notification.requestPermission().then(function(){render();ensureSub()})}
/* runs on every login too, so a lost or expired subscription repairs itself */
function ensureSub(){if(!me||!("Notification" in window)||Notification.permission!=="granted"||!navigator.serviceWorker||!VAPID)return;
  navigator.serviceWorker.ready.then(function(g){return g.pushManager.getSubscription().then(function(s0){if(s0)return s0;var raw=atob(VAPID.replace(/-/g,"+").replace(/_/g,"/")),k=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)k[i]=raw.charCodeAt(i);
    return g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k})})}).then(function(s){return rpc("portal_sub",{p_code:me.code,p_sub:Object.assign(s.toJSON(),{who:myName()})})}).catch(function(){})}

/* ---------- activities, photos, reports ---------- */
function act(id){return S.acts.filter(function(a){return String(a.id)===String(id)})[0]}
function photos(id){if(P[id])return;P[id]="…";rpc("portal_photos_get",{p_code:me?me.code:null,p_act:String(id)}).then(function(r){P[id]=r||[];if(tab==="achievements")render()}).catch(function(){P[id]=[]})}
function thumbs(a){photos(a.id);var ph=P[a.id];if(!ph||ph==="…")return a.n?'<div class="msg">جارٍ تحميل الصور…</div>':'';
  return ph.length?'<div class="ph">'+ph.map(function(x){return '<figure><img src="'+h(x.img)+'" alt="صورة من '+h(a.t)+'" loading="lazy">'+(edit?'<button type="button" class="chip no" data-pdelx="'+a.id+'|'+x.id+'">حذف</button>':'')+'</figure>'}).join("")+'</div>':''}
function repCard(a){var r=a.rep||{};if(!r.goals&&!r.method)return "";
  return '<details class="rcard"><summary>تفاصيل النشاط</summary>'+(r.target||r.when||r.dur?'<div class="meta">'+(r.target?'<span><b>الفئة المستهدفة:</b> '+h(r.target)+'</span>':'')+(r.when?'<span><b>التاريخ:</b> '+h(r.when)+'</span>':'')+(r.dur?'<span><b>المدة:</b> '+h(r.dur)+'</span>':'')+'</div>':'')+
  (r.goals?'<b>الأهداف</b><ol>'+lines(r.goals).map(function(x){return '<li>'+h(x)+'</li>'}).join("")+'</ol>':'')+
  (r.method?'<b>طريقة التنفيذ</b><ol>'+lines(r.method).map(function(x){var i=x.indexOf(":");return '<li>'+(i>0?'<b>'+h(x.slice(0,i+1))+'</b>'+h(x.slice(i+1)):h(x))+'</li>'}).join("")+'</ol>':'')+'</details>'}
function vActs(){
  var M=mine(),list=M.filter(function(a){return me||a.pub}).slice().reverse();
  if(ui.rep&&edit&&act(ui.rep))return vRep(act(ui.rep));
  var out='<div class="row" style="justify-content:space-between"><h2>الأنشطة والمبادرات</h2>'+editBtn()+'</div><p class="lead">'+SCH[ui.typ]+'</p>';
  if(edit){var todo=M.filter(function(a){return !(a.rep&&(a.rep.done||a.rep.hide))});
    if(todo.length)out+='<div class="alert" style="gap:8px"><b>تقارير لم تُنجز ('+todo.length+')</b>'+todo.map(function(a){return '<div class="row" style="justify-content:space-between"><span>'+h(a.t)+'</span><span class="row"><button type="button" class="btn sm" data-rep="'+a.id+'">اكتب التقرير</button><button type="button" class="chip" data-rhide="'+a.id+'">إخفاء نهائيًا</button></span></div>'}).join("")+'</div>';
    var dn=M.filter(function(a){return a.rep&&a.rep.done}).length;
    out+='<div class="grid"><div class="card stat"><b>'+M.length+'</b><span>نشاط</span></div><div class="card stat"><b>'+dn+'</b><span>تقرير منجز</span></div><div class="card stat"><b>'+M.reduce(function(n,a){return n+(a.n||0)},0)+'</b><span>صورة</span></div></div>'+(M.length?'<button type="button" class="btn ghost" id="prtLog">طباعة سجل الأنشطة</button>':'');
    out+='<form class="card" id="actf" style="display:grid;gap:8px"><b>نشاط جديد</b><select class="full" id="ak" aria-label="النوع">'+KIND.map(function(k){return '<option>'+k+'</option>'}).join("")+'</select><input type="text" id="at" placeholder="عنوان النشاط" required maxlength="120"><input type="text" id="ad" placeholder="التاريخ، مثل 1448/5/10" maxlength="40" inputmode="numeric"><button class="btn" type="submit">إضافة</button></form>'+
    '<form class="card" id="parf" style="display:grid;gap:8px"><b>الشراكات المجتمعية</b><div class="chips">'+S.partners.map(function(p,i){return '<button type="button" class="chip on" data-pdel="'+i+'">'+h(p)+' ×</button>'}).join("")+'</div><div class="row"><input type="text" id="pn" placeholder="اسم الجهة" maxlength="80" style="flex:1"><button class="btn ghost" type="submit">إضافة</button></div></form>'}
  out+='<div class="nav">'+(list.length?list.map(function(a){var cl=a.cls||[];
    return '<div class="item"><div class="chips"><span class="chip on">'+h(a.k)+'</span>'+(a.d?'<span class="chip">'+h(a.d)+'</span>':'')+(edit&&!(a.rep&&(a.rep.done||a.rep.hide))?'<span class="chip no">التقرير لم يُنجز</span>':'')+(a.rep&&a.rep.done?'<span class="chip on">له تقرير</span>':'')+'</div><h3>'+h(a.t)+'</h3>'+
    (edit?'<div class="chips">'+myCls().map(function(c){return '<button type="button" class="chip'+(cl.indexOf(c)>=0?" on":"")+'" data-acl="'+a.id+'|'+c+'">'+c+'</button>'}).join("")+'</div><div class="chips"><button type="button" class="chip" data-aall="'+a.id+'|'+(ui.typ==="t"?"ت":"عام")+'">كل الفصول</button><label class="ck"><input type="checkbox" data-apub="'+a.id+'"'+(a.pub?" checked":"")+'> يظهر للزوار</label></div>':
      (cl.length?'<div class="meta"><span>'+(cl.length>=5?"جميع الفصول":cl.map(h).join("، "))+'</span></div>':''))+
    repCard(a)+thumbs(a)+
    (edit?'<div class="row"><label class="btn sm">إضافة صور<input type="file" accept="image/*" multiple hidden data-up="'+a.id+'"></label><button type="button" class="btn ghost sm" data-paste="'+a.id+'">لصق صورة</button><button type="button" class="btn ghost sm" data-rep="'+a.id+'">التقرير</button><button type="button" class="chip no" data-adel="'+a.id+'">حذف النشاط</button></div><p class="note" id="um'+a.id+'"></p>':'')+'</div>'}).join(""):'<div class="msg">'+(edit?'أضف أول نشاط من النموذج أعلاه.':'ستُعرض هنا أنشطة المدرسة عند توثيقها.')+'</div>')+'</div>';
  return out;
}
function shrink(file){return new Promise(function(ok,no){var im=new Image(),u=URL.createObjectURL(file);im.onload=function(){var s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  var q=.72,d;do{d=c.toDataURL("image/jpeg",q);q-=.15}while(d.length>580000&&q>.2);/* server rejects >600000 chars */ok(d)};im.onerror=no;im.src=u})}
var lastImg="";
function upload(id,files){var a=act(id),m=document.getElementById("um"+id),i=0;if(!a||!files.length)return;
  (function next(){if(i>=files.length){ui.pasteTo="";if(m)m.textContent="";delete P[id];touch();save();render();return}if(m)m.textContent="جارٍ رفع الصورة "+(i+1)+" من "+files.length+"…";
    shrink(files[i]).then(function(d){lastImg=d;return rpc("portal_photo_add",{p_code:me.code,p_act:String(id),p_img:d})}).then(function(r){if(!r)throw 0;a.n=(a.n||0)+1;(function(pid2,img){photoUp(a,pid2,img).catch(function(){(a.upx=a.upx||[]).push(pid2)})})(r,lastImg);i++;next()}).catch(function(){if(i){delete P[id];touch();save();render();m=document.getElementById("um"+id)}if(m)m.textContent="تعذّر رفع الصورة "+(i+1)+" من "+files.length+".";})})()}
function pasteImg(id){var m=document.getElementById("um"+id);if(!navigator.clipboard||!navigator.clipboard.read){if(m)m.textContent="المتصفح لا يدعم اللصق المباشر. اضغط مطولًا والصق، أو استخدم «إضافة صور».";ui.pasteTo=id;return}
  navigator.clipboard.read().then(function(items){var jobs=[];items.forEach(function(it){it.types.forEach(function(t){if(t.indexOf("image/")===0)jobs.push(it.getType(t))})});if(!jobs.length){if(m)m.textContent="لا توجد صورة في الحافظة.";return}
    return Promise.all(jobs).then(function(b){upload(id,b)})}).catch(function(){if(m)m.textContent="لم يُسمح بقراءة الحافظة.";ui.pasteTo=id})}
document.addEventListener("paste",function(e){if(!edit||!ui.pasteTo||!e.clipboardData)return;var f=[];for(var i=0;i<e.clipboardData.files.length;i++)if(e.clipboardData.files[i].type.indexOf("image/")===0)f.push(e.clipboardData.files[i]);if(f.length){e.preventDefault();upload(ui.pasteTo,f)}});
/* ---------- cloud copies in the school's Google Drive (edge function portal-drive). Raid only. A failed upload never blocks the work itself. */
var dq=Promise.resolve();
function drive(kind,body){body.code=me.code;body.kind=kind;var p=dq.then(function(){return fetch(SB+"/functions/v1/portal-drive",{method:"POST",headers:{apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"application/json"},body:JSON.stringify(body)})}).then(function(r){return r.json()}).then(function(j){if(!j||!j.ok)throw j;return j});dq=p.catch(function(){});return p}
function dfolder(a){return (a.d?String(a.d).replace(/\//g,"-")+" - ":"")+a.t}
function b64(u){var s="";for(var i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
/* a PDF whose pages are one JPEG each (identical to the print, Arabic always right; text is not selectable) */
function pdfOf(pp){var parts=[],off=[],len=0,E=new TextEncoder(),put=function(x){x=typeof x==="string"?E.encode(x):x;parts.push(x);len+=x.length},obj=function(n,b){off[n]=len;put(n+" 0 obj\n"+b+"\nendobj\n")},n=pp.length,kids=[],i;
  put("%PDF-1.4\n");for(i=0;i<n;i++)kids.push((3+i*3)+" 0 R");obj(1,"<</Type/Catalog/Pages 2 0 R>>");obj(2,"<</Type/Pages/Count "+n+"/Kids["+kids.join(" ")+"]>>");
  pp.forEach(function(j,k){var pg=3+k*3,c="q 595.28 0 0 841.89 0 0 cm /Im0 Do Q";obj(pg,"<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</Im0 "+(pg+1)+" 0 R>>>>/Contents "+(pg+2)+" 0 R>>");
    off[pg+1]=len;put((pg+1)+" 0 obj\n<</Type/XObject/Subtype/Image/Width "+j.w+"/Height "+j.h+"/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length "+j.d.length+">>\nstream\n");put(j.d);put("\nendstream\nendobj\n");
    obj(pg+2,"<</Length "+c.length+">>\nstream\n"+c+"\nendstream")});
  var x=len,tot=3+n*3;put("xref\n0 "+tot+"\n0000000000 65535 f \n");for(i=1;i<tot;i++)put(("0000000000"+off[i]).slice(-10)+" 00000 n \n");put("trailer\n<</Size "+tot+"/Root 1 0 R>>\nstartxref\n"+x+"\n%%EOF");
  var out=new Uint8Array(len),p=0;parts.forEach(function(q){out.set(q,p);p+=q.length});return out}
/* draws the same markup the print uses, in an off-screen A4 box (#pdfbox carries the print rules, see build.py), one page per .rp, shrunk to fit if long */
function repPdf(a){var box=document.getElementById("pdfbox");box.innerHTML=repHtml(a);
  return Promise.all([].map.call(box.querySelectorAll("img"),function(im){return im.complete?0:new Promise(function(ok){im.onload=im.onerror=ok})}).concat([]))
  .then(function(){return Promise.all([].map.call(box.querySelectorAll(".rp"),function(sec){return html2canvas(sec,{scale:2,backgroundColor:"#fff",logging:false}).then(function(c){
    var W=1588,H=2246,o=document.createElement("canvas"),k=Math.min(W/c.width,H/c.height),x=o.getContext("2d");o.width=W;o.height=H;x.fillStyle="#fff";x.fillRect(0,0,W,H);x.drawImage(c,(W-c.width*k)/2,0,c.width*k,c.height*k);
    var d=atob(o.toDataURL("image/jpeg",.85).split(",")[1]),u=new Uint8Array(d.length);for(var i=0;i<d.length;i++)u[i]=d.charCodeAt(i);return {d:u,w:W,h:H}})}))})
  .then(function(pp){box.innerHTML="";return pdfOf(pp)},function(e){box.innerHTML="";throw e})}
/* on approval: rep.up = "…" uploading, 1 saved, 0 failed (retry button). Approving again replaces the file. */
function repUp(a){var r=a.rep||(a.rep={});r.up="…";render();repPdf(a).then(function(pdf){return drive("report",{school:SCH[sch(a)],folder:dfolder(a),b64:b64(pdf)})}).then(function(){r.up=1},function(){r.up=0}).then(function(){touch();render()})}
function photoUp(a,id,img){return drive("photo",{school:SCH[sch(a)],folder:dfolder(a),name:id+".jpg",b64:String(img).split(",")[1]})}
/* after each save: photos whose Drive copy failed are tried again, and once a week the state goes to Drive as JSON */
afterSave=function(){if(!can)return;S.acts.forEach(function(a){if(!(a.upx||[]).length)return;rpc("portal_photos_get",{p_code:me.code,p_act:String(a.id)}).then(function(ph){(ph||[]).forEach(function(x){if(a.upx.indexOf(x.id)<0)return;photoUp(a,x.id,x.img).then(function(){a.upx.splice(a.upx.indexOf(x.id),1);touch()},function(){})})}).catch(function(){})});
  var d=today(),last="";try{last=localStorage.getItem("portal_bk")||""}catch(e){}
  /* shortcut: the weekly mark is per device, two devices may each send one in a week (harmless, same file name per day) */
  if(!last||new Date(d)-new Date(last)>=7*864e5)drive("backup",{}).then(function(){try{localStorage.setItem("portal_bk",d)}catch(e){}},function(){})};
afterExport=function(name,blob){if(!can)return;var n=name.replace(".xlsx",(ui.typ==="t"?" (تحفيظ)":"")+".xlsx");blob.arrayBuffer().then(function(b){return drive("register",{school:SCH[ui.typ||"g"],name:n,b64:b64(new Uint8Array(b))})}).then(function(){var m=document.getElementById("xmsg");if(m)m.textContent="تم تجهيز الملف، وحُفظت نسخة في التخزين."},function(){})};
/* ---------- backups (raid): list, restore with confirm; restoring keeps the current state first, so it can be undone */
function vBackups(){
  if(!can)return vLogin();if(!ui.bk){ui.bk="…";rpc("portal_backups",{p_code:me.code}).then(function(r){ui.bk=r||[];render()}).catch(function(){ui.bk=[];ui.bkm="تعذّر تحميل النسخ.";render()})}
  var L=ui.bk==="…"?null:ui.bk;
  return '<div class="row" style="justify-content:space-between"><h2>النسخ الاحتياطية</h2><button type="button" class="btn ghost sm" data-go="tools">رجوع</button></div><p class="lead">تُحفظ نسخة من البيانات قبل كل حفظ. الاسترجاع يحفظ الوضع الحالي كنسخة أولًا، فيمكن التراجع عنه.</p>'+(ui.bkm?'<div class="msg" role="alert">'+h(ui.bkm)+'</div>':'')+
  (!L?loading():L.length?'<div class="nav">'+L.map(function(b){return '<div class="item"><h3 dir="ltr" style="text-align:right">'+h(b.at)+'</h3><div class="meta"><span>'+b.acts+' نشاط · '+b.progs+' برنامج في السجل · نسخة رقم '+h(b.rev)+'</span></div><div class="chips"><button type="button" class="chip no" data-bkr="'+b.id+'">استرجاع</button></div></div>'}).join("")+'</div>':'<div class="msg">لا توجد نسخ بعد. تبدأ مع أول حفظ.</div>');
}
/* ---------- AI helper (edge function portal-ai). Only on a button press. It fills text fields and nothing else; raid reviews, then approves. */
ui.chat={};ui.aib=false;ui.aim="";
var AIF={target:"الفئة المستهدفة",goals:"الأهداف",method:"طريقة التنفيذ",caps:"تعليقات الصور"};
function ai(kind,body){body.code=me.code;body.kind=kind;return fetch(SB+"/functions/v1/portal-ai",{method:"POST",headers:{apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"application/json"},body:JSON.stringify(body)}).then(function(r){return r.json()})}
/* j missing = the request itself failed (no internet); error "ai" = both providers failed, which only whoever runs the portal can fix */
function aiFail(j){return !j?"تعذّر الاتصال. تحقق من الإنترنت ثم حاول.":j.error==="limit"?"بلغ المساعد حدّه اليومي. أكمل يدويًا أو حاول غدًا.":"المساعد متوقف حاليًا. تواصل مع مسؤول البوابة لإصلاحه، وأكمل يدويًا إلى ذلك الحين."}
function aiBy(j){return j&&j.by?" أجاب: "+j.by+(j.by==="DeepSeek"?"":" (الاحتياطي)")+".":""}
function aiRep(a,q){var r=a.rep||(a.rep={}),log=ui.chat[a.id]||(ui.chat[a.id]=[]);if(ui.aib)return;if(q)log.push({me:1,t:q});ui.aib=true;ui.aim="";render();
  ai(q?"edit":"report",{act:{k:a.k,t:a.t,d:a.d||"",cls:a.cls||[],school:SCH[sch(a)]},fields:{target:r.target||"",goals:r.goals||"",method:r.method||"",caps:r.caps||""},ask:q||""})
  .then(function(j){ui.aib=false;var got=[];if(j&&j.ok&&j.fields)for(var k in AIF)if(typeof j.fields[k]==="string"&&j.fields[k]){r[k]=j.fields[k];got.push(AIF[k])}
    if(got.length){touch();log.push({t:(q?"عدّلت: ":"كتبت: ")+got.join("، ")+". راجع ثم اعتمد."+aiBy(j)})}else ui.aim=aiFail(j);render()})
  .catch(function(){ui.aib=false;ui.aim=aiFail();render()})}
function kinds(a){var c=a.cls||[],g=c.some(function(x){return / عام$/.test(x)}),t=c.some(function(x){return / ت$/.test(x)});return {g:g||!t,t:t}}
function prompt(a){var kt=sch(a)==="t",k={t:kt,g:!kt};return "أنت مساعد لرائد النشاط الطلابي في مدرسة ابتدائية سعودية"+(k.t?(k.g?" فيها فصول تعليم عام وفصول تحفيظ قرآن":" لتحفيظ القرآن الكريم"):"")+".\nاكتب محتوى تقرير نشاط طلابي بالعربية الفصحى المبسطة.\n\nبيانات النشاط:\n- النوع: "+a.k+"\n- العنوان: "+a.t+"\n- التاريخ: "+(a.d||"غير محدد")+"\n- الفصول: "+((a.cls||[]).length?(a.cls.length>=5?"جميع الفصول":a.cls.join("، ")):"جميع طلاب المدرسة")+"\n\nالمطلوب بهذا الترتيب وبدون مقدمات:\n1) الأهداف: من 4 إلى 6 أهداف مرقمة، كل هدف سطر واحد يبدأ بمصدر (تعزيز، تنمية، غرس...).\n2) طريقة التنفيذ: من 3 إلى 4 خطوات مرقمة، كل خطوة تبدأ بعنوان قصير ثم نقطتان ثم جملة واحدة.\n3) ثلاثة تعليقات قصيرة للصور (كلمتان لكل تعليق).\n\nلا تذكر أسماء طلاب، ولا تضف معلومات لم ترد في البيانات."}
var TPL={"مبادرة":["تعزيز القيم الإيجابية لدى الطلاب\nتنمية روح المبادرة والمسؤولية\nإشراك الطلاب في خدمة مدرستهم ومجتمعهم\nاكتشاف مواهب الطلاب وتنميتها","التهيئة: التعريف بالمبادرة وأهدافها في الإذاعة الصباحية\nالتنفيذ: مشاركة الطلاب في فعاليات المبادرة داخل الفصول والساحة\nالتوثيق: تصوير الفعاليات وتكريم المشاركين"],
"إذاعة مدرسية":["تنمية مهارات الإلقاء والتحدث أمام الجمهور\nغرس القيم الإسلامية والوطنية\nتعزيز الثقة بالنفس لدى الطلاب\nإثراء المعلومات العامة","الإعداد: اختيار الفقرات وتدريب الطلاب المشاركين\nالتقديم: عرض الفقرات في الطابور الصباحي\nالتقويم: ملاحظات المعلم المشرف وتحفيز المشاركين"],
"عمل تطوعي":["غرس حب العمل التطوعي في نفوس الطلاب\nتنمية الشعور بالمسؤولية تجاه المدرسة والمجتمع\nتعزيز العمل بروح الفريق\nاستثمار أوقات الطلاب فيما ينفع","التهيئة: توضيح فكرة العمل وتوزيع المهام\nالتنفيذ: قيام الطلاب بالعمل التطوعي تحت إشراف المعلم\nالختام: شكر المشاركين وتوثيق العمل"],
"زيارة أو رحلة":["ربط التعلم بالواقع خارج الفصل\nتعريف الطلاب بمعالم وطنهم وتراثه\nتنمية آداب الزيارة والانضباط\nإدخال السرور على الطلاب","الإعداد: أخذ موافقات أولياء الأمور وتجهيز وسيلة النقل\nالزيارة: جولة تعريفية بإشراف المعلمين\nبعد الزيارة: حوار مع الطلاب حول ما شاهدوه"]};
function vRep(a){var r=a.rep||(a.rep={}),ph=P[a.id];photos(a.id);
  return '<div class="row" style="justify-content:space-between"><h2>تقرير النشاط</h2><button type="button" class="btn ghost sm" id="repBack">رجوع</button></div><p class="lead">'+h(a.t)+'</p>'+
  '<div class="card" style="display:grid;gap:8px"><b>1. المساعد</b><p class="note">يكتب الفئة المستهدفة والأهداف وطريقة التنفيذ وتعليقات الصور من بيانات النشاط. التاريخ والأسماء والصور منك أنت.</p><button type="button" class="btn" id="aiWrite"'+(ui.aib?' disabled':'')+'>'+(ui.aib?'جارٍ الكتابة…':'اكتب التقرير')+'</button>'+(ui.chat[a.id]||[]).map(function(m){return '<div class="msg'+(m.me?' mine':'')+'">'+h(m.t)+'</div>'}).join("")+
   '<div class="row"><input type="text" id="aiAsk" placeholder="اطلب تعديلًا، مثل: قصّر الأهداف" maxlength="300" style="flex:1" aria-label="طلب تعديل"><button type="button" class="btn ghost" id="aiSend"'+(ui.aib?' disabled':'')+'>إرسال</button></div>'+(ui.aim?'<p class="note" role="alert">'+h(ui.aim)+'</p>':'')+'</div>'+
  '<div class="card" style="display:grid;gap:8px"><b>أو جهّز النص يدويًا</b><p class="note">انسخ الطلب والصقه في أي مساعد ذكي ثم الصق الناتج في الخانات'+(TPL[a.k]?'، أو ابدأ من قالب جاهز وعدّله.':'.')+'</p><div class="row"><button type="button" class="btn ghost" id="cpy">نسخ الطلب</button>'+(TPL[a.k]?'<button type="button" class="btn ghost" id="tplFill">قالب جاهز</button>':'')+'</div><p class="note" id="cpm"></p></div>'+
  '<div class="card" style="display:grid;gap:8px"><b>2. بيانات التقرير</b>'+
   fld("rt","الفئة المستهدفة",r.target||"جميع طلاب المدرسة")+fld("rw","تاريخ التنفيذ",r.when||a.d||"")+fld("rd","مدة التنفيذ (اختياري)",r.dur||"")+fld("rs","مشرف النشاط (المسمى والاسم)",r.sup||"")+
   '<label for="rg">الأهداف (كل هدف في سطر)</label><textarea id="rg" data-rf="goals" rows="6">'+h(r.goals||"")+'</textarea>'+
   '<label for="rm">طريقة التنفيذ (كل خطوة في سطر)</label><textarea id="rm" data-rf="method" rows="5">'+h(r.method||"")+'</textarea>'+
   fld("rc","تعليقات الصور الثلاث (افصل بينها بفاصلة)",r.caps||"")+'</div>'+
  '<div class="card" style="display:grid;gap:8px"><b>3. الشواهد</b><p class="note">'+(ph&&ph!=="…"&&ph.length?"اختر حتى ثلاث صور. إن لم تختر تُستخدم أول ثلاث.":"لا توجد صور لهذا النشاط بعد.")+'</p>'+(ph&&ph!=="…"&&ph.length?'<div class="ph">'+ph.map(function(x){var on=(r.ph||[]).indexOf(x.id)>=0;return '<button type="button" class="pick3'+(on?" on":"")+'" data-ev3="'+x.id+'" aria-pressed="'+on+'"><img src="'+h(x.img)+'" alt="صورة شاهد"></button>'}).join("")+'</div>':'')+'</div>'+
  '<div class="card" style="display:grid;gap:8px"><b>4. الطباعة</b><p class="note">يُطبع بترويسة مدرسة النشاط.</p><div class="row"><button type="button" class="btn" id="prt">طباعة / حفظ PDF</button><label class="ck"><input type="checkbox" id="rdone"'+(r.done?" checked":"")+'> اعتماد التقرير</label></div>'+(r.up==="…"?'<p class="note">جارٍ حفظ نسخة في التخزين…</p>':r.up===1?'<p class="note">نسخة PDF محفوظة في التخزين.</p>':r.up===0?'<div class="row"><span class="chip no">لم يُرفع إلى التخزين</span><button type="button" class="btn ghost sm" id="repRetry">إعادة المحاولة</button></div>':'')+'</div>';
}
function fld(id,l,v){return '<label for="'+id+'">'+l+'</label><input type="text" id="'+id+'" data-rf="'+({rt:"target",rw:"when",rd:"dur",rs:"sup",rc:"caps"})[id]+'" value="'+h(v)+'">'}
function lines(t){return String(t||"").split("\n").map(function(x){return x.trim().replace(/^[0-9٠-٩]+\s*[-.)ـ]\s*/,"")}).filter(Boolean)}
function printLog(){var el=document.getElementById("print");
  el.innerHTML='<section class="rp"><header><div><b>المملكة العربية السعودية</b><b>وزارة التعليم</b><b>{{department}}</b><b>'+HDR[ui.typ||"g"]+'</b></div><img src="logo.png" alt=""><div><b>النشاط الطلابي</b><b>العام الدراسي 1448هـ</b><b>الفصل الدراسي الأول</b></div></header><h1>سجل الأنشطة المنفذة</h1><table class="lg"><tr><th>م</th><th>النشاط</th><th>النوع</th><th>التاريخ</th><th>الفصول</th><th>الصور</th><th>التقرير</th></tr>'+
  mine().map(function(a,i){var c=a.cls||[];return '<tr><td>'+(i+1)+'</td><td>'+h(a.t)+'</td><td>'+h(a.k)+'</td><td>'+h(a.d||"")+'</td><td>'+(c.length>=5||!c.length?"جميع الفصول":c.map(h).join("، "))+'</td><td>'+(a.n||0)+'</td><td>'+(a.rep&&a.rep.done?"منجز":"")+'</td></tr>'}).join("")+
  '</table><footer><div><b>رائد النشاط</b><span>{{coordinator}}</span></div><div><b>مدير المدرسة</b><span>{{principal}}</span></div></footer></section>';window.print()}
function repHtml(a){var r=a.rep||{},k=kinds(a),all=(P[a.id]&&P[a.id]!=="…"?P[a.id]:[]),sel=all.filter(function(x){return (r.ph||[]).indexOf(x.id)>=0}),ph=(sel.length?sel:all).slice(0,3),caps=String(r.caps||"").split(/[،,]/).map(function(x){return x.trim()});
  function page(school){var sup=String(r.sup||"").split(/\s{2,}|\s[-–]\s/);
    return '<section class="rp"><header><div><b>المملكة العربية السعودية</b><b>وزارة التعليم</b><b>{{department}}</b><b>'+school+'</b></div><img src="logo.png" alt=""><div><b>النشاط الطلابي</b><b>العام الدراسي 1448هـ</b><b>الفصل الدراسي الأول</b></div></header>'+
    '<h1>التقرير</h1><h2>'+h(a.t)+'</h2><table><tr><th>الفئة المستهدفة</th><td>'+h(r.target||"جميع طلاب المدرسة")+'</td><th>الجهة المنفذة</th><td>النشاط الطلابي</td></tr><tr><th>'+(r.dur?"مدة التنفيذ":"تاريخ التنفيذ")+'</th><td'+(r.dur?"":' colspan="3"')+'>'+h(r.dur||r.when||a.d||"")+'</td>'+(r.dur?'<th>التاريخ</th><td>'+h(r.when||a.d||"")+'</td>':'')+'</tr></table>'+
    '<h3>الأهداف:</h3><ol>'+lines(r.goals).map(function(x){return '<li>'+h(x)+'</li>'}).join("")+'</ol><h3>طريقة التنفيذ:</h3><ol>'+lines(r.method).map(function(x){var i=x.indexOf(":");return '<li>'+(i>0?'<b>'+h(x.slice(0,i+1))+'</b>'+h(x.slice(i+1)):h(x))+'</li>'}).join("")+'</ol>'+
    (ph.length?'<h3>الشواهد:</h3>':'')+'<div class="ev">'+ph.map(function(x,i){return '<figure><img src="'+h(x.img)+'" alt=""><figcaption>'+h(caps[i]||"")+'</figcaption></figure>'}).join("")+'</div>'+
    '<footer><div><b>رائد النشاط</b><span>{{coordinator}}</span></div><div><b>'+h(sup.length>1?sup[0].trim():"مشرف النشاط")+'</b><span>'+h(sup.length>1?sup.slice(1).join(" ").trim():(r.sup||""))+'</span></div><div><b>مدير المدرسة</b><span>{{principal}}</span></div></footer></section>'}
  return page(HDR[sch(a)])}
function printRep(a){var el=document.getElementById("print");el.innerHTML=repHtml(a);
  var imgs=el.querySelectorAll("img"),n=imgs.length,done=function(){if(--n<=0)window.print()};if(!n)window.print();for(var i=0;i<imgs.length;i++){if(imgs[i].complete)done();else{imgs[i].onload=done;imgs[i].onerror=done}}}

/* ---------- home ---------- */
function vHome(){
  if(!ui.typ)return vChoose();
  var K=rks(),M=mine(),regs=progsDone(K[0])+progsDone(K[1])+(ui.typ==="t"?planExtra():0),PS=ui.typ==="t"&&PP?planStats():null,done=compCount("y"),pa=0,r,k,pubActs=M.filter(function(a){return a.pub}).length;
  K.forEach(function(g){for(r in S.reg[g])for(k in S.reg[g][r])pa+=S.reg[g][r][k].p||0});
  var st=[[regs,"برنامج نشاط منفّذ"],[pa,"مشاركة لأولياء الأمور"],[done,"مسابقة منفّذة"],[PS?PS.d:0,"حصة نشاط منفّذة من "+(PS?PS.n:0)],[me?M.length:pubActs,"نشاط موثّق"],[S.partners.length,"شراكة مجتمعية"],[K.reduce(function(n,g){return n+((S.tot[g]||{}).st||0)},0),"طالبًا مستفيدًا"]].filter(function(x){return x[0]>0});
  var lead=st.shift();
  return '<section class="hero"><img class="hlogo" src="logo.png" alt="شعار المدرسة"><div class="hero-in"><p class="tag">توثيق · إنجاز · أثر</p><h2>{{portal}}</h2><p>'+SCH[ui.typ]+'</p><p class="term">الفصل الدراسي الأول 1448هـ</p></div>'+
  (lead?'<div class="lead-stat"><b data-n="'+lead[0]+'">'+lead[0]+'</b><span>'+h(lead[1])+'</span></div>':'')+'</section>'+
  (me?'<button type="button" class="hello" data-go="'+rolePage()+'"><span>مرحبًا</span><b>'+h(me.role==="raid"?"رائد النشاط":me.role==="principal"?"مدير المدرسة":me.name)+'</b><small>'+(me.role==="principal"?"تكليف الانتظار":me.role==="raid"?"أدوات رائد النشاط":"جدولي اليوم")+' ←</small></button>':
      '<button type="button" class="btn big" data-go="login">دخول المنسوبين</button>')+
  '<div class="grid">'+st.map(function(x){return '<div class="card stat"><b data-n="'+x[0]+'">'+x[0]+'</b><span>'+h(x[1])+'</span></div>'}).join("")+'</div>'+
  '<h2>الأقسام</h2><div class="tiles">'+
   tile("register","سجل رائد النشاط",regs?regs+" برنامجًا منفّذًا":"البرامج المنفّذة")+tile("competitions","المسابقات 1448","39 مسابقة في 5 مجالات")+
   (showLog()?tile("achievements","الأنشطة والمبادرات",M.length?"صور وتقارير":"أضف أول نشاط"):"")+
  '</div>'+(S.partners.length?'<div class="card"><b>الشراكات المجتمعية</b><div class="chips" style="margin-top:8px">'+S.partners.map(function(p){return '<span class="chip on">'+h(p)+'</span>'}).join("")+'</div></div>':'')+
  '<p class="note">رائد النشاط: {{coordinator}}'+(S.upd?' · آخر تحديث '+h(S.upd):'')+'</p>'+(me?'<button type="button" class="btn ghost sm" id="logout">خروج</button>':'');
}
function countUp(){if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;var els=document.querySelectorAll("[data-n]"),t0=performance.now();
  (function f(t){var k=Math.min(1,(t-t0)/700),e=1-Math.pow(1-k,3);for(var i=0;i<els.length;i++)els[i].textContent=Math.round(+els[i].dataset.n*e);if(k<1)requestAnimationFrame(f)})(t0)}

/* ---------- raid tools ---------- */
function vTools(){
  if(!me)return vLogin();
  return '<div class="row" style="justify-content:space-between"><h2>أدوات رائد النشاط</h2><button type="button" class="btn ghost sm" id="logout">خروج</button></div><div class="tiles">'+
   tile("achievements","الأنشطة والتقارير","صور وتقارير")+tile("register","سجل رائد النشاط","البرامج المنفّذة")+tile("competitions","المسابقات 1448","39 مسابقة في 5 مجالات")+tile("principal","تكليف الانتظار","عند غياب معلم")+
   tile("schedule","جدول المدرسة","المعلمون والفصول")+tile("activity","إسناد حصص النشاط","الحصص الأسبوعية")+tile("tahfeez","حصص التحفيظ","خطة نشاط التحفيظ")+tile("waiting","منتظر اليوم","جدول الانتظار")+tile("me","جدولي","اليوم والأسبوع")+'</div><button type="button" class="btn ghost" data-go="backups">النسخ الاحتياطية</button><div class="card"><b>توقيت الحصص</b><p class="note">الحصة الأولى '+hm(bell(1)[0])+'، والفسحة بعد الثالثة.</p><div class="seg" role="group" aria-label="التوقيت" style="margin-top:8px"><button type="button" data-bell="0" aria-pressed="'+!S.sum+'">شتوي</button><button type="button" data-bell="1" aria-pressed="'+!!S.sum+'">صيفي</button></div></div>';
}

/* ---------- shell ---------- */
ICON.me='<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>';ICON.principal='<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>';ICON.login=ICON.me;ICON.backups='<path d="M4 6h16v5H4zM4 13h16v5H4z"/><path d="M8 8.5h.01M8 15.5h.01"/>';ICON.pick=ICON.me;ICON.tools='<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>';
/* staff pages each role may open; raid opens all. The server sends each role only its own data, this just keeps the views tidy */
var PRIV=["me","pick","principal","tools","backups","schedule","activity","tahfeez","waiting"],OK={teacher:["me"],principal:["principal","schedule","waiting"]};
var lastTab="";
function render(){
  if(!ui.typ&&(tab==="register"||tab==="achievements")){ui.want=tab;tab="home"}else if(tab==="achievements"&&!showLog())tab="home";
  var V={home:vHome,register:vRegister,competitions:vComps,achievements:vActs,tahfeez:vPlan,waiting:vWait,activity:vActivity,schedule:vSchedule,login:vLogin,pick:vPick,me:vMe,principal:vPrincipal,tools:vTools,backups:vBackups};
  if(me&&(tab==="login"||me.role!=="raid"&&PRIV.indexOf(tab)>=0&&(OK[me.role]||[]).indexOf(tab)<0))tab=rolePage();
  var tabs=["home","register","competitions"];if(showLog())tabs.push("achievements");tabs.push(rolePage());if(tab==="backups")tabs[tabs.length-1]="backups";
  var lab={home:"الرئيسية",register:"السجل",competitions:"المسابقات",achievements:"الأنشطة",me:"المنسوبون",principal:"المنسوبون",tools:"المنسوبون",login:"المنسوبون",backups:"المنسوبون"};
  var y=tab===lastTab?window.scrollY:0;
  app.innerHTML='<header class="top"><div class="in"><img src="logo.png" alt="" class="tlogo"><h1>{{portal}}<small>'+(ui.typ?SCH[ui.typ]:"النشاط الطلابي")+'</small></h1>'+(ui.typ?'<button type="button" class="sw" data-sch="'+(ui.typ==="t"?"g":"t")+'" aria-label="التبديل إلى '+SCH[ui.typ==="t"?"g":"t"]+'">'+(ui.typ==="t"?"تحفيظ":"عام")+' ⇄</button>':'')+'</div></header><main class="wrap'+(tab!==lastTab?" enter":"")+'">'+V[tab]()+'</main>'+
  '<div class="save" id="save" hidden><div class="in"><span id="saveTxt">تغييرات غير محفوظة</span><button type="button" id="saveBtn">حفظ</button></div></div>'+
  '<nav class="tabs" aria-label="الأقسام"><div class="in" style="grid-template-columns:repeat('+tabs.length+',minmax(0,1fr))">'+tabs.map(function(t){return '<button type="button" data-go="'+t+'"'+(t===tab?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[t]+'</svg>'+lab[t]+'</button>'}).join("")+'</div></nav>';
  if(tab==="home"&&lastTab!=="home")countUp();if(y)window.scrollTo(0,y);lastTab=tab;paintSave();var ci=document.getElementById("code");if(ci&&!ci.disabled)ci.focus();
}
app.addEventListener("click",function(e){
  var b=e.target.closest("#codeOk,#asgOther,#install,#repRetry,[data-bkr],#aiWrite,#aiSend,#waAi,[data-rhide],[data-dec],[data-px],#prtPlan,[data-wa],#waGo,[data-bell],[data-sch],[data-pick],[data-jump],[data-abs],[data-asg],[data-unasg],[data-acl],[data-aall],[data-paste],[data-rep],[data-adel],[data-pdelx],[data-ev3],#logout,#notif,#asgOther,#repBack,#cpy,#prt,#prtLog,#tplFill");if(!b)return;var d=b.dataset;
  if(d.bell&&can){S.sum=+d.bell;touch();render();return}
  if(d.sch){ui.typ=d.sch;ui.rep="";try{localStorage.setItem("portal_sch",d.sch)}catch(x){}if(ui.want){tab=ui.want;ui.want=""}go(tab);return}
  if(d.px&&can){S.p10x=S.p10x||{};if(S.p10x[d.px])delete S.p10x[d.px];else S.p10x[d.px]=1;touch();render();return}
  if(b.id==="prtPlan"){printPlan();return}
  if(b.id==="repRetry"&&edit){repUp(act(ui.rep));return}
  if(d.bkr&&can){if(dirty){ui.bkm="احفظ تغييراتك أو حدّث الصفحة قبل الاسترجاع.";render();return}if(!confirm("استرجاع هذه النسخة؟ الوضع الحالي يُحفظ كنسخة أولًا."))return;
    rpc("portal_restore",{p_code:me.code,p_id:+d.bkr}).then(function(r){if(!r||!r.reg)throw 0;S=r;norm();ui.bk=null;ui.bkm="تم الاسترجاع، ويظهر الآن للجميع.";render()}).catch(function(){ui.bkm="تعذّر الاسترجاع.";render()});return}
  if(b.id==="aiWrite"&&edit){aiRep(act(ui.rep));return}
  if(b.id==="aiSend"&&edit){var q0=(document.getElementById("aiAsk").value||"").trim();if(q0)aiRep(act(ui.rep),q0);return}
  if(d.rhide&&edit){if(confirm("إخفاء هذا التنبيه نهائيًا؟ يبقى النشاط ويمكن كتابة تقريره لاحقًا."))((act(d.rhide).rep)||(act(d.rhide).rep={})).hide=1,touch(),render();return}
  if(d.dec){var dd=duties.filter(function(x){return String(x.id)===d.dec})[0];if(dd){var dv=waVals(dd);window.open("https://wa.me/?text="+encodeURIComponent("السلام عليكم،\nأعتذر عن انتظار الحصة "+dv["{الحصة}"]+" "+dv["{اليوم}"]+(dd.cls?" بفصل "+dd.cls:"")+".\nالسبب: "),"_blank","noopener")}return}
  if(b.id==="waAi"){var wa0=duties.filter(function(x){return String(x.id)===String(ui.wa)})[0],wx=document.getElementById("waT"),wm=document.getElementById("waM");if(!wa0)return;wm.textContent="جارٍ الترتيب…";
    ai("wa",{text:waBack(wa0,wx.value)}).then(function(j){if(j&&j.ok&&j.text){wx.value=waFill(wa0,j.text);wm.textContent="رُتّبت. راجعها ثم أرسل."+aiBy(j)}else wm.textContent=j&&j.error==="slots"?"أبقِ الاسم والحصة والفصل واليوم في الرسالة ليرتّبها المساعد.":aiFail(j)}).catch(function(){wm.textContent=aiFail()});return}
  if(d.wa){ui.wa=ui.wa===d.wa?"":d.wa;render();return}
  if(b.id==="waGo"){var wt=document.getElementById("waT").value,wd=duties.filter(function(x){return String(x.id)===String(ui.wa)})[0];if(wd)waKeep(wd,wt);window.open("https://wa.me/?text="+encodeURIComponent(wt),"_blank","noopener");return}
  if(b.id==="codeOk"){if(ui.code.length>=4)doLogin(ui.code);return}
  if(d.pick){try{localStorage.setItem("portal_name",d.pick)}catch(x){}go("me");return}
  if(d.jump){var el=document.getElementById(d.jump);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});return}
  if(b.id==="logout"){logout();return}
  if(b.id==="notif"){enableNotif();return}
  if(b.id==="install"&&instEvt){instEvt.prompt();instEvt.userChoice.then(function(){instEvt=null;render()});return}
  if(d.abs){ui.pa=d.abs;render();return}
  if(b.id==="asgOther"){var o=document.getElementById("other").value;if(o)assign(o);return}
  if(d.asg){assign(d.asg);return}
  if(d.unasg){rpc("portal_unassign",{p_code:me.code,p_id:+d.unasg}).then(function(){refresh(true)}).catch(function(){});return}
  if(b.id==="repBack"){ui.rep="";render();return}
  if(b.id==="cpy"){var a0=act(ui.rep),t=prompt(a0),m=document.getElementById("cpm");(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){m.textContent="تم النسخ."}).catch(function(){m.textContent=t});return}
  if(b.id==="prt"){printRep(act(ui.rep));return}
  if(b.id==="prtLog"){printLog();return}
  if(b.id==="tplFill"&&edit){var a1=act(ui.rep),r1=a1.rep||(a1.rep={}),T1=TPL[a1.k];if(T1){if(!r1.goals)r1.goals=T1[0];if(!r1.method)r1.method=T1[1];touch();render()}return}
  if(d.ev3&&edit){var a2=act(ui.rep),r2=a2.rep||(a2.rep={}),id2=+d.ev3;r2.ph=r2.ph||[];var i2=r2.ph.indexOf(id2);if(i2>=0)r2.ph.splice(i2,1);else if(r2.ph.length<3)r2.ph.push(id2);touch();render();return}
  if(!edit)return;var a,p;
  if(d.acl){p=d.acl.split("|");a=act(p[0]);a.cls=a.cls||[];var i=a.cls.indexOf(p[1]);if(i>=0)a.cls.splice(i,1);else a.cls.push(p[1]);touch();render();return}
  if(d.aall){p=d.aall.split("|");a=act(p[0]);a.cls=(a.cls||[]).filter(function(c){return c.slice(-p[1].length)!==p[1]}).concat(CLS.filter(function(c){return c.slice(-p[1].length)===p[1]}));touch();render();return}
  if(d.paste){pasteImg(d.paste);return}
  if(d.rep){ui.rep=d.rep;render();window.scrollTo(0,0);return}
  if((d.adel||d.pdelx)&&!confirm(d.adel?"حذف النشاط وتقريره؟":"حذف الصورة؟"))return;
  if(d.adel){var pg=P[d.adel];if(pg&&pg!=="…")ui.gone=(ui.gone||[]).concat(pg.map(function(x){return x.id}));S.acts=S.acts.filter(function(x){return String(x.id)!==d.adel});touch();render();return}
  if(d.pdelx){p=d.pdelx.split("|");rpc("portal_photo_del",{p_code:me.code,p_id:+p[1]}).then(function(){a=act(p[0]);if(a)drive("photo_del",{school:SCH[sch(a)],folder:dfolder(a),name:p[1]+".jpg"}).catch(function(){});if(a)a.n=Math.max(0,(a.n||1)-1);delete P[p[0]];touch();save();render()}).catch(function(){})}
});
app.addEventListener("change",function(e){var t=e.target;
  if(t.id==="asof"){ui.asof=t.value;render();return}
  if(t.dataset.up&&t.files){upload(t.dataset.up,Array.prototype.slice.call(t.files))}
  if(edit&&t.dataset.apub){act(t.dataset.apub).pub=t.checked?1:0;touch()}
  if(edit&&t.id==="rdone"){var a=act(ui.rep);(a.rep||(a.rep={})).done=t.checked?1:0;touch();if(t.checked)repUp(a)}
});
app.addEventListener("input",function(e){var t=e.target;if(t.id==="code"){typed(t);return}if(edit&&t.dataset.rf&&ui.rep){var a=act(ui.rep);(a.rep||(a.rep={}))[t.dataset.rf]=t.value;touch()}});
app.addEventListener("submit",function(e){e.preventDefault();var f=e.target,v=function(id){return (document.getElementById(id).value||"").trim()};if(!edit)return;
  if(f.id==="actf"){if(!v("at"))return;S.acts.push({id:Date.now(),k:v("ak"),t:v("at"),d:v("ad"),s:ui.typ||"g",cls:[],pub:0,n:0});touch();render();return}
  if(f.id==="parf"){if(!v("pn"))return;S.partners.push(v("pn"));touch();render()}
});

/* ---------- boot ---------- */
tab=hashTab();render();
pull();
load("plan10pub").then(function(d){PP=d;render()}).catch(function(){});
["register","comps"].forEach(function(n){load(n).then(function(d){D[n]=d;render()}).catch(function(){})});
try{var c0=localStorage.getItem("portal_code");if(c0)doLogin(c0,true)}catch(e){}
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").then(function(g){document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")g.update().catch(function(){})})}).catch(function(){});
window.addEventListener("beforeunload",function(e){if(dirty){e.preventDefault();e.returnValue=""}});
})();
