const {createApp,h}=Vue
const icons={'课程问答':'MessagesSquare','章节练习':'PencilLine','错题复习':'NotebookTabs','学习日程':'CalendarDays','资料管理':'Library','题目核验':'ListChecks','账号权限':'Users','运行维护':'Settings'}
const app=createApp({
 data:()=>({hosted:!!window.labDemo,names:['C 语言程序设计','C++ 程序设计','Java 程序设计','操作系统','数据结构','计算机网络','计算机组成原理'],symbols:['Braces','CodeXml','Coffee','MonitorCog','Network','Globe','Cpu'],icons:{...icons,'课程中心':'LayoutGrid'},roles:['学生','教师','管理员'],hint:{课程中心:"选择课程，查看对应章节与学习内容",课程问答:'按章节查找依据，点击引用查看原文',章节练习:'按固定答案判卷，每题 1 分',错题复习:'保留每一次作答',学习日程:'确认后才会更新当前计划',资料管理:'先预览，再发布',题目核验:'逐项核对题干、选项、答案与出处',账号权限:'权限变更后须重新登录',运行维护:'仅显示最近 60 条操作记录'},
 s:{},id:'student',password:'',page:'',busy:false,err:'',ch:0,q:'',reply:null,ai:false,preview:null,kind:'单选',count:1,advanced:false,tasks:[],index:0,pick:null,feedback:null,token:'',tab:'错题本',filter:-1,edit:null,weak:false,authorized:false,allow:false,source:''}),
 computed:{
 units(){return this.s.groups[this.s.course]},
 menu(){let r=this.roles.indexOf(this.s.user.role);return [...(r<2?['课程中心']:[]),...Object.keys(icons).slice(...[[0,4],[4,6],[6,8]][r])]},
 doc(){return this.s.docs.find(d=>d.ch==this.ch)},
 task(){return this.tasks[this.index]},
 records(){let seen=new Set();return this.s.history.filter(x=>(this.filter<0||x.ch==this.filter)&&(this.tab!='错题本'||(!x.ok&&!seen.has(x.problem)&&seen.add(x.problem))))}
 },
 methods:{
 abc:i=>'ABCDEF'[i],
 message(v){this.err=v;clearTimeout(this.timer);this.timer=setTimeout(()=>this.err='',6500)},
 async api(op,data={}){
 this.busy=true;this.err=''
 try{
 data={course:this.s.course||0,...data}
 return await window.labDemo(op,data)
 }catch(e){this.message(e.name=='Error'?e.message:'服务未响应，请保留输入并重试。');throw e}finally{this.busy=false}
 },
 async refresh(){this.s=await this.api('state')||{};if(this.s.user&&!this.units.includes(this.ch))this.ch=this.units[0]},
 async change(op,p){let v=await this.api(op,p);await this.refresh();return v},
 async login(){this.s=await this.api('login',{id:this.id,password:this.password});this.password='';this.go(this.menu[0])},
 async logout(){await this.api('logout');location.reload()},
 async changeCourse(course,page,e){
 if(e)e.target.value=this.s.course
 if(!this.canLeave())return
 let next=await this.api('state',{course})
 if(!next)return
 this.s=next;this.ch=next.groups[course][0];this.q='';this.ai=false;this.reply=this.preview=this.feedback=this.edit=null
 this.tasks=[];this.authorized=this.allow=this.weak=false;this.source='';this.count=1;this.kind='单选';this.advanced=false
 if(this.$refs.file)this.$refs.file.value=''
 this.go(page)
 },
 canLeave(){return !(this.edit||(this.tasks.length&&!this.feedback))||confirm('离开后未保存的草案或本题选项会丢失，确认离开？')},
 go(n){if(!this.canLeave())return;this.page=n;this.err='';this.edit=null;this.tasks=[];this.filter=-1;this.tab='错题本';window.scrollTo(0,0)},
 view(d,line){this.preview={...d,line};this.$nextTick(()=>document.querySelector('.focus')?.scrollIntoView({block:'center'}))},
 authorize(t){if(!this.s.config.online||!this.s.key){this.message('管理员尚未启用模型或配置密钥。可使用本地功能。');return false}
 return confirm('本次向 DeepSeek 发送当前课程、章节、'+t+'。请先移除敏感内容。是否同意？')},
 async ask(){this.reply=null
 let consent=this.ai&&this.authorize('输入框中的问题（含代码）及最相关的一段讲义')
 this.reply=await this.api('ask',{ch:this.ch,question:this.q,ai:this.ai,consent})
 this.$nextTick(()=>document.querySelector('.result')?.scrollIntoView({block:'nearest'}));if(this.reply.id!==this.doc?.id){this.reply=null;await this.refresh();this.message('讲义已更新，请重新检索。')}},
 async quiz(ai){
 if(ai&&!this.authorize('本章首段讲义的前 600 字及题型，不含个人作答'))return
 const v=await this.api('quiz',{ch:this.ch,kind:this.kind,count:this.count,advanced:this.advanced,ai,consent:ai})
 if(v.pending)return this.message('已送教师核验，通过后可在题库中练习。')
 this.tasks=v;this.next(0)},
 next(i){this.index=i;this.token=crypto.randomUUID();this.pick=null;this.feedback=null},
 async submit(){if(this.pick==null)return this.message('请选择答案后再提交。')
 this.feedback=await this.api('submit',{id:this.task.id,parent:this.task.parent,picked:this.pick,token:this.token});await this.refresh()},
 redo(t){this.go('章节练习');this.ch=t.ch;this.tasks=[{id:t.problem,stem:t.stem,kind:t.kind,options:t.options,parent:t.parent||t.id}];this.next(0)},
 startPlan(){let day=n=>{let d=new Date();d.setDate(d.getDate()+n);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
 this.weak=false;this.edit=this.s.plan?JSON.parse(JSON.stringify(this.s.plan)):{goal:'复习'+this.s.chapters[this.ch],ch:this.ch,start:day(0),end:day(2),a:'19:00',b:'20:00',tasks:[]}},
 async draft(ai){if(ai&&!this.authorize('目标、章节及任务名称'+(this.weak?'和本章错答次数':'')))return
 if(this.edit.tasks.length&&!confirm('重新生成将替换草案任务，已保存版本不变。继续？'))return
 this.edit=await this.api('plan',{draft:true,ai,consent:ai,plan:this.edit,weak:this.weak})},
 async save(){if(confirm('确认用此草案作为当前日程？')){await this.change('plan',{confirm:true,plan:this.edit});this.edit=null}},
 async upload(){let f=this.$refs.file.files[0];if(this.hosted&&f&&f.size>102400)return this.message('体验版仅支持 100 KB 内的文本。');if(!f||f.size>10485760)return this.message('请选择 10 MB 以内的文件。')
 let r=new FileReader()
 r.onload=async()=>{let j=await this.change('upload',{title:f.name,file:r.result.split(',')[1],ch:this.ch,source:this.source,authorized:this.authorized,allow:this.allow});this.message(j.status=='待发布'?'解析完成，请预览并确认发布。':'解析失败，请核对格式或更换文字型文件。原版本不变。')}
 r.readAsDataURL(f)},
 async version(d,yes){if(confirm((yes?'发布后替换本章当前版本，旧版题目停止作答。':'停用后本章将无法检索与作答。')+'确认操作 '+d.title+' V'+d.ver+'？'))await this.change(yes?'publish':'retire',{id:d.id,confirm:true})},
 async review(t,yes){if(confirm(yes?'已核对全部选项、答案和依据，确认向学生开放？':'确认驳回此题？'))await this.change(yes?'approve':'reject',{id:t.id,confirm:true})},
 async account(u){if(confirm('将 '+u.id+' 设为'+u.role+'（'+(u.active?'启用':'停用')+'），原会话会立即失效。确认？'))await this.change('account',{...u,confirm:true});else await this.refresh()},
 async config(){if(confirm('更改全部课程的模型开关及等待时间？'))await this.change('config',{...this.s.config,confirm:true});else await this.refresh()},
 async backup(){if(confirm('在本机保存包含全部账号和学习数据的数据库副本？'))await this.change('backup',{confirm:true})},
 async restore(id){if(confirm('以 '+id+' 覆盖课程与学习数据？保留当前权限和恢复前副本，所有人须重新登录。')){await this.api('restore',{id,confirm:true});location.reload()}}
 },
 async mounted(){await this.refresh();if(this.s.user)this.go(this.menu[0])}
})
app.component('ico',{props:['n'],render(){const n=lucide.icons[this.n];return n?h('svg',{...n[1],width:19,height:19},n[2].map(t=>h(t[0],t[1]))):null}})
app.config.errorHandler=e=>console.debug('请求或页面操作未完成',e.name)
app.mount('#app')

