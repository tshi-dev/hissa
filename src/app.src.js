(function(){
"use strict";
var PAGE_TPL=__PAGE_TPL__, SKEL_HEAD=__SKEL_HEAD__;
var S=JSON.parse(document.getElementById("state").textContent);
var SB="{{supabase_url}}",SK="{{supabase_key}}",rp="";
function sb(path,body){return fetch(SB+"/rest/v1/"+path,{method:body?"POST":"GET",headers:{apikey:SK,Authorization:"Bearer "+SK,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined}).then(function(r){if(!r.ok)throw r.status;return r.json()})}
var SA=__SA__,spmsg="",PROT=["plan","wait","activity","schedule"];
if(!S.log)S.log=[];if(!S.partners)S.partners=[];
var D={}, can=false, ask=false, pwmsg="", edit=false, dirty=false, tab="home", ui={typ:"",sb:"teacher",sw:"",ab:"teacher",aw:"",grp:"low",q:"",only:false,open:{},dom:0,cq:"",by:"teacher",who:"",wd:0,wp:1};
var DAYS=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس"];
var app=document.getElementById("app");
function h(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function load(n){return fetch("data/"+n+".json").then(function(r){if(!r.ok)throw 0;return r.json()})}
function hashTab(){var t=(location.hash||"").slice(1);return ["home","register","competitions","achievements","tahfeez","waiting","activity","schedule"].indexOf(t)>=0?t:"home"}
function go(t){tab=t;try{history.replaceState(null,"","#"+t)}catch(e){location.hash=t}render();window.scrollTo(0,0)}
window.addEventListener("hashchange",function(){tab=hashTab();render()});

/* ---------- counts ---------- */
/* register rows = what raid ticked by hand + what the 10% plan completed by itself (تحفيظ only, see autoReg in ext.js); by hand wins */
var autoReg=function(){return null},planSheet=function(){return Promise.resolve()},afterSave=function(){},afterExport=function(){};
function regOf(g){var m=S.reg[g]||{},a=autoReg(g),o={},r,k;if(!a)return m;for(r in a){o[r]={};for(k in a[r])o[r][k]=a[r][k]}for(r in m){o[r]=o[r]||{};for(k in m[r])o[r][k]=m[r][k]}return o}
function regCount(g){var n=0,o=regOf(g);for(var r in o)for(var k in o[r])n++;return n}
function progsDone(g){var n=0,o=regOf(g);for(var r in o)if(Object.keys(o[r]).length)n++;return n}
function compCount(v){var n=0;for(var k in S.comp)if(S.comp[k].st===v)n++;return n}
var ver=0,saving=false;
function rk(){return ui.grp+(ui.typ==="t"?"t":"")}
function cl(){return D.register[ui.grp].cls.map(function(c){return ui.typ==="t"?c.replace(" عام"," ت"):c})}
function touch(){dirty=true;ver++;var t=document.getElementById("saveTxt");if(t)t.textContent="تغييرات غير محفوظة";paintSave()}

/* ---------- views ---------- */
function vHome(){
  var regs=progsDone("low")+progsDone("up"),done=compCount("y"),pa=0,sh=0,g,r,k;
  for(g in S.reg)for(r in S.reg[g])for(k in S.reg[g][r]){pa+=S.reg[g][r][k].p||0;if(S.reg[g][r][k].s)sh++}
  var st=[[regs,"برنامج نشاط منفّذ"],[pa,"مشاركة لأولياء الأمور"],[done,"مسابقة منفّذة"],[S.log.length,"إنجاز موثّق"],[S.partners.length,"شراكة مجتمعية"],[D.plan?D.plan.length:0,"حصة نشاط للتحفيظ"],[D.activity?D.activity.length:0,"حصة نشاط أسبوعية"],[(S.tot.low.st||0)+(S.tot.up.st||0),"طالبًا مستفيدًا"]].filter(function(x){return x[0]>0});
  var last=S.log.slice(-3).reverse();
  var lead=st.shift();
  return '<section class="hero"><div class="hero-in"><p class="tag">توثيق · إنجاز · أثر</p><h2>بوابة النشاط الطلابي</h2><p>{{school_g}}</p><p class="term">الفصل الدراسي الأول 1448هـ</p></div>'+
  (lead?'<div class="lead-stat"><b>'+lead[0]+'</b><span>'+h(lead[1])+'</span></div>':'')+'</section>'+
  '<div class="grid">'+st.map(function(x){return stat(x[0],x[1])}).join("")+'</div>'+
  (last.length?'<h2>أحدث الإنجازات</h2><div class="nav">'+last.map(logItem).join("")+'</div>':'')+
  '<h2>الأقسام</h2><div class="tiles">'+
   tile("register","سجل رائد النشاط",regs?regs+" برنامجًا منفّذًا":"البرامج المنفّذة")+
   tile("competitions","المسابقات 1448","39 مسابقة في 5 مجالات")+
   (showLog()?tile("achievements","الإنجازات والمبادرات",S.log.length?S.log.length+" إنجازًا":"أضف أول إنجاز"):"")+
   tile("schedule","جدول المدرسة","للمنسوبين",1)+
   tile("activity","إسناد حصص النشاط","للمنسوبين",1)+
   tile("tahfeez","حصص التحفيظ","للمنسوبين",1)+
   tile("waiting","منتظر اليوم","للمنسوبين",1)+
  '</div>'+(S.partners.length?'<div class="card"><b>الشراكات المجتمعية</b><div class="chips" style="margin-top:8px">'+S.partners.map(function(p){return '<span class="chip on">'+h(p)+'</span>'}).join("")+'</div></div>':'')+
  '<p class="note">رائد النشاط: {{coordinator}}'+(S.upd?' · آخر تحديث '+h(S.upd):'')+'</p>'+
  (can?'<div class="card"><b>وضع رائد النشاط مفعّل</b><p class="note">افتح أي قسم واضغط «تعديل»، ثم «حفظ ونشر».</p><button type="button" class="btn ghost" id="lock">خروج</button></div>':
   ask?'<form class="card" id="pwf"><label for="pw"><b>رمز رائد النشاط</b></label><div class="row" style="margin-top:8px"><input type="password" id="pw" autocomplete="off" inputmode="numeric" style="flex:1"><button class="btn" type="submit">دخول</button></div>'+(pwmsg?'<p class="note" style="margin-top:8px">'+h(pwmsg)+'</p>':'')+'</form>':
   '<button type="button" class="btn ghost" id="askpw">دخول رائد النشاط</button>');
}
function showLog(){return can||S.log.length>0}
function tile(t,a,b,lock){return '<button type="button" class="tile" data-go="'+t+'"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[t]+'</svg></span><b>'+h(a)+'</b><small>'+(lock?'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg> ':'')+h(b)+'</small></button>'}
function stat(n,l){return '<div class="card stat"><b>'+h(n)+'</b><span>'+h(l)+'</span></div>'}
function nav(t,a,b){return '<button type="button" data-go="'+t+'"><b>'+h(a)+'</b><span>'+h(b)+'</span></button>'}
function editBtn(){return can?'<button type="button" class="btn '+(edit?'':'ghost')+'" id="editToggle">'+(edit?'إنهاء التعديل':'تعديل')+'</button>':''}

function vRegister(){
  if(!D.register)return loading();S.tot[rk()]=S.tot[rk()]||{};
  var G=D.register[ui.grp],st=S.reg[rk()]||{},q=ui.q.trim(),out='';
  out+='<div class="row" style="justify-content:space-between"><h2>سجل رائد النشاط</h2>'+editBtn()+'</div>'+
  '<div class="seg" role="group" aria-label="المرحلة">'+seg("grp","low","الصفوف الأولية")+seg("grp","up","الصفوف العليا")+'</div>'+
  '<div class="card"><div class="row"><span>عدد الطلاب</span>'+num("tot_st",S.tot[rk()].st)+'<span>أولياء الأمور</span>'+num("tot_pa",S.tot[rk()].pa)+'</div>'+
  '<p class="note" style="margin-top:8px">الفصول: '+cl().map(h).join("، ")+' · البرامج المنفّذة: '+progsDone(rk())+(edit?' من '+G.progs.length:'')+'</p></div>'+
  '<input type="search" id="rq" placeholder="ابحث باسم البرنامج" value="'+h(ui.q)+'" aria-label="بحث في البرامج">'+
  (edit?'<label class="ck"><input type="checkbox" id="ronly"'+(ui.only?' checked':'')+'> المنفّذة فقط</label>':'')+'<div id="rlist">'+regList()+'</div>'+
  '<div class="card"><p class="note" style="margin:0 0 8px">ينزّل نموذج الوزارة نفسه معبّأ بهذه البيانات.</p><div class="row"><button type="button" class="btn" data-x="low">تنزيل سجل الأولية</button><button type="button" class="btn" data-x="up">تنزيل سجل العليا</button></div><div id="xmsg"></div></div>';
  return out;
}
function regList(){
  var G=D.register[ui.grp],st=regOf(rk()),q=ui.q.trim(),out='';
  G.progs.forEach(function(p){
    var row=st[p.r]||{},has=Object.keys(row).length>0;
    if(q&&p.n.indexOf(q)<0)return; if((ui.only||!edit)&&!has)return;
    out+='<div class="item"><h3>'+h(p.n)+'</h3><div class="chips">'+cl().map(function(c,k){
      var on=!!row[k];if(!edit&&!on)return'';return edit?'<button type="button" class="chip'+(on?' on':'')+'" data-t="'+p.r+'|'+k+'" aria-pressed="'+on+'">'+h(c)+'</button>':'<span class="chip'+(on?' on':'')+'">'+h(c)+'</span>'}).join("")+'</div>';
    if(has&&(edit||Object.keys(row).some(function(k){return row[k].p||row[k].s}))){out+='<div class="det">'+cl().map(function(c,k){var e=row[k];if(!e||(!edit&&!e.p&&!e.s))return'';if(e.a)return '<div class="r"><b>'+h(c)+'</b><span>منفّذ تلقائيًا من خطة 10%</span></div>';
      return '<div class="r"><b>'+h(c)+'</b>'+(edit?'<span>أولياء الأمور</span><input type="number" min="0" inputmode="numeric" id="p_'+p.r+'_'+k+'" data-p="'+p.r+'|'+k+'" value="'+(e.p||0)+'"><label class="ck"><input type="checkbox" id="s_'+p.r+'_'+k+'" data-s="'+p.r+'|'+k+'"'+(e.s?' checked':'')+'> شراكة مجتمعية</label>':
      (e.p?'<span>أولياء الأمور المشاركون: '+e.p+'</span>':'')+(e.s?'<span class="chip on">شراكة مجتمعية</span>':''))+'</div>'}).join("")+'</div>'}
    out+='</div>';
  });
  return '<div class="nav" style="margin-top:10px">'+(out||'<div class="msg">'+(edit?'لا توجد برامج مطابقة.':'تُعرض هنا البرامج المنفّذة.')+'</div>')+'</div>';
}
function seg(key,val,label){return '<button type="button" data-seg="'+key+'|'+val+'" aria-pressed="'+(String(ui[key])===String(val))+'">'+h(label)+'</button>'}
function num(id,v){return edit?'<input type="number" min="0" inputmode="numeric" id="'+id+'" data-tot="'+id+'" value="'+(v||0)+'">':'<b>'+(v||0)+'</b>'}

function vComps(){
  if(!D.comps)return loading();
  var out='<div class="row" style="justify-content:space-between"><h2>متابعة المسابقات</h2>'+editBtn()+'</div>'+
  '<p class="lead">'+(edit?'منفّذة: '+compCount("y")+' · لم تنفّذ: '+compCount("n")+' · بلا حالة: '+(39-compCount("y")-compCount("n")):(compCount("y")?'نُفّذت '+compCount("y")+' مسابقة. المنفّذة تظهر أولًا.':'المسابقات المعتمدة ومواعيد التسجيل وروابطها.'))+'</p>'+
  '<select class="full" id="cdom" aria-label="المجال">'+D.comps.map(function(d,i){return '<option value="'+i+'"'+(i==ui.dom?' selected':'')+'>'+h(d.t)+' ('+d.c.length+')</option>'}).join("")+'</select><div class="nav">';
  var cl=D.comps[ui.dom].c.slice();if(!edit)cl.sort(function(a,b){return ((S.comp[b.id]||{}).st==='y')-((S.comp[a.id]||{}).st==='y')});
  cl.forEach(function(c){
    var s=S.comp[c.id]||{},st=s.st||"";
    out+='<div class="item"><h3>'+h(c.n)+'</h3><div class="meta"><span><b>الفئة:</b> '+h(c.stage)+' · '+h(c.type)+'</span><span><b>التسجيل:</b> '+h(c.date).replace(/\n/g," ")+'</span><span><b>الجهة:</b> '+h(c.org)+'</span><span><b>التقديم:</b> '+h(c.apply).replace(/\n/g," · ")+'</span></div><div class="chips">';
    if(edit){out+='<button type="button" class="chip'+(st==="y"?' on':'')+'" data-c="'+c.id+'|y" aria-pressed="'+(st==="y")+'">نُفّذ</button><button type="button" class="chip'+(st==="n"?' no':'')+'" data-c="'+c.id+'|n" aria-pressed="'+(st==="n")+'">لم يُنفّذ</button>'}
    else out+=st==="y"?'<span class="chip on">نُفّذ</span>':'';
    if(c.url)out+='<a class="chip" href="'+h(c.url)+'" target="_blank" rel="noopener">رابط التسجيل ↗</a>';
    out+='</div>'+(edit?'<input type="text" id="ev_'+c.id+'" data-ev="'+c.id+'" placeholder="الشاهد: رابط أو وصف مختصر" value="'+h(s.ev||"")+'">':(s.ev&&st==="y"?'<div class="meta"><span><b>الشاهد:</b> '+h(s.ev)+'</span></div>':''))+'</div>';
  });
  return out+'</div>';
}

function vTahfeez(){
  if(!D.plan)return gate("حصص النشاط للتحفيظ");
  var idx=ui.by==="teacher"?7:5,vals=[];D.plan.forEach(function(r){if(vals.indexOf(r[idx])<0)vals.push(r[idx])});
  if(ui.by==="teacher")vals.sort(function(a,b){return a.localeCompare(b,"ar")});
  if(vals.indexOf(ui.who)<0)ui.who=vals[0];
  var rows=D.plan.filter(function(r){return r[idx]===ui.who});
  return '<h2>حصص النشاط لفصول التحفيظ</h2><p class="lead">نصف نسبة الـ10% للفصل الأول، من الأسبوع الثاني. الإجمالي '+D.plan.length+' حصة.</p>'+
  '<div class="seg" role="group" aria-label="طريقة العرض">'+seg("by","teacher","حسب المعلم")+seg("by","class","حسب الفصل")+'</div>'+
  '<select class="full" id="twho" aria-label="'+(ui.by==="teacher"?"المعلم":"الفصل")+'">'+vals.map(function(v){return '<option'+(v===ui.who?' selected':'')+'>'+h(v)+'</option>'}).join("")+'</select>'+
  '<div class="card scroll"><table><thead><tr><th>الأسبوع</th><th>التاريخ الهجري</th><th>اليوم</th><th>الحصة</th><th>'+(ui.by==="teacher"?"الفصل":"المعلم")+'</th><th>المادة</th></tr></thead><tbody>'+
  rows.map(function(r){return '<tr><td>'+r[2]+'</td><td dir="ltr">'+r[1]+'</td><td>'+h(r[3])+'</td><td>'+r[4]+'</td><td>'+h(ui.by==="teacher"?r[5]:r[7])+'</td><td>'+h(r[6])+'</td></tr>'}).join("")+
  '</tbody></table></div><p class="note">'+rows.length+' حصة.</p>';
}

var KIND=["مبادرة","تقرير","إذاعة مدرسية","عمل تطوعي","زيارة أو رحلة","شهادة شكر","مجلس الحوار الطلابي","أخرى"];
function logItem(e){return '<div class="item"><div class="chips"><span class="chip on">'+h(e.k)+'</span>'+(e.d?'<span class="chip">'+h(e.d)+'</span>':'')+'</div><h3>'+h(e.t)+'</h3>'+(e.n?'<div class="meta"><span>'+h(e.n)+'</span></div>':'')+(/^https:\/\//.test(e.u||"")?'<div class="chips"><a class="chip" href="'+h(e.u)+'" target="_blank" rel="noopener">الشاهد ↗</a></div>':'')+(edit?'<div class="chips"><button type="button" class="chip no" data-del="'+e.id+'">حذف</button></div>':'')+'</div>'}
function vLog(){
  var out='<div class="row" style="justify-content:space-between"><h2>الإنجازات والمبادرات</h2>'+editBtn()+'</div><p class="lead">ما نفّذته المدرسة من مبادرات وتقارير وإذاعة وتطوع وزيارات.</p>';
  if(edit)out+='<form class="card" id="logf" style="display:grid;gap:8px"><b>إضافة إنجاز</b><select class="full" id="lk" aria-label="النوع">'+KIND.map(function(k){return '<option>'+k+'</option>'}).join("")+'</select><input type="text" id="lt" placeholder="العنوان" required maxlength="120"><input type="text" id="ld" placeholder="التاريخ، مثل 1448/5/18" maxlength="20"><input type="text" id="ln" placeholder="وصف مختصر" maxlength="300"><input type="text" id="lu" placeholder="رابط الشاهد (اختياري) https://" maxlength="300" dir="ltr"><button class="btn" type="submit">إضافة</button></form>'+
   '<form class="card" id="parf" style="display:grid;gap:8px"><b>الشراكات المجتمعية</b><div class="chips">'+S.partners.map(function(p,i){return '<button type="button" class="chip on" data-pdel="'+i+'">'+h(p)+' ×</button>'}).join("")+'</div><div class="row"><input type="text" id="pn" placeholder="اسم الجهة" maxlength="80" style="flex:1"><button class="btn ghost" type="submit">إضافة</button></div></form>';
  var l=S.log.slice().reverse();
  return out+'<div class="nav">'+(l.length?l.map(logItem).join(""):'<div class="msg">'+(edit?'أضف أول إنجاز من النموذج أعلاه.':'ستُعرض هنا إنجازات المدرسة عند توثيقها.')+'</div>')+'</div>';
}
function vSchedule(){
  if(!D.schedule)return gate("جدول المدرسة");
  var idx=ui.sb==="teacher"?2:0,vals=[];D.schedule.forEach(function(r){if(vals.indexOf(r[idx])<0)vals.push(r[idx])});vals.sort(function(a,b){return a.localeCompare(b,"ar")});
  if(vals.indexOf(ui.sw)<0)ui.sw=vals[0];var g={},n=0;D.schedule.forEach(function(r){if(r[idx]===ui.sw){g[r[3]+"|"+r[4]]=r;n++}});
  return '<h2>جدول المدرسة</h2><p class="lead">الجدول الأسبوعي مع حصص النشاط.</p>'+
  '<div class="seg" role="group" aria-label="طريقة العرض">'+seg("sb","teacher","حسب المعلم")+seg("sb","class","حسب الفصل")+'</div>'+
  '<select class="full" id="swho" aria-label="اختيار">'+vals.map(function(v){return '<option'+(v===ui.sw?' selected':'')+'>'+h(v)+'</option>'}).join("")+'</select>'+
  '<div class="card scroll"><table class="tt"><thead><tr><th>اليوم</th>'+[1,2,3,4,5,6,7].map(function(p){return '<th>'+p+'</th>'}).join("")+'</tr></thead><tbody>'+
  DAYS.map(function(d,di){return '<tr><th>'+d+'</th>'+[1,2,3,4,5,6,7].map(function(p){var r=g[di+"|"+p];return r?'<td class="'+(r[1]==="حصة نشاط"?"act":"")+'"><b>'+h(ui.sb==="teacher"?r[0]:r[1])+'</b><span>'+h(ui.sb==="teacher"?r[1]:r[2])+'</span></td>':'<td></td>'}).join("")+'</tr>'}).join("")+
  '</tbody></table></div><p class="note">'+n+' حصة في الأسبوع.</p>';
}
function vActivity(){
  if(!D.activity)return gate("إسناد حصص النشاط");
  var idx=ui.ab==="teacher"?3:0,vals=[];D.activity.forEach(function(r){if(vals.indexOf(r[idx])<0)vals.push(r[idx])});vals.sort(function(a,b){return a.localeCompare(b,"ar")});
  if(vals.indexOf(ui.aw)<0)ui.aw=vals[0];var rows=D.activity.filter(function(r){return r[idx]===ui.aw});
  return '<h2>إسناد حصص النشاط</h2><p class="lead">حصص النشاط الأسبوعية في جدول المدرسة، وعددها '+D.activity.length+'.</p>'+
  '<div class="seg" role="group" aria-label="طريقة العرض">'+seg("ab","teacher","حسب المعلم")+seg("ab","class","حسب الفصل")+'</div>'+
  '<select class="full" id="awho" aria-label="اختيار">'+vals.map(function(v){return '<option'+(v===ui.aw?' selected':'')+'>'+h(v)+'</option>'}).join("")+'</select>'+
  '<div class="card scroll"><table><thead><tr><th>اليوم</th><th>الحصة</th><th>'+(ui.ab==="teacher"?"الفصل":"المعلم")+'</th></tr></thead><tbody>'+rows.map(function(r){return '<tr><td>'+h(r[1])+'</td><td>'+r[2]+'</td><td>'+h(ui.ab==="teacher"?r[0]:r[3])+'</td></tr>'}).join("")+'</tbody></table></div>';
}
function vWait(){
  if(!D.wait)return gate("منتظر اليوم");
  var k=ui.wd+"|"+ui.wp+"|";
  return '<h2>منتظر اليوم</h2><p class="lead">اختر اليوم والحصة لمعرفة من يغطي عند غياب المعلم.</p>'+
  '<div class="seg" role="group" aria-label="اليوم">'+DAYS.map(function(d,i){return seg("wd",i,d)}).join("")+'</div>'+
  '<div class="seg" role="group" aria-label="الحصة">'+[1,2,3,4,5,6,7].map(function(p){return seg("wp",p,p)}).join("")+'</div>'+
  '<div class="card who">'+[0,1,2].map(function(r){return '<div><span>منتظر '+(r+1)+'</span><b>'+h(D.wait[k+r]||"-")+'</b></div>'}).join("")+'</div>'+
  '<p class="note">'+DAYS[ui.wd]+'، الحصة '+ui.wp+'. المصدر: جدول الانتظار المعتمد.</p>';
}
function loading(){return '<div class="msg">جارٍ تحميل البيانات…</div>'}
function gate(t){return SA?'<h2>'+t+'</h2><form class="card" id="spf"><label for="sp"><b>رمز المدرسة</b></label><p class="note">الجداول وأسماء المعلمين تظهر لمنسوبي المدرسة فقط.</p><div class="row" style="margin-top:8px"><input type="password" id="sp" autocomplete="off" style="flex:1"><button class="btn" type="submit">فتح</button></div>'+(spmsg?'<p class="note" style="margin-top:8px">'+h(spmsg)+'</p>':'')+'</form>':loading()}
function dec(t,pass){var b=Uint8Array.from(atob(t.trim()),function(c){return c.charCodeAt(0)}),E=new TextEncoder();
  return crypto.subtle.importKey("raw",E.encode(pass),"PBKDF2",false,["deriveKey"]).then(function(k){return crypto.subtle.deriveKey({name:"PBKDF2",salt:b.slice(0,16),iterations:150000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"])})
  .then(function(k){return crypto.subtle.decrypt({name:"AES-GCM",iv:b.slice(16,28)},k,b.slice(28))}).then(function(p){return JSON.parse(new TextDecoder().decode(p))})}
function unlock(pass){return Promise.all(PROT.map(function(n){return fetch("data/"+n+".txt").then(function(r){return r.text()}).then(function(t){return dec(t,pass)})})).then(function(a){PROT.forEach(function(n,i){D[n]=a[i]});try{sessionStorage.setItem("sp",pass)}catch(e){}})}

var ICON={home:'<path d="M3 11l9-7 9 7v9H3z"/>',register:'<path d="M5 3h14v18H5z"/><path d="M9 8h6M9 12h6M9 16h3"/>',competitions:'<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M12 14v4M8 20h8"/>',achievements:'<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.8 6.7 19.6l1.1-6L3.4 9.4l6-.8z"/>',tahfeez:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',waiting:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',schedule:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>',activity:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5l2 2 3-3"/>'};
var LAB={home:"الرئيسية",register:"السجل",competitions:"المسابقات",achievements:"الإنجازات",tahfeez:"التحفيظ"};
function render(){
  if(tab==="achievements"&&!showLog())tab="home";
  var tabs=Object.keys(LAB).filter(function(t){return t!=="achievements"||showLog()});
  var v={home:vHome,register:vRegister,competitions:vComps,achievements:vLog,tahfeez:vTahfeez,waiting:vWait,activity:vActivity,schedule:vSchedule}[tab]();
  app.innerHTML='<header class="top"><div class="in"><h1>بوابة النشاط الطلابي<small>{{school_g}}</small></h1></div></header><main class="wrap">'+v+'</main>'+
  '<div class="save" id="save" hidden><div class="in"><span id="saveTxt">تغييرات غير محفوظة</span><button type="button" id="saveBtn">حفظ ونشر</button></div></div>'+
  '<nav class="tabs" aria-label="الأقسام"><div class="in" style="grid-template-columns:repeat('+tabs.length+',minmax(0,1fr))">'+tabs.map(function(t){return '<button type="button" data-go="'+t+'"'+(t===tab?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[t]+'</svg>'+LAB[t]+'</button>'}).join("")+'</div></nav>';
  paintSave();
}
function paintSave(){var s=document.getElementById("save");if(s)s.hidden=!dirty}

/* ---------- events ---------- */
app.addEventListener("click",function(e){
  var b=e.target.closest("[data-go],[data-seg],[data-t],[data-c],[data-x],[data-del],[data-pdel],#editToggle,#saveBtn,#askpw,#lock");if(!b)return;
  if(b.id==="askpw"){ask=true;pwmsg="";render();var pi=document.getElementById("pw");if(pi)pi.focus();return}
  if(b.id==="lock"){can=false;edit=false;ask=false;try{sessionStorage.removeItem("raid")}catch(e){}render();return}
  if(b.dataset.go){go(b.dataset.go);return}
  if(b.id==="editToggle"){edit=!edit;render();return}
  if(b.id==="saveBtn"){save();return}
  if(b.dataset.seg){var a=b.dataset.seg.split("|");ui[a[0]]=/^\d+$/.test(a[1])?+a[1]:a[1];if(a[0]==="by")ui.who="";if(a[0]==="ab")ui.aw="";if(a[0]==="sb")ui.sw="";render();return}
  if(b.dataset.x){exportXlsx(b.dataset.x);return}
  if(!edit)return;
  if(b.dataset.del){S.log=S.log.filter(function(x){return String(x.id)!==b.dataset.del});touch();render();return}
  if(b.dataset.pdel){S.partners.splice(+b.dataset.pdel,1);touch();render();return}
  if(b.dataset.t){var t=b.dataset.t.split("|"),g=S.reg[rk()]||(S.reg[rk()]={}),row=g[t[0]]||(g[t[0]]={});
    var K=rk()+"|"+t[0]+"|"+t[1],au=((autoReg(rk(),1)||{})[t[0]]||{})[t[1]];S.rx=S.rx||{};
    /* S.rx = plan-completed cells raid switched off by hand */
    if(row[t[1]]||au&&!S.rx[K]){delete row[t[1]];if(au)S.rx[K]=1}else{delete S.rx[K];if(!au)row[t[1]]={p:0,s:0}}if(!Object.keys(row).length)delete g[t[0]];touch();document.getElementById("rlist").innerHTML=regList();return}
  if(b.dataset.c){var c=b.dataset.c.split("|"),o=S.comp[c[0]]||(S.comp[c[0]]={});o.st=o.st===c[1]?"":c[1];touch();var y=window.scrollY;render();window.scrollTo(0,y)}
});
app.addEventListener("input",function(e){
  var t=e.target;
  if(t.id==="rq"){ui.q=t.value;document.getElementById("rlist").innerHTML=regList();return}
  if(!edit)return;
  if(t.dataset.p){var a=t.dataset.p.split("|");S.reg[rk()][a[0]][a[1]].p=Math.max(0,parseInt(t.value,10)||0);touch()}
  if(t.dataset.tot){S.tot[rk()][t.dataset.tot==="tot_st"?"st":"pa"]=Math.max(0,parseInt(t.value,10)||0);touch()}
  if(t.dataset.ev){(S.comp[t.dataset.ev]||(S.comp[t.dataset.ev]={})).ev=t.value.slice(0,300);touch()}
});
app.addEventListener("change",function(e){
  var t=e.target;
  if(t.id==="ronly"){ui.only=t.checked;document.getElementById("rlist").innerHTML=regList()}
  if(t.id==="cdom"){ui.dom=+t.value;render()}
  if(t.id==="twho"){ui.who=t.value;render()}
  if(t.id==="awho"){ui.aw=t.value;render()}
  if(t.id==="swho"){ui.sw=t.value;render()}
  if(edit&&t.dataset.s){var a=t.dataset.s.split("|");S.reg[rk()][a[0]][a[1]].s=t.checked?1:0;touch()}
});

function sha(t){return crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ("0"+x.toString(16)).slice(-2)}).join("")})}
app.addEventListener("submit",function(e){
  e.preventDefault();var f=e.target,v=function(id){return (document.getElementById(id).value||"").trim()};
  if(f.id==="spf"){spmsg="";unlock(v("sp")).then(render).catch(function(){spmsg="الرمز غير صحيح.";render()});return}
  if(!edit)return;
  if(f.id==="logf"){if(!v("lt"))return;S.log.push({id:Date.now(),k:v("lk"),t:v("lt"),d:v("ld"),n:v("ln"),u:v("lu")});touch();render();return}
  if(f.id==="parf"){if(!v("pn"))return;S.partners.push(v("pn"));touch();render()}
});
/* ---------- save: republish the page with the new state ---------- */
function pageDoc(){var d=new Date();S.upd=d.getFullYear()+"/"+(d.getMonth()+1)+"/"+d.getDate();
  return SKEL_HEAD+PAGE_TPL.replace("__STATE__",function(){return JSON.stringify(S).replace(/</g,"\\u003c")})+"\n</body></html>"}
function save(){
  if(SA){if(saving){saving=2;return}var el=function(i){return document.getElementById(i)},v=ver,say=function(t){var b=el("saveBtn"),x=el("saveTxt");if(b)b.disabled=false;if(x)x.textContent=t;var again=saving===2;saving=false;if(again)save()};
    saving=1;el("saveBtn").disabled=true;el("saveTxt").textContent="جارٍ الحفظ…";var d=new Date();S.upd=d.getFullYear()+"/"+(d.getMonth()+1)+"/"+d.getDate();
    sb("rpc/portal_save",{p_pass:rp,p_data:S}).then(function(ok){if(ok===true){S.rev=(S.rev||0)+1;dirty=v!==ver;
      /* photos of activities deleted in this save; only now, so an unsaved delete loses nothing */
      (ui.gone||[]).splice(0).forEach(function(i){sb("rpc/portal_photo_del",{p_code:rp,p_id:i}).catch(function(){})});
      say(dirty?"تغييرات غير محفوظة":"تم الحفظ، ويظهر الآن للجميع");afterSave();setTimeout(paintSave,1500)}
      else say(ok===null?"توجد نسخة أحدث محفوظة من جهاز آخر. حدّث الصفحة ثم أعد التعديل.":"رُفض الحفظ: أعد الدخول برمز رائد النشاط")}).catch(function(){say("تعذّر الاتصال، حاول مرة أخرى")});return}
  var txt=document.getElementById("saveTxt"),btn=document.getElementById("saveBtn");btn.disabled=true;txt.textContent="جارٍ الحفظ…";
  claude.use("artifact").then(function(a){if(!a)throw{code:"not_granted"};try{sessionStorage.setItem("tab",tab)}catch(e){}return a.publish(pageDoc())})
  .then(function(){dirty=false;txt.textContent="تم الحفظ"})
  .catch(function(err){var c=err&&err.code;btn.disabled=false;
    txt.textContent=c==="conflict"?"حُفظت نسخة أحدث، سيُعاد التحميل":(c==="not_writer"||c==="not_granted"||c==="capability_disabled")?"الحفظ يحتاج فتح الصفحة من حساب له صلاحية التحرير":c==="rate_limited"?"محاولات كثيرة، انتظر قليلًا ثم احفظ":"تعذّر الحفظ، حاول مرة أخرى";
    });
}

/* ---------- export the ministry workbook ---------- */
function col(n){var s="";while(n>0){var m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26}return s}
function setc(x,ref,val){var re=new RegExp('<c r="'+ref+'"([^>]*?)(/>|>[\\s\\S]*?</c>)'),m=re.exec(x);if(!m)return x;
  var a=m[1].replace(/\s*t="[^"]*"/,""),n=val===null?'<c r="'+ref+'"'+a+'/>':'<c r="'+ref+'"'+a+'><v>'+val+'</v></c>';return x.slice(0,m.index)+n+x.slice(m.index+m[0].length)}
function exportXlsx(g){
  var msg=document.getElementById("xmsg");msg.className="msg";msg.textContent="جارٍ تجهيز الملف…";
  Promise.all([D.tpl?Promise.resolve(D.tpl):load("tpl").then(function(t){D.tpl=t;return t}),SA?Promise.resolve({save:function(o){var a=document.createElement("a");a.href=URL.createObjectURL(o.data);a.download=o.filename;document.body.appendChild(a);a.click();a.remove();return Promise.resolve()}}):claude.use("downloads")]).then(function(r){
    var dl=r[1];if(!dl)throw{code:"nodl"};if(!window.JSZip)throw{code:"nozip"};
    return JSZip.loadAsync(r[0][g],{base64:true}).then(function(z){
      var f=z.file("xl/worksheets/sheet1.xml");return f.async("string").then(function(x){
        var G=D.register[g],kk=g+(ui.typ==="t"?"t":""),st=regOf(kk),tt=S.tot[kk]||{};
        x=x.replace("__SCHOOL__",ui.typ==="t"?"{{school_t}}":"{{school_g}}");if(ui.typ==="t")x=x.replace(/ عام<\/t>/g," ت</t>");
        x=setc(x,"L7",tt.st||0);x=setc(x,"D8",tt.pa||0);
        G.progs.forEach(function(p){var row=st[p.r]||{},d=p.r+G.off;G.cls.forEach(function(c,k){var e=row[k];
          x=setc(x,col(4+k)+p.r,e?1:0);
          x=setc(x,col(4+4*k)+d,e&&e.p>0?1:(e?0:null));x=setc(x,col(5+4*k)+d,e&&e.p>0?e.p:null);x=setc(x,col(6+4*k)+d,e?(e.s?1:0):null);x=setc(x,col(7+4*k)+d,null)})});
        z.file("xl/worksheets/sheet1.xml",x);return planSheet(z,g).then(function(){return z.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",compression:"DEFLATE"})})})})
    .then(function(blob){afterExport("سجل رائد النشاط - "+(g==="low"?"الصفوف الأولية":"الصفوف العليا")+".xlsx",blob);return dl.save({filename:"سجل رائد النشاط - "+(g==="low"?"الصفوف الأولية":"الصفوف العليا")+(ui.typ==="t"?" (تحفيظ)":"")+".xlsx",data:blob})})
    .then(function(){msg.textContent="تم تجهيز الملف."})
  }).catch(function(err){var c=err&&err.code;msg.textContent=c==="nodl"?"التنزيل غير متاح في هذا العرض. افتح الصفحة من حسابك في Claude.":c==="nozip"?"تعذّر تحميل أداة إنشاء الملف. أعد فتح الصفحة.":"لم يُحفظ الملف."});
}

/* ---------- boot ---------- */
tab=hashTab();try{var st=sessionStorage.getItem("tab");if(st&&!location.hash){tab=st;sessionStorage.removeItem("tab")}}catch(e){}
render();
if(SA){try{rp=sessionStorage.getItem("rp")||""}catch(e){}sb("portal_state?id=eq.1&select=data").then(function(r){if(r&&r[0]&&r[0].data&&r[0].data.reg&&!dirty){S=r[0].data;if(!S.log)S.log=[];if(!S.partners)S.partners=[];render()}}).catch(function(){});try{var sp0=sessionStorage.getItem("sp");if(sp0)unlock(sp0).then(render).catch(function(){})}catch(e){}}
(SA?["register","comps"]:["register","comps","plan","wait","activity","schedule"]).forEach(function(n){load(n).then(function(d){D[n]=d;render()}).catch(function(){})});
try{if(sessionStorage.getItem("raid")==="1")can=true}catch(e){}render();
window.addEventListener("beforeunload",function(e){if(dirty){e.preventDefault();e.returnValue=""}});
})();
