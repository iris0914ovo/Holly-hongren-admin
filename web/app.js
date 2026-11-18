const pages=[['总览','dashboard'],['每日结果','results'],['待审核','pending_review'],['候选池','pool'],['待触达','ready'],['已触达，等待回复','contacted'],['已拒绝','rejected'],['已合作红人','collaborated'],['历史档案','legacy'],['话术','templates']];
const statusNames={ready:'待触达',pending_review:'待审核',pool:'候选池',contacted:'已触达，等待回复',rejected:'已拒绝',accepted:'已合作',qualified:'符合要求'};
let workflowStore='',workflowDate='';
let page='dashboard',tab='qualified',loadId=0,calendarMonth='',calendarDates=new Set(),currentRole='viewer',selectedDate=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'});
const $=selector=>document.querySelector(selector);
const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text??'';return node};
const dateText=value=>{const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return match?`${match[1]}年${match[2]}月${match[3]}日`:(value||'暂无数据')};
function todayResults(){selectedDate=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'});calendarMonth=selectedDate.slice(0,7);$('#date-button').textContent=dateText(selectedDate);$('#batch').replaceChildren();$('#calendar').hidden=true}
async function api(path,options){const response=await fetch('/api/'+path,options),body=await response.json();if(!response.ok)throw Object.assign(Error(body.error||'请求失败'),{detail:body});return body;}
function setNav(){
  const nav=$('#nav');nav.replaceChildren();
  const groups=[['工作台',pages.slice(0,2)],['流程',pages.slice(2,7)],['资料',pages.slice(7)]];
  for(const [name,items] of groups){
    const group=el('div');group.className='nav-group';group.append(el('p',name));
    for(const [label,key] of items){
      const button=el('button');button.className=page===key?'active':'';
      const number=String(pages.findIndex(item=>item[1]===key)+1).padStart(2,'0');
      button.append(el('span',number),el('span',label));
      button.onclick=()=>{page=key;if(key==='results')todayResults();setNav();load()};group.append(button);
    }
    nav.append(group);
  }
}
function monthShift(offset){const [year,month]=calendarMonth.split('-').map(Number);const next=new Date(year,month-1+offset,1);calendarMonth=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`;fetchCalendar()}
async function fetchCalendar(){const month=calendarMonth,store=$('#store').value;const data=await api(`calendar?store=${encodeURIComponent(store)}&month=${month}`);if(month!==calendarMonth||store!==$('#store').value)return;calendarDates=new Set(data);drawCalendar()}
function drawCalendar(){const box=$('#calendar');box.replaceChildren();const [year,month]=calendarMonth.split('-').map(Number);const head=el('div');head.className='calendar-head';const previous=el('button','‹'),next=el('button','›');previous.setAttribute('aria-label','上个月');next.setAttribute('aria-label','下个月');previous.onclick=()=>monthShift(-1);next.onclick=()=>monthShift(1);head.append(previous,el('strong',`${year}年${String(month).padStart(2,'0')}月`),next);box.append(head);const grid=el('div');grid.className='calendar-grid';for(const day of ['一','二','三','四','五','六','日']){const label=el('span',day);label.className='weekday';grid.append(label)}const first=(new Date(year,month-1,1).getDay()+6)%7;for(let i=0;i<first;i++)grid.append(el('span'));const count=new Date(year,month,0).getDate();for(let i=1;i<=count;i++){const date=`${calendarMonth}-${String(i).padStart(2,'0')}`,button=el('button',String(i));button.className='day'+(date===selectedDate?' selected':'');button.setAttribute('aria-label',dateText(date)+(calendarDates.has(date)?'，有运行记录':'，无运行记录'));if(calendarDates.has(date)){const dot=el('span');dot.className='run-dot';button.append(dot)}button.onclick=()=>{selectedDate=date;$('#date-button').textContent=dateText(date);$('#calendar').hidden=true;$('#batch').replaceChildren();drawCalendar();load()};grid.append(button)}box.append(grid)}
function setupCalendar(){calendarMonth=selectedDate.slice(0,7);$('#date-button').textContent=dateText(selectedDate);$('#date-button').onclick=()=>{$('#calendar').hidden=!$('#calendar').hidden;if(!$('#calendar').hidden)fetchCalendar().catch(showError)};document.addEventListener('click',event=>{if(!event.target.closest('#date-picker'))$('#calendar').hidden=true})}
function showError(error){$('#content').textContent=error.message;$('#content').className='error'}
async function load(){const id=++loadId,store=$('#store').value;$('#title').textContent=page==='dashboard'?'红人运行工作流':pages.find(item=>item[1]===page)[0];$('#filters').hidden=page==='dashboard'||page==='templates'||['ready','contacted','rejected'].includes(page);$('#date-picker').hidden=page!=='results';$('#batch').hidden=page!=='results';$('#tabs').replaceChildren();$('#content').replaceChildren();$('#content').className='';try{let data,rows;if(page==='dashboard'){data=await api('dashboard');if(id===loadId)renderDashboard(data);return}if(page==='templates'){data=await api('templates');if(id===loadId)renderTemplates(data);return}if(page==='legacy'){data=await api(`legacy-history?store=${encodeURIComponent(store)}`);if(id===loadId)renderLegacy(data);return}if(page==='collaborated'){data=await api(`collaborations?store=${encodeURIComponent(store)}`);if(id===loadId)renderCollaborations(data);return}if(page==='results'){data=await api(`results?store=${encodeURIComponent(store)}&date=${selectedDate}${$('#batch').value?'&batch='+encodeURIComponent($('#batch').value):''}`);if(id!==loadId)return;$('#batch').replaceChildren();data.batches.forEach((item,index)=>{const option=el('option',`第 ${data.batches.length-index} 批`);option.value=item.id;$('#batch').append(option)});if(data.selected_batch)$('#batch').value=data.selected_batch;for(const [label,key] of [['符合要求','qualified'],['待审核','pending_review']]){const button=el('button',label);button.className=tab===key?'active':'';button.onclick=()=>{tab=key;load()};$('#tabs').append(button)}rows=data.rows.filter(row=>row.result===tab)}else if(['ready','contacted','rejected'].includes(page)){const stores=[...$('#store').options];const all=await Promise.all(stores.map(async option=>(await api(`queue?store=${encodeURIComponent(option.value)}&status=${page}`)).map(row=>({...row,store:option.value,storeName:option.textContent}))));if(id!==loadId)return;renderWorkflow(all.flat());return}else{rows=await api(`queue?store=${encodeURIComponent(store)}&status=${page}`);if(id!==loadId)return}renderRows(rows)}catch(error){if(id===loadId)showError(error)}}
function linkCell(url,label){const cell=el('td');if(url){const link=el('a',label||url);link.href=url;link.target='_blank';link.rel='noopener noreferrer';cell.append(link)}return cell}
function tableOf(headers,rows){const table=el('table'),head=el('thead'),headRow=el('tr');headers.forEach(label=>headRow.append(el('th',label)));head.append(headRow);table.append(head);const body=el('tbody');rows.forEach(row=>body.append(row));table.append(body);return table}
function renderLegacy(rows){const content=$('#content');if(!rows.length){content.textContent='暂无记录';return}content.append(tableOf(['主页','首次发现','最近记录','原始触达状态'],rows.map(row=>{const tr=el('tr');tr.append(linkCell(row.original_url),el('td',dateText(row.first_seen_at)),el('td',dateText(row.last_reported_at)),el('td',row.contact_status==='历史来源记录'?'历史来源记录，触达状态待确认':'触达状态待确认'));return tr})))}
function renderCollaborations(rows){document.querySelector('#filters').hidden=true;const content=$('#content');if(!rows.length){content.textContent='暂无已确认的合作记录';return}content.append(tableOf(['红人','主页','店铺','历史转化金额（币种待确认）'],rows.map(row=>{const tr=el('tr');tr.append(el('td',row.handle||'—'),linkCell(row.original_url),el('td',row.store_name||'待确认'),el('td',row.sales_amount==null?'暂无数据':`${row.sales_amount} ${row.currency||''}`.trim()));return tr})))}
function renderTemplates(rows){const content=$('#content');content.className='templates';if(!rows.length){content.textContent='暂无话术';return}for(const row of rows){const article=el('article');article.className='template-card';article.append(el('h3',row.title),el('pre',row.body));const button=el('button','复制');button.className='action';button.onclick=async()=>{await navigator.clipboard.writeText(row.body);button.textContent='已复制'};article.append(button);content.append(article)}}
function animateNumber(node,value){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){node.textContent=String(value);return}
  const start=performance.now(),duration=700;
  const frame=time=>{if(!node.isConnected)return;const ratio=Math.min((time-start)/duration,1);node.textContent=String(Math.round(value*(1-Math.pow(1-ratio,3))));if(ratio<1)requestAnimationFrame(frame)};
  requestAnimationFrame(frame);
}
function renderDashboard(data){
  const content=$('#content');content.replaceChildren();content.className='dashboard';
  const hero=el('section');hero.className='hero';
  const heroTop=el('div');heroTop.className='hero-top';heroTop.append(el('span','WORKSPACE / OVERVIEW'),el('span','三店实时汇总'));
  const heroMain=el('div');heroMain.className='hero-main';
  const heroCopy=el('div');heroCopy.append(el('p','已入库红人（按店铺统计）'));
  const number=el('strong','0');animateNumber(number,data.total);heroCopy.append(number);
  heroMain.append(heroCopy);hero.append(heroTop,heroMain);content.append(hero);
  const metrics=el('div');metrics.className='metric-grid';
  for(const [label,value,key] of [['符合要求',data.qualified,'results'],['待审核',data.pending,'pending_review'],['待触达',data.ready,'ready'],['已触达',data.contacted,'contacted']]){
    const button=el('button');button.className='metric';
    button.append(el('span',label));const count=el('strong','0');animateNumber(count,value);button.append(count,el('i','↗'));
    button.onclick=()=>{page=key;if(key==='results')todayResults();setNav();load()};metrics.append(button);
  }
  content.append(metrics);
  const section=el('section');section.className='store-overview';
  const heading=el('div');heading.className='section-heading';heading.append(el('h3','店铺进度'),el('span','点击店铺查看每日结果'));section.append(heading);
  const max=Math.max(1,...data.stores.map(item=>item.pool));
  for(const item of data.stores){
    const row=el('button');row.className='store-row';
    const name=el('span');name.className='store-name';name.append(el('b',item.name),el('small',`${item.total} 位入库`));
    const pool=el('span');pool.className='store-pool';pool.append(el('b',String(item.pool)),el('small','候选池'));
    const bar=el('span');bar.className='store-bar';const fill=el('span');fill.style.width=`${Math.max(3,item.pool/max*100)}%`;bar.append(fill);
    const meta=el('span');meta.className='store-meta';meta.append(el('span',`符合 ${item.qualified}`),el('span',`已触达 ${item.contacted}`));
    row.append(name,pool,bar,meta);
    row.onclick=()=>{$('#store').value=item.store;page='results';todayResults();setNav();load();fetchCalendar().catch(showError)};
    section.append(row);
  }
  content.append(section);
}
function renderWorkflow(rows){const content=$('#content');const filters=el('div');filters.className='workflow-filters';const store=el('select');store.setAttribute('aria-label','筛选店铺');const all=el('option','全部店铺');all.value='';store.append(all);for(const source of $('#store').options){const option=el('option',source.textContent);option.value=source.value;store.append(option)}store.value=workflowStore;const date=el('input');date.type='date';date.setAttribute('aria-label','筛选状态更新日期');date.value=workflowDate;date.addEventListener('click',()=>{if(typeof date.showPicker==='function'){try{date.showPicker()}catch{}}});const reset=el('button','清除日期');reset.className='action';reset.onclick=()=>{date.value='';draw()};filters.append(store,date,reset);content.append(filters);const holder=el('div');content.append(holder);function draw(){workflowStore=store.value;workflowDate=date.value;holder.replaceChildren();const selected=rows.filter(row=>(!store.value||row.store===store.value)&&(!date.value||row.updated_at.slice(0,10)===date.value));if(!selected.length){holder.textContent='暂无记录';return}holder.append(tableOf(['状态更新日期','所属店铺','账号','主页','状态','原因','操作'],selected.map(row=>{const tr=el('tr'),shop=el('td'),pill=el('span',row.storeName);pill.className='store-pill store-'+row.store;shop.append(pill);const actions=el('td');if(page==='ready')addAction(actions,'已触达','contact',row);if(page==='contacted'){addAction(actions,'接受合作','accept',row);addAction(actions,'拒绝','decline',row)}tr.append(el('td',dateText(row.updated_at)),shop,el('td',row.handle),linkCell(row.original_url),el('td',statusNames[row.status]),reasonCell(row),actions);return tr})))}store.onchange=draw;date.onchange=draw;draw()}
function reasonCell(row){const cell=el('td');if(!row.reason&&!row.reason_code){cell.textContent='暂无原因';return cell}const button=el('button','查看原因');button.className='reason-link';button.onclick=()=>{const dialog=el('dialog');dialog.className='reason-dialog';const top=el('div');top.className='reason-head';top.append(el('h3','审核原因'));const close=el('button','×');close.className='reason-close';close.setAttribute('aria-label','关闭');close.onclick=()=>dialog.close();top.append(close);dialog.append(top);if(row.reason_code){const code=el('p',row.reason_code);code.className='reason-code';dialog.append(code)}const body=el('p',row.reason||'暂无详细说明');body.className='reason-body';dialog.append(body);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal()};cell.append(button);return cell}
function renderRows(rows){const content=$('#content');if(!rows.length){content.textContent='暂无记录';return}const results=page==='results';content.append(tableOf(results?['日期','所属店铺','账号','主页','触达状态','原因']:['账号','主页','状态','原因','操作'],rows.map(row=>{const tr=el('tr');const state=el('td');if(results){const reached=['contacted','accepted','rejected'].includes(row.status);const badge=el('span',reached?'已触达':'未触达');badge.className='contact-badge '+(reached?'reached':'unreached');state.append(badge)}else state.textContent=statusNames[row.status]||row.status;if(results){const shop=el('td'),pill=el('span',$('#store').selectedOptions[0]?.textContent||'');pill.className='store-pill store-'+$('#store').value;shop.append(pill);tr.append(el('td',dateText(selectedDate)),shop)}tr.append(el('td',row.handle),linkCell(row.original_url),state,reasonCell(row));if(!results){const actions=el('td');if(page==='pending_review'){addAction(actions,'通过','approve',row);addAction(actions,'不通过','reject_review',row)}if(page==='pool')addAction(actions,'重新放行','reopen',row);if(page==='ready')addAction(actions,'已触达','contact',row);if(page==='contacted'){addAction(actions,'接受合作','accept',row);addAction(actions,'拒绝','decline',row)}tr.append(actions)}return tr})))}
function addAction(cell,label,action,row){if(currentRole!=='editor')return;const button=el('button',label);button.className='action';button.onclick=async()=>{let extra={};if(action==='approve'){const note=prompt('人工核实说明（必填）');if(!note?.trim())return;extra.note=note}if(action==='decline'){const reason=prompt('拒绝原因（必填）');if(!reason?.trim())return;extra.reason=reason}if(action==='contact'){const channel=prompt('渠道：dm 或 email');if(!['dm','email'].includes(channel))return;const date_input=prompt('触达日期（如 2026年11月15日）',dateText(new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'})));const match=date_input?.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);if(!match)return;const contact_date=`${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;extra={channel,contact_date}}try{await api('action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:row.id,version:row.version,action,...extra})});load()}catch(error){if(error.detail?.error==='cross_store_contact'&&confirm(`其他店铺 ${error.detail.store} 已联系。继续吗？`)){await api('action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:row.id,version:row.version,action,...extra,confirm_cross_store:true})});load()}else alert(error.message)}};cell.append(button)}
$('#store').onchange=()=>{$('#batch').replaceChildren();load();if(page==='results')fetchCalendar().catch(showError)};
$('#batch').onchange=load;
setupCalendar();
setNav();
try {
  const [stores,identity]=await Promise.all([api('stores'),api('me')]);
  for(const store of stores){const option=el('option',store.name);option.value=store.slug;$('#store').append(option)}
  $('#user-email').textContent=identity.email;
  currentRole=identity.role;
  await fetchCalendar();
  load();
} catch(error){showError(error)}
