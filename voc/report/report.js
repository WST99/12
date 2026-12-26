'use strict';
const shell=document.getElementById('shell');
let closed=false;
function closeReport(){
  closed=true;
  shell.replaceChildren();
  document.getElementById('sku').textContent='';
  location.replace('../../');
}
async function openTask(){
  const task=new URLSearchParams(location.search).get('task')?.toLowerCase();
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(task||'')){
    shell.textContent='报告链接缺少有效的任务编号。请返回用户洞察重新打开。';return;
  }
  const db=supabase.createClient(...window.publicConfig);
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){
    const link=document.createElement('a');link.href='../../';link.textContent='登录工作台';
    shell.replaceChildren('请先登录，再重新打开此链接。 ',link);return;
  }
  db.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'||(session&&session.user.id!==user.id))closeReport();
  });
  const {data:row,error}=await db.from('voc_tasks').select('asins,status,report_path')
    .eq('user_id',user.id).eq('id',task).maybeSingle();
  if(error)throw error;
  if(closed)return;
  if(!row){shell.textContent='任务不存在或当前账号无权查看。';return}
  document.getElementById('sku').textContent=row.asins;
  if(row.status!=='完成'){shell.textContent='任务状态为「'+row.status+'」，暂无可查看的报告。';return}
  if(!row.report_path){shell.textContent='本次空跑已完成，未生成报告。';return}
  if(!new RegExp('^voc/'+task+'-[a-f0-9]{32}[.]html$').test(row.report_path))throw Error();
  const {data:{session}}=await db.auth.getSession();
  if(!session?.access_token||session.user.id!==user.id||closed)return closeReport();
  shell.textContent='正在打开报告…';
  const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'};
  const result=await fetch('https://report-api.98pptt.com:18443/voc/report-link',{
    ...options,method:'POST',signal:AbortSignal.timeout(25000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
    body:JSON.stringify({task_id:task})
  });
  if(result.status===429){shell.textContent='打开次数过多，请稍后刷新。';return}
  if(!result.ok)throw Error();
  const url=new URL((await result.json()).url);
  if(url.origin!=='https://wst-tools-837.oss-cn-shenzhen.aliyuncs.com'||url.pathname!=='/'+row.report_path||
    url.username||url.password||!url.searchParams.get('x-oss-signature'))throw Error();
  if(closed)return;
  const file=await fetch(url,{...options,signal:AbortSignal.timeout(25000)});
  if(!file.ok)throw Error();
  const html=await file.text();
  if(closed)return;
  if(!/^<!doctype html>/i.test(html)||!html.includes('id="source"'))throw Error();
  const frame=document.createElement('iframe');
  frame.title='用户洞察报告';
  frame.setAttribute('sandbox','allow-scripts allow-downloads');
  frame.referrerPolicy='no-referrer';
  frame.srcdoc=html;
  document.body.classList.add('opened');
  shell.removeAttribute('role');
  shell.replaceChildren(frame);
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
openTask().catch(()=>{if(!closed)shell.textContent='暂时无法读取报告，请确认登录状态并刷新页面。'});
