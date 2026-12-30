'use strict';
const $=s=>document.querySelector(s), app=$('#app'), page=document.body.dataset.page;
const home=new URL(page==='login'?'./':'../',location.href);
const go=p=>location.replace(new URL(p,home));
const db=supabase.createClient(...window.publicConfig);
const demo=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const paths={upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',refresh:'M20 9a8.5 8.5 0 1 0 0 7M20 3v6h-6',exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',plus:'M12 4v16M4 12h16',eye:'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3'};
const icon=k=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const logo='<div class="logo"><svg width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#235bf0"/><path fill="white" d="M7 21h5v7H7zm8-6h5v13h-5zm8-6h5v19h-5z"/><path d="m7 15 8-7h-5" fill="none" stroke="#9eeaff" stroke-width="2.5"/></svg>'+(page==='login'?'AI 工作台':'关键词作战中心')+'</div>';
function explain(e){
 const t=e.message||'';
 if(/invalid login/i.test(t))return '邮箱或密码不正确，请重新输入。';
 if(/not confirmed/i.test(t))return '请先点击邮箱中的验证链接。';
 if(/already registered/i.test(t))return '该邮箱已注册，请直接登录。';
 if(/rate.limit|seconds/i.test(t))return '操作频繁，请稍后重试。';
 if(/password/i.test(t))return '请使用更长、更复杂的密码。';
 if(/fetch|network/i.test(t))return '连接失败，请检查网络后重试。';
 return '请求未成功，请检查登录状态或稍后重试。';
}
function login(){
 document.body.className='login';
 app.innerHTML='<main class="gate">'+logo+'<div class="tabs"><button class="active">登录</button><button>注册</button></div><form><label>邮箱地址<input id="email" type="email" autocomplete="email" placeholder="请输入邮箱地址" required></label><label>密码<div class="pwd"><input type="password" id="pw" autocomplete="current-password" placeholder="请输入密码" required><button type="button" id="show" aria-label="显示或隐藏密码">'+icon('eye')+'</button></div></label><p role="status"></p><button class="primary" id="enter">登录 '+icon('arrow')+'</button></form></main><div class="foot">'+icon('lock')+'仅本人可查看自己的任务和报告</div>';
 let register=false;
 const msg=$('[role=status]'),btn=$('#enter'),pw=$('#pw');
 document.querySelectorAll('.tabs button').forEach((el,i)=>el.onclick=()=>{
 register=!!i;$('.active').classList.remove('active');el.classList.add('active');
 pw.autocomplete=i?'new-password':'current-password';pw.minLength=i?8:1;pw.placeholder=i?'至少 8 位字符':'请输入密码';msg.textContent='';btn.innerHTML=(i?'创建账号':'登录')+icon('arrow')});
 $('#show').onclick=()=>pw.type=pw.type==='password'?'text':'password';
 $('form').onsubmit=async e=>{
 e.preventDefault();if(btn.disabled)return;btn.disabled=true;msg.textContent='正在验证…';
 try{const info={email:$('#email').value.trim(),password:pw.value};
 const {data,error}=register?await db.auth.signUp({...info,options:{emailRedirectTo:home.href}}):await db.auth.signInWithPassword(info);
 if(error)throw error;
 if(data.session)go('./');else msg.textContent='请查收验证邮件，完成验证后登录。';
 }catch(e){msg.textContent=explain(e)}finally{btn.disabled=false}};
}
function header(user){
 app.innerHTML='<header><div class="wrap">'+logo+'<div class="account">'+(demo?'<b>本地演示 · 虚拟数据</b>':'<span>'+esc(user.email)+'</span>')+'<button id="exit">'+icon('exit')+(demo?'返回登录':'退出')+'</button></div></div></header><main class="wrap"></main>';
 $('#exit').onclick=async()=>{if(!demo){const {error}=await db.auth.signOut({scope:'local'});if(error)return alert(explain(error))}go('./')};
}
const table='keyword_tasks',size=10;
function tool(user){
 window.AIWorkbench?.mount('tool');
 $('main').innerHTML='<section><h2>'+icon('plus')+'新建分析任务</h2><form class="submit"><label>商品 ASIN<input id="asin" maxlength="10" placeholder="例如 B09V366BDY" required autocomplete="off"></label><label>广告搜索词报表<span class="drop">'+icon('upload')+'<span id="filename">选择或拖入文件</span><small>XLSX / CSV · ≤ 10 MB</small><input type="file" accept=".xlsx,.csv" id="file" aria-label="广告报表" required></span></label><button class="primary" id="submit">提交分析 '+icon('arrow')+'</button></form><p role="status"></p></section><section class="tasks"><div class="bar"><h2>'+icon('list')+'我的任务</h2><div class="tools"><small>每 30 秒自动刷新</small><button id="refresh">'+icon('refresh')+'刷新</button></div></div><div id="rows">正在加载…</div><div class="bar pager"><small id="count"></small><div><button id="prev">上一页</button><span id="number"></span><button id="next">下一页</button></div></div></section>';
 let n=0,seq=0;
 const asin=$('#asin'),file=$('#file'),msg=$('[role=status]'),btn=$('#submit');
 $('.submit').insertAdjacentHTML('afterbegin','<label>商品上线时长<select id="listedStage" required><option value="">请选择上线时长</option><option value="0_3">0–3 个月</option><option value="3_6">3–6 个月</option><option value="6_plus">6 个月以上</option></select></label><label>广告报表开始日期<input id="reportStart" type="date" required></label><label>广告报表结束日期<input id="reportEnd" type="date" required></label><label>已确认高度相关的搜索词<textarea id="relevantWords" placeholder="每行一个，留空表示尚未确认" rows="3"></textarea></label>');
 function stageFromDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '';
  const start=new Date(value+'T00:00:00Z'),now=new Date();
  if(!Number.isFinite(+start)||start.toISOString().slice(0,10)!==value||start>now)return '';
  const after=n=>{
   const d=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+n,1));
   const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
   d.setUTCDate(Math.min(start.getUTCDate(),last));return d;
  };
  return now<after(3)?'0_3':now<after(6)?'3_6':'6_plus';
 }
 const asinLabel=asin.closest('label');
 asinLabel.outerHTML='<div class="asin-list-field"><label>商品 ASIN</label><div id="asinRows"><div class="asin-entry"><span>自己</span><input id="asin" data-role="self" maxlength="10" placeholder="例如 B09V366BDY" required autocomplete="off" aria-label="自己 ASIN"></div></div><button type="button" id="addCompetitor">'+icon('plus')+'添加竞对</button><small>竞对对比请选择 3～5 家，每行一个 ASIN。</small><small id="sourceHint"></small></div>';
 $('.asin-list-field').insertAdjacentHTML('afterend','<label>核心关键词（选填）<input id="coreKeyword" maxlength="200" placeholder="留空使用总表流量最高的词"></label>');
 const ownInput=$('#asin'),asinRows=$('#asinRows'),addCompetitor=$('#addCompetitor');
 let sourceTask=null;
 function addCompetitorRow(value=''){
  if(asinRows.querySelectorAll('[data-role=competitor]').length>=5)return;
  const row=document.createElement('div');row.className='asin-entry';
  row.innerHTML='<span>竞对</span><input data-role="competitor" maxlength="10" required autocomplete="off" aria-label="竞对 ASIN"><button type="button" aria-label="移除此竞对">移除</button>';
  row.querySelector('input').value=value;
  row.querySelector('button').onclick=()=>{row.remove();addCompetitor.disabled=false};
  asinRows.append(row);addCompetitor.disabled=asinRows.querySelectorAll('[data-role=competitor]').length>=5;
 }
 addCompetitor.onclick=()=>addCompetitorRow();
 asinRows.oninput=e=>{
  if(!e.target.matches('input'))return;
  e.target.value=e.target.value.toUpperCase().trim();
  msg.textContent=e.target.value&&!/^B0[A-Z0-9]{8}$/.test(e.target.value)?'ASIN 应为 B0 开头的 10 位字母或数字。':'';
  if(e.target===ownInput)$('#sourceHint').textContent=sourceTask&&sourceTask.asin===ownInput.value?'已关联来源任务，将复用西柚留底。':'';
 };
 const sourceId=new URLSearchParams(location.search).get('source_task');
 if(sourceId){
  btn.disabled=true;
  (async()=>{
   try{
    if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sourceId))throw Error('source');
    const {data,error}=await db.from(table).select('id,asin,listed_at,listed_stage,report_start,report_end,relevant_keywords,status').eq('id',sourceId).eq('user_id',user.id).maybeSingle();
    if(error||!data||data.status!=='已完成')throw Error('source');
    sourceTask=data;ownInput.value=data.asin;
    $('#listedStage').value=data.listed_stage||stageFromDate(data.listed_at);$('#reportStart').value=data.report_start||'';$('#reportEnd').value=data.report_end||'';
    $('#relevantWords').value=(data.relevant_keywords||[]).join('\n');
    $('#sourceHint').textContent='已关联来源任务，将复用西柚留底。';
    const preset=[...new Set((new URLSearchParams(location.search).get('competitors')||'').split(',').filter(x=>/^B0[A-Z0-9]{8}$/.test(x)&&x!==data.asin))];
    if(preset.length<=5)preset.forEach(addCompetitorRow);
    msg.textContent='请核对 ASIN、报表日期，并上传本次广告报表。';
   }catch{msg.textContent='来源任务无法读取，请从有效的来源任务链接重新打开。';return}
   btn.disabled=false;
  })();
 }
 $('.submit').insertAdjacentHTML('afterend','<p>观察期请上传从首次观察日起累计至报表结束日的广告数据，并如实填写报表日期。</p>');
 if(!demo) $('.submit').insertAdjacentHTML('beforebegin','<p>美国站 · 每次分析流量前 20 个关键词。提交后自动排队处理，可在下方查看进度。</p>');
 function valid(){return /^B0[A-Z0-9]{8}$/.test(ownInput.value)}
 function validFile(f){return f&&/\.(csv|xlsx)$/i.test(f.name)&&f.size>0&&f.size<=10485760}
 file.onchange=()=>{$('#filename').textContent=file.files[0]?.name||'选择或拖入文件';msg.textContent=validFile(file.files[0])?'':'请选择不超过 10 MB 的非空 XLSX 或 CSV 文件。'};
 $('form').onsubmit=async e=>{
 e.preventDefault();if(btn.disabled)return;
 const f=file.files[0],code=ownInput.value;
 const asin_entries=[...asinRows.querySelectorAll('input')].map(x=>({asin:x.value.trim(),role:x.dataset.role}));
 const competitors=asin_entries.filter(x=>x.role==='competitor');
 if(asin_entries.some(x=>!/^B0[A-Z0-9]{8}$/.test(x.asin))||new Set(asin_entries.map(x=>x.asin)).size!==asin_entries.length)return msg.textContent='请检查所有 ASIN，且不要重复填写。';
 if(competitors.length!==0&&(competitors.length<3||competitors.length>5))return msg.textContent='竞对对比需填写 3～5 家竞对。';
 const core_keyword=$('#coreKeyword').value.trim()||null;
 const source_task_id=sourceTask&&sourceTask.asin===code?sourceTask.id:null;
 if(competitors.length&&!source_task_id)return msg.textContent='请从已完成任务的竞对对比链接打开表单，以复用西柚留底。';
 const listed_stage=$('#listedStage').value,relevant_keywords=[...new Set($('#relevantWords').value.split(/\n/).map(s=>s.trim()).filter(Boolean))];
 const report_start=$('#reportStart').value,report_end=$('#reportEnd').value,today=new Date().toISOString().slice(0,10);
 if(!report_start||!report_end||report_start>report_end||report_end>today)return msg.textContent='请检查广告报表起止日期。';
 if(!['0_3','3_6','6_plus'].includes(listed_stage)||relevant_keywords.length>500||relevant_keywords.some(s=>s.length>200))return msg.textContent='请选择上线时长并检查相关词名单。';
 if(!valid()||!validFile(f))return msg.textContent='请检查 ASIN 和报表格式。';
 if(demo)return msg.textContent='本地演示不会上传数据，请返回登录后提交。';
 btn.disabled=true;msg.textContent='正在上传报表…';
 try{
 const id=crypto.randomUUID(),path=user.id+'/'+id+'.'+f.name.split('.').pop().toLowerCase();
 const up=await db.storage.from('keyword-inbox').upload(path,f,{upsert:false});
 if(up.error)throw up.error;
 msg.textContent='正在登记任务…';
 const {error}=await db.from(table).insert({id,user_id:user.id,asin:code,report_path:path,status:'待处理',listed_at:null,listed_stage,report_start,report_end,relevant_keywords,asin_entries,core_keyword,source_task_id});
 if(error)throw error;
 e.target.reset();$('#filename').textContent='选择或拖入文件';msg.textContent='已提交 '+code+'，请在下方查看进度。';n=0;load();
 }catch(e){msg.textContent=explain(e)+' 请先刷新列表确认提交结果。'}finally{btn.disabled=false}};
 async function load(){
 const req=++seq;$('#refresh').disabled=true;
 try{
 const {data,count,error}=demo?{data:demo.rows.slice(n*size,n*size+size),count:demo.rows.length}:await db.from(table).select('id,asin,status,created_at,failure_reason,report_url',{count:'exact'}).eq('user_id',user.id).order('created_at',{ascending:false}).order('id').range(n*size,n*size+size-1);
 if(req!==seq)return;if(error)throw error;
 const pages=Math.max(1,Math.ceil(count/size));if(n>=pages){n=pages-1;return load()}
 $('#rows').innerHTML=data.length?'<div class="row head"><span>提交时间</span><span>商品 ASIN</span><span>任务状态</span><span>操作</span></div>'+data.map(r=>{
 const i=['已完成','进行中','待处理','失败'].indexOf(r.status);
 const href='../report/?task='+encodeURIComponent(r.id)+(demo?'&preview=1':'');
 return '<div class="row"><time>'+new Date(r.created_at).toLocaleString('sv-SE').slice(0,16)+'</time><strong>'+esc(r.asin)+'</strong><div><em class="s'+i+'">'+esc(r.status)+'</em>'+(i===3?'<small>'+esc(r.failure_reason||'处理失败')+'</small>':'')+'</div>'+(i===0&&r.report_url?'<a href="'+href+'">查看报告 '+icon('arrow')+'</a>':'<small>'+(i===0?'暂无报告':'—')+'</small>')+'</div>'}).join(''):'<div class="empty">还没有任务，提交报表后会在这里显示进度。</div>';
 $('#count').textContent='共 '+count+' 条任务';$('#number').textContent=(n+1)+' / '+pages;$('#prev').disabled=!n;$('#next').disabled=n+1>=pages;
 }catch(e){$('#rows').textContent=explain(e)}finally{if(req===seq)$('#refresh').disabled=false}}
 $('#prev').onclick=()=>{if(n>0)n--;load()};$('#next').onclick=()=>{n++;load()};$('#refresh').onclick=load;
 load();setInterval(()=>{if(!document.hidden)load()},30000);
}
async function report(user){
 const id=new URLSearchParams(location.search).get('task');
 $('main').innerHTML='<div class="reportbar"><a href="../tool/'+(demo?'?preview=1':'')+'">'+icon('back')+'返回工具页</a><h2>关键词作战总表</h2><strong></strong></div><div id="result">正在加载报告…</div>';
 const result=$('#result');
 try{
 if(!/^[a-f0-9-]{36}$/i.test(id||''))throw Error();
 const {data:r,error}=demo?{data:demo.rows.find(x=>x.id===id)}:await db.from(table).select('asin,status,report_url').eq('user_id',user.id).eq('id',id).maybeSingle();
 if(error||!r||r.status!=='已完成'||!r.report_url)throw Error();
 $('.reportbar strong').textContent=r.asin;
 let html;
if(demo)html=demo.html;
else{
 if(/^keyword-tool\/reports\/[a-z0-9-]{32,128}\.html$/.test(r.report_url)){
  const res=await fetch(
   'https://wst-tools-837.oss-cn-shenzhen.aliyuncs.com/'+r.report_url,
   {cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}
  );
  if(res.ok)html=await res.text();
  else if(res.status!==403)throw Error();
 }
 for(let retry=0;!html&&retry<2;retry++){
 const {data:{session}}=await db.auth.getSession();
 if(!session?.access_token)throw Error();
 const response=await fetch('https://report-api.98pptt.com:18443/report-link',{
 method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
 body:JSON.stringify({task_id:id}),cache:'no-store',credentials:'omit',
 referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000)
 });
 if(!response.ok)throw Error();
 const data=await response.json();
 if(!data?.url)throw Error();
 const u=new URL(data.url);
 if(!/^https:\/\/[a-z0-9-]+\.oss-cn-shenzhen\.aliyuncs\.com$/.test(u.origin)||!u.pathname.startsWith('/keyword-tool/reports/')||!u.search)throw Error();
 const res=await fetch(u,{cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit',redirect:'error'});
 if(res.status===403&&!retry)continue;
 if(!res.ok)throw Error();html=await res.text();break;
 }}
 if(!html)throw Error();
 const frame=document.createElement('iframe');frame.title='关键词数据明细';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src '+ "'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"+'">'+html;
 result.replaceChildren(frame);
 }catch{result.textContent='报告暂不可用，请确认任务已完成且属于当前账号，再刷新重试。'}
}
async function start(){
 if(demo&&page!=='login'){header({});return page==='tool'?tool({}):report({})}
 const {data:{session}}=await db.auth.getSession();
 if(!session)return page==='login'?login():go('./');
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)return page==='login'?login():go('./');
 db.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')go('./')});
 header(user);
 if(page==='login'){
  if(!window.AIWorkbench)return go('tool/');
  return window.AIWorkbench.mount('home');
 }
 return page==='tool'?tool(user):report(user)
}
start().catch(()=>app.textContent='暂时无法连接，请稍后刷新。')
