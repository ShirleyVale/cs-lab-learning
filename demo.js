// GitHub Pages 体验模式。每个浏览器独立保存模拟账号和练习数据，不收集凭据。
(() => {
const key='cs-lab-public-v1', id=()=>crypto.randomUUID(), stamp=()=>new Date().toLocaleString('zh-CN',{hour12:false})
const check=(v,msg)=>{if(!v)throw Error(msg)}
const {chapters,groups,courses,lessons,bank,examples}=window.content
const load=()=>JSON.parse(localStorage.getItem(key)||'null')||{
 users:[['student','林同学','学生'],['teacher','课程教师','教师'],['admin','系统管理员','管理员'],['student2','陈同学','学生']].map(([id,name,role])=>({id,name,role,active:1,rev:1})),
 docs:chapters.map((t,ch)=>({ch,id:'v1-'+ch,ver:1,title:t+'讲义',body:lessons[ch].join('\n'),state:'生效',source:'自编演示资料'})),
 history:[],plans:{},logs:[],backups:{},rev:1
}
function vector(t){
 let z=t.toLowerCase(),v=new Set(z.match(/\*[a-z]+|[a-z_]{2,}|==|<=|&&|\|\||\[\d+\]|\\0/g)||[])
 for(let i=1;i<z.length;i++){let k=z.slice(i-1,i+1);if(/^[一-龥]{2}$/.test(k)&&!'什么 为什么 怎么 一个 可以 这个 如何 时候 是否 这里 得到 使用 发生 解释'.includes(k))v.add(k)}
 return v
}
window.labDemo=async (op,p)=>{
 const d=load(),c=p.course||0,units=groups[c],ch=p.ch??units[0]
 const session=JSON.parse(sessionStorage.getItem(key)||'{}')
 let u=d.users.find(x=>x.id===session.id&&x.active&&x.rev===session.rev&&session.epoch===d.rev)
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(d))}catch{throw Error('浏览器存储空间不足，未保存。')}}
 if(op==='logout'){sessionStorage.removeItem(key);return {}}
 if(op==='login'){
  u=d.users.find(x=>x.id===p.id&&x.active)
  check(u,'该演示身份已停用。')
  sessionStorage.setItem(key,JSON.stringify({id:u.id,rev:u.rev,epoch:d.rev}))
 }
 if(!u){if(op==='state')return {};sessionStorage.removeItem(key);location.reload();return}
 const planKey=u.id+'-'+c,plan=d.plans[planKey]
 const docs=d.docs.filter(x=>units.includes(x.ch)),live=docs.filter(x=>x.state==='生效').sort((a,b)=>a.ch-b.ch)
 const history=d.history.filter(x=>units.includes(x.ch)&&x.owner===u.id).map(h=>({...h,state:live.some(x=>x.id===h.doc)?'生效':'停用'}))
 if(op==='state'||op==='login')return {user:u,course:c,courses,groups,chapters,examples,docs:u.role==='教师'?docs:live,history,plan,pending:[],users:d.users,backups:Object.keys(d.backups).reverse(),logs:d.logs,config:{online:false}}
 const doc=live.find(x=>x.ch===ch)
 const list=(kind,x)=>bank[x.ch][kind].filter(t=>x.body.split('\n').includes(t.reason)).map(t=>({...t,id:x.id+'_'+t.key,kind}))
 if(u.role==='学生'){
 if(op==='ask'){
  check(p.question.trim(),'请先填写问题。');let q=vector(p.question),best=0,result
  doc?.body.split('\n').forEach((t,i)=>{let v=vector(t),score=[...v].filter(k=>q.has(k)).length/Math.sqrt(1+v.size)
  if(score>best){best=score;result={id:doc.id,line:i+1,quote:t}}})
  check(best,'本章依据不足，请更换章节或补充知识点。');return result
 }
 if(op==='quiz'){
  check(doc,'本章没有生效讲义。');let a=list(p.kind,doc);if(p.advanced)a.reverse()
  check(a.length,'本版尚无核验题，请选择其他章节。')
  return a.slice(0,p.count).map(({id,kind,stem,options})=>({id,kind,stem,options}))
 }
 if(op==='submit'){
  let old=history.find(h=>h.token===p.token&&h.problem===p.id);if(old)return old
  for(let x of live){
   let q=[...list('单选',x),...list('判断',x)].find(t=>t.id===p.id)
   if(!q)continue
   check(Number.isInteger(p.picked)&&q.options[p.picked],'请补充答案。')
   const h={...q,id:id(),doc:x.id,ver:x.ver,ch:x.ch,owner:u.id,problem:q.id,title:x.title,stamp:stamp(),parent:p.parent,picked:p.picked,ok:q.answer[0]===p.picked,token:p.token}
   d.history.unshift(h);save();return h
  }
  throw Error('题目已失效。')
 }
 if(op==='plan'){
  let x=JSON.parse(JSON.stringify(p.plan)),{start,end,a,b,goal,ch}=x
  const mins=t=>+t.slice(0,2)*60 + +t.slice(3),clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
  check(units.includes(ch)&&goal.trim()&&start&&end&&start<=end&&a&&b&&a<b,'请检查目标、日期与时间范围。')
  if(p.draft){
   let names=['阅读'+chapters[ch]+'讲义','完成章节练习','复查错因并总结']
   if(p.weak&&history.some(x=>x.ch===ch&&!x.ok))names.splice(1,0,'重做本章错题')
   let days=Math.min(names.length,(Date.parse(end)-Date.parse(start))/86400000+1)
   check(days*Math.floor((mins(b)-mins(a))/15)>=names.length,'时间不足，每项需 15 分钟。')
   x.tasks=names.map((name,i)=>{let t=mins(a)+15*Math.floor(i/days);return {name,day:new Date(Date.parse(start)+i%days*86400000).toISOString().slice(0,10),a:clock(t),b:clock(t+15),done:false}}).sort((l,r)=>l.day.localeCompare(r.day));return x
  }
  check(x.tasks.length&&p.confirm&&x.id===plan?.id,'至少安排一项任务，计划变更后请刷新。')
  x.tasks.forEach((t,i)=>{check(t.name.trim()&&t.day>=start&&t.day<=end&&t.a>=a&&t.b<=b&&t.a<t.b,'请检查任务名称和时间范围。')
   check(!x.tasks.slice(0,i).some(v=>v.day===t.day&&v.a<t.b&&v.b>t.a),t.day+' 的任务时间冲突，请调整。')})
  x.id=(plan?.id||0)+1;d.plans[planKey]=x;save();return x
 }
 if(op==='done'){check(plan?.id===p.id,'日程已更新。');plan.tasks[p.i].done=p.done;save();return {}}
 }
 if(u.role==='教师'){
  if(op==='upload'){
   check(p.authorized&&p.source.trim()&&/\.(txt|md)$/i.test(p.title),'体验版请选择已授权 TXT 或 MD 文件，并注明来源。')
   let body=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(p.file),x=>x.charCodeAt(0))).trim().replace(/\r/g,'')
   check(body.length>=5,'文本过短，请更换文件。')
   d.docs.unshift({id:id(),ch,ver:Math.max(...docs.filter(x=>x.ch===ch).map(x=>x.ver))+1,state:'待发布',title:p.title,source:p.source,body})
   save();return {status:'待发布'}
  }
  if(['publish','retire'].includes(op)&&p.confirm){
   let item=docs.find(x=>x.id===p.id);check(item,'请重新选择版本。')
   live.filter(x=>x.ch===item.ch).forEach(x=>x.state='停用')
   if(op==='publish')item.state='生效'
   save();return {}
  }
 }
 if(u.role==='管理员'&&p.confirm){
  let target=p.id||stamp()+'-'+id().slice(0,4)
  if(op==='backup')d.backups[target]={docs:d.docs,plans:d.plans,history:d.history}
  else if(op==='restore'){
   check(d.backups[target],'未找到此备份。')
   d.backups[stamp()+'-'+id().slice(0,4)]={docs:d.docs,plans:d.plans,history:d.history}
   Object.assign(d,d.backups[target]);d.rev++
  }else if(op==='account'){
   let x=d.users.find(x=>x.id===target&&x.id!==u.id);check(x,'账号无效。')
   Object.assign(x,{role:p.role,active:p.active,rev:x.rev+1})
  }else throw Error('请在完整版操作。')
  d.logs.unshift({id:id().slice(0,8),who:u.id,act:op,status:'成功',target,stamp:stamp()});save();return {}
 }
 throw Error('请检查当前权限。')
}
})()
