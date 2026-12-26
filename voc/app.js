'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  if(cls) node.className=cls;
  return node;
};
const db=supabase.createClient(...window.publicConfig);
const states=['排队中','抓评论','标注中','生成报告','完成'];
const size=12, codes=[], dialog=$('settings'), input=$('asin'), choice=$('choose');
let user,page=0,busy=false,seq=0,timer,live=false,submitting=false;
function notice(text){
  $('notice').classList.toggle('success',text.startsWith('任务已')||text.startsWith('已合并'));
  $('notice').textContent=text;
}
function renderCodes(){
  $('codes').querySelectorAll('button').forEach(node=>node.remove());
  codes.forEach((code,i)=>{
    const tag=el('button',code+' ×','chip');
    tag.type='button';tag.setAttribute('aria-label','移除 '+code);
    tag.onclick=()=>{codes.splice(i,1);notice('');renderCodes();input.focus()};
    input.before(tag);
  });
  $('counter').textContent=codes.length+'/10';
  input.placeholder=codes.length?'继续输入 ASIN':'输入 ASIN，按空格或回车添加';
}
function collect(raw=input.value){
  const list=raw.trim().toUpperCase().split(/[\s+,，;；]+/).filter(Boolean);
  const merged=[...new Set([...codes,...list])];
  if(merged.length>10){notice('一次最多添加 10 个 ASIN。');return false}
  if(merged.some(code=>!/^[0-9A-Z]{10}$/.test(code))){
    notice('请检查 ASIN，每个 ASIN 需要 10 位英文字母或数字。');input.focus();return false;
  }
  notice(merged.length<codes.length+list.length?'已合并重复的 ASIN。':'');
  codes.splice(0,codes.length,...merged);input.value='';renderCodes();return true;
}
input.onkeydown=e=>{
  if(!e.isComposing && (e.key===' '||e.key==='Enter')) {e.preventDefault();collect()}
};
input.onpaste=e=>{
  const text=e.clipboardData.getData('text');
  if(!text.trim()||input.value.trim())return;
  e.preventDefault();if(!collect(text))input.value=text.replace(/[\r\n]+/g,' ');
};
const selected=()=>new FormData(choice).getAll('products');
function syncChoice(){
  const count=selected().length,amount=Number(choice.elements.amount.value);
  $('all').checked=count===codes.length;
  $('all').indeterminate=count>0&&count<codes.length;
  $('selected').textContent=count+'/'+codes.length+' 已选择';
  const target=count*amount;
  const pages=target/100*(choice.elements.scope.value==='asin_only'?3:1);
  $('cost').textContent=!count?'请至少选择一个商品':!amount?'请选择每个 ASIN 的评论条数':
    '目标 '+target+' 条 · 最多 '+pages+' 页 · 预计消耗 '+pages*25+' 次额度';
  $('submit').disabled=submitting||!count||!amount;
}
$('entry').onsubmit=e=>{
  e.preventDefault();if(!user||!collect())return;
  if(!codes.length){notice('请先输入至少一个 ASIN。');input.focus();return}
  choice.reset();$('problem').textContent='';
  $('title').textContent=$('site').selectedOptions[0].textContent+' · 包含 '+codes.length+' 个商品';
  $('products').replaceChildren(...codes.map(code=>{
    const label=el('label'),box=el('input');
    box.type='checkbox';box.name='products';box.value=code;box.checked=true;
    label.append(box,el('span',code));return label;
  }));
  syncChoice();dialog.showModal();
};
choice.onchange=syncChoice;
function checkAll(checked){
  $('products').querySelectorAll('input').forEach(box=>box.checked=checked);syncChoice();
}
$('all').onchange=()=>checkAll($('all').checked);
$('clear').onclick=()=>checkAll(false);
$('cancel').onclick=$('close').onclick=()=>{if(!submitting)dialog.close()};
dialog.oncancel=e=>{if(submitting)e.preventDefault()};
choice.onsubmit=async e=>{
  e.preventDefault();
  if(submitting||!user||!selected().length||!choice.reportValidity())return;
  const payload={asins:selected().join('+'),marketplace:$('site').value,
    review_count:Number(choice.elements.amount.value),review_scope:choice.elements.scope.value};
  submitting=true;$('problem').textContent='';
  choice.querySelectorAll('input,button').forEach(item=>item.disabled=true);
  $('submit').textContent='提交中…';
  try {
    const {data,error}=await db.from('voc_tasks').insert(payload).select().single();
    if(error||!data)throw error;
    dialog.close();notice('任务已提交，等待单独授权。当前未扣费。');
    ++seq;page=0;busy=false;
    $('listmsg').textContent='';$('cards').prepend(card(data));
    load();
  }catch{
    $('problem').textContent='未确认提交结果，请先关闭弹窗刷新任务列表，避免重复提交。';
  }finally{
    submitting=false;choice.querySelectorAll('input,button').forEach(item=>item.disabled=false);
    $('submit').textContent='提交任务';syncChoice();
  }
};

function card(row){
  const node=el('article',undefined,'task'),head=el('div',undefined,'taskhead');
  node.dataset.id=row.id;
  const done=row.status==='完成',failed=row.status==='失败';
  head.append(el('strong',row.asins.split('+').join(' + ')),el('em',row.status,done?'s0':failed?'s3':row.status==='排队中'?'':'s1'));
  const scope=row.review_scope==='asin_only'?'仅本 ASIN':'含变体评论';
  const meta=el('p',row.marketplace+'  ·  每个 ASIN '+row.review_count+' 条  ·  '+scope);
  const stamp=el('time',new Date(row.created_at).toLocaleString('zh-CN',{hour12:false}));
  stamp.dateTime=row.created_at;
  const sub=el('div',undefined,'sub');sub.append(stamp,el('small','已标注 '+row.annotated_count+' 条'));
  node.append(head,meta,sub);
  if(done&&row.report_path){
    const link=el('a','打开报告 →');link.href='report/?task='+encodeURIComponent(row.id);
    node.append(link);
  }else if(done){
    node.append(el('small','历史空跑，未生成报告'));
  }else if(failed){
    node.append(el('div',row.failure_reason||'处理失败，请检查任务。','failure'));
  }else{
    const progress=el('progress');progress.max=states.length;progress.value=states.indexOf(row.status)+1;
    progress.setAttribute('aria-label','任务阶段 '+row.status);node.append(progress);
  }
  return node;
}
async function load(){
  if(!user||busy)return;
  const request=++seq;busy=true;$('refresh').disabled=true;
  clearTimeout(timer);
  let active=true;
  try{
    const {data,error,count}=await db.from('voc_tasks').select('*',{count:'exact'})
      .eq('user_id',user.id).order('created_at',{ascending:false}).order('id').range(page*size,(page+1)*size-1);
    if(request!==seq)return;
    if(error)throw error;
    active=data.some(r=>r.status==='抓评论'||(!live&&['排队中','标注中','生成报告'].includes(r.status)));
    const pages=Math.max(1,Math.ceil(count/size));
    $('listmsg').textContent=data.length?'':'暂无报告，输入 ASIN 开始分析';
    $('cards').replaceChildren(...data.map(card));
    $('pager').hidden=pages<=1;$('page').textContent=(page+1)+' / '+pages;
    $('prev').disabled=page===0;$('next').disabled=page+1>=pages;
    $('sync').textContent=live?'实时更新':'自动刷新';
  }catch{
    if(request===seq)$('listmsg').textContent='任务列表暂时无法更新，请检查网络或刷新重试。';
  }finally{
    if(request===seq){
      busy=false;$('refresh').disabled=false;
      timer=setTimeout(()=>{if(!document.hidden)load()},active?1500:30000);
    }
  }
}
$('refresh').onclick=load;
$('prev').onclick=()=>{if(!busy&&page>0){page--;load()}};
$('next').onclick=()=>{if(!busy){page++;load()}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
$('logout').onclick=async()=>{
 const {error}=await db.auth.signOut({scope:'local'});
 if(error)notice('暂时无法退出，请稍后再试。');else location.replace('../');
};
async function start(){
  const {data,error}=await db.auth.getUser();
  if(error||!data.user){location.replace('../');return}
  user=data.user;$('email').textContent=user.email;
  db.auth.onAuthStateChange((ev,session)=>{
    if(ev==='SIGNED_OUT'||(session&&session.user.id!==user.id))location.replace('../');
  });
  $('analyze').disabled=false;
  load();
  db.channel('voc-'+user.id).on('postgres_changes',{
    event:'*',schema:'public',table:'voc_tasks',filter:'user_id=eq.'+user.id
  },()=>{if(!document.hidden)load()}).subscribe(state=>{
    live=state==='SUBSCRIBED';$('sync').textContent=live?'实时更新':'自动刷新';
  });
}
start().catch(()=>{$('listmsg').textContent='暂时无法连接工作台，请刷新页面。'});
