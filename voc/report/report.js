'use strict';
const shell=document.getElementById('shell');
async function openTask(){
  const task=new URLSearchParams(location.search).get('task');
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(task||'')) {
    shell.textContent='报告链接缺少有效的任务编号。请返回用户洞察重新打开。';return;
  }
  const db=supabase.createClient(...window.publicConfig);
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user) {
    const link=document.createElement('a'); link.href='../../';link.textContent='登录工作台';
    shell.replaceChildren('请先登录，再重新打开此链接。 ',link);return;
  }
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace('../../')});
  const {data:row,error}=await db.from('voc_tasks').select('asins,status,report_path')
    .eq('user_id',user.id).eq('id',task).maybeSingle();
  if(error) throw error;
  if(!row){shell.textContent='任务不存在或当前账号无权查看。';return}
  document.getElementById('sku').textContent=row.asins;
  if(row.status!=='完成'){shell.textContent='任务状态为「'+row.status+'」，暂无可查看的报告。';return}
  if(!row.report_path){shell.textContent='本次空跑已完成，未生成报告。';return}
  if(!row.report_path.startsWith('voc/'+task) || !/^voc\/[a-zA-Z0-9_-]+\.html$/.test(row.report_path))
    throw Error('报告路径异常');
  // 模块 3 才启用 VOC 私有报告签发，不能将私有路径当作 URL 或交给关键词签发服务。
  shell.textContent='已读取报告路径，报告展示将在模块 3 启用。';
}
openTask().catch(()=>{shell.textContent='暂时无法读取报告，请确认登录状态并刷新页面。'});
