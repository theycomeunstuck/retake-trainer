(()=>{'use strict';
const app=document.getElementById('root'),theme=document.getElementById('theme-switch');
const stKey='nyashka.exam.signs.v1',themeKey='nyashka.exam.theme';
function el(tag,txt,cls){const node=document.createElement(tag);if(txt!=null)node.textContent=txt;if(cls)node.className=cls;return node}
function button(txt,action,style='secondary'){const b=el('button',txt,'btn'+(style?' '+style:''));b.type='button';b.onclick=action;return b}
function anchor(txt,href,style='secondary'){const a=el('a',txt,'btn'+(style?' '+style:''));a.href=href;return a}
function showTheme(){const isLight=document.documentElement.dataset.theme==='light';theme.textContent=isLight?'☾ Тёмная тема':'☀ Светлая тема';theme.setAttribute('aria-label',isLight?'Включить тёмную тему':'Включить светлую тему')}
theme.onclick=()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;try{localStorage.setItem(themeKey,t)}catch{}showTheme()};showTheme();
window.addEventListener('storage',e=>{if(e.key===themeKey){document.documentElement.dataset.theme=e.newValue==='light'?'light':'dark';showTheme()}});
const source=window.SIGN_BANK||{},byId=new Map();
for(const q of Array.isArray(source.items)?source.items:[]){if(q&&typeof q.id==='string'&&q.id&&typeof q.label==='string'&&q.label.trim()&&typeof q.image==='string'&&q.image){const group=String(q.group||'Знаки');byId.set(q.id,{...q,group})}}
const items=[...byId.values()], groups=[...new Set(items.map(q=>q.group))];
const defaults=()=>({stats:{},active:null,last:null,group:'',size:5,direction:'choice',hasChoiceMode:true});
let state=defaults(),storageOK=true,screen='home',pending=null;
try{const old=JSON.parse(localStorage.getItem(stKey));if(old&&typeof old==='object'){state={...state,...old};if(!old.hasChoiceMode&&old.direction==='image')state.direction='choice'}}catch{storageOK=false}
if(!state.stats||typeof state.stats!=='object')state.stats={};
if(!groups.includes(state.group))state.group='';
if(!['choice','image','label'].includes(state.direction))state.direction='choice';
if(state.active&&(!Array.isArray(state.active.order)||!state.active.order.length||state.active.order.some(id=>!byId.has(id))||!Number.isInteger(state.active.at)||!state.active.order[state.active.at]||!Array.isArray(state.active.answers)))state.active=null;
if(state.last&&!Array.isArray(state.last.answers))state.last=null;
function save(){try{localStorage.setItem(stKey,JSON.stringify(state));storageOK=true}catch{storageOK=false}}
const pool=()=>state.group?items.filter(q=>q.group===state.group):items;
const nFor=()=>Math.min(pool().length,Math.max(1,Math.trunc(Number(state.size))||5));
const wrong=()=>pool().filter(q=>state.stats[q.id]?.last===false);
const counts=()=>[items.filter(q=>state.stats[q.id]?.seen>0).length,items.filter(q=>state.stats[q.id]?.last===true).length,items.filter(q=>state.stats[q.id]?.last===false).length];
function shuffle(a){const v=[...a];for(let i=v.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[v[i],v[j]]=[v[j],v[i]]}return v}
function go(where){pending=null;screen=where;draw();window.scrollTo(0,0);app.focus({preventScroll:true})}
function modeLabel(direction){return direction==='choice'?'Тест · 4 варианта ответа':direction==='label'?'Карточки · название → рисунок':'Карточки · рисунок → название'}
const similarGroups={
 'Железные дороги':['Дороги'],
 'Дороги':['Железные дороги'],
 'Линии электропередачи':['Прочие обозначения','Дороги'],
 'Воды и переправы':['Рельеф'],
 'Рельеф':['Воды и переправы'],
 'Растительность и болота':['Воды и переправы','Рельеф'],
 'Прочие обозначения':['Линии электропередачи','Дороги']
};
function choicesFor(q){
 const picked=[q.id],contains=new Set([q.label]);
 const add=qs=>{for(const other of shuffle(qs)){if(picked.length>=4)break;if(!contains.has(other.label)){picked.push(other.id);contains.add(other.label)}}};
 add(items.filter(x=>x.group===q.group));
 for(const group of similarGroups[q.group]||[])add(items.filter(x=>x.group===group));
 add(items);
 return shuffle(picked)
}
function prepareChoices(a){
 if(a.direction==='choice'&&!Array.isArray(a.choices))a.choices=choicesFor(byId.get(a.order[a.at]))
}
function begin(mode,confirmed=false,opts={}){
 if(state.active&&!confirmed){pending={mode,opts};draw();document.getElementById('sign-confirm')?.focus();return}
 const q=opts.ids?opts.ids.map(id=>byId.get(id)).filter(Boolean):mode==='wrong'?wrong():pool();const n=mode==='ticket'?nFor():q.length;if(!n)return;
 const ids=shuffle(q).slice(0,n).map(x=>x.id);
 if(ids.length>1&&state.last?.order?.length===ids.length&&ids.every((id,i)=>id===state.last.order[i]))[ids[0],ids[1]]=[ids[1],ids[0]];
 state.active={mode,group:opts.group??state.group,direction:opts.direction??state.direction,order:ids,at:0,answers:[],revealed:false};
 prepareChoices(state.active);save();go('quiz')
}
function stats(items){const row=el('div',null,'stats');for(const [v,t] of items){const x=el('div');x.append(el('strong',v),el('span',t));row.append(x)}return row}
function figure(src,alt,wide=false,zoom=true){
 const f=el('figure',null,'sign-visual'+(wide?' sign-visual--quiz':''));
 const hold=el(zoom?'a':'div',null,zoom?undefined:'sign-visual__surface');
 const im=el('img');im.alt=alt;im.loading=wide?'eager':'lazy';im.decoding='async';
 if(zoom){hold.href=src;hold.target='_blank';hold.rel='noopener';hold.setAttribute('aria-label','Открыть изображение в полном размере: '+alt)}
 im.onerror=()=>{const m=el('span','Изображение не загрузилось','sign-missing');hold.replaceWith(m)};
 im.src=src;hold.append(im);f.append(hold);return f
}
function picker(label,options,value,changed){const l=el('label'),s=el('select');l.append(el('span',label));s.setAttribute('aria-label',label);for(const [id,title] of options){const op=el('option',title);op.value=id;s.append(op)}s.value=value;s.onchange=()=>changed(s.value);l.append(s);return l}
function reference(){
 const section=el('section',null,'sign-section sign-archive');section.id='sign-reference';
 section.append(el('h2','Справочник'),el('p','Все знаки в порядке исходных таблиц. Нажми рисунок, чтобы увеличить.','muted'));
 for(const group of groups){const part=el('section',null,'sign-group'),grid=el('div',null,'sign-gallery');part.append(el('h3',group));
  for(const q of items.filter(x=>x.group===group)){const card=el('article'),label=el('div');label.append(el('h4',q.label));if(q.detail)label.append(el('p',q.detail,'muted'));card.append(figure(q.image,'Условное обозначение: '+q.label),label);grid.append(card)}
  part.append(grid);section.append(part)
 }
 if(source.note||source.noteImage){const panel=el('div',null,'panel sign-section');panel.id='sign-note';panel.tabIndex=-1;panel.append(el('h3','Примечание к обозначениям'),el('p','Что означает подчёркнутое название населённого пункта?'));
  const check=el('details');check.append(el('summary','Показать ответ на вопрос о примечании'));
  if(source.note)check.append(el('p',String(source.note),'sign-note'));
  if(source.noteImage){const f=figure(source.noteImage,'Примечание из исходной таблицы');f.classList.add('sign-visual--note');check.append(f)}
  panel.append(check);section.append(panel)}
 return section
}
function home(){
 app.append(el('p','Отдельный раздел · визуальная память','eyebrow'),el('h1','Условные обозначения'),el('p','В тесте выбери название знака из четырёх вариантов. Для самопроверки можно проходить карточки в обе стороны.','muted sign-intro'));
 if(!items.length){app.append(el('p','Банк условных обозначений не загрузился. Проверьте, что файл signs-bank.js находится рядом с этой страницей.','callout warn'));return}
 const [seen,good,miss]=counts();app.append(stats([[items.length,'в справочнике'],[seen,'уже проверено'],[good,'верно в последний раз'],[miss,'на повторение']]));
 if(!storageOK)app.append(el('p','Браузер не разрешил постоянное сохранение. До закрытия вкладки тренировка продолжит работать.','callout warn'));
 if(state.active){const resume=el('div',null,'status row split');resume.append(el('strong',modeLabel(state.active.direction)+' · знак '+(state.active.at+1)+' из '+state.active.order.length),button('Продолжить',()=>go('quiz'),''));app.append(resume)}
 if(pending){const confirm=el('div',null,'callout warn');confirm.id='sign-confirm';confirm.tabIndex=-1;confirm.append(el('strong','Заменить незавершённый билет?'),el('p','Уже отмеченные ответы сохранятся.'),button('Начать новый',()=>begin(pending.mode,true,pending.opts),''),button('Оставить текущий',()=>{pending=null;draw()}));app.append(confirm)}
 const setup=el('section',null,'panel');setup.append(el('h2','Тренировочный билет'));
 const fields=el('div',null,'sign-settings');fields.append(picker('Раздел',[['','Все разделы'],...groups.map(g=>[g,g])],state.group,v=>{state.group=v;save();draw();document.querySelector('.sign-settings select')?.focus()}));
 fields.append(picker('Режим',[['choice',modeLabel('choice')],['image',modeLabel('image')],['label',modeLabel('label')]],state.direction,v=>{state.direction=v;save()}));
 const length=el('label','Знаков в случайном билете'),number=el('input');number.type='number';number.setAttribute('aria-label','Знаков в случайном билете');number.min='1';number.max=String(pool().length);number.value=String(nFor());number.onchange=()=>{state.size=number.value;state.size=nFor();number.value=String(state.size);save()};length.append(number);fields.append(length);setup.append(fields);
 const actions=el('div',null,'row sign-action-row'),retry=button('Повторить ошибки',()=>begin('wrong'));retry.disabled=!wrong().length;
 actions.append(button('Случайный билет',()=>{state.size=number.value;begin('ticket')},''),button('Пройти все · '+pool().length,()=>begin('all')),retry,anchor('К справочнику','#sign-reference'));setup.append(actions);app.append(setup);
 if(state.last){const section=el('section',null,'panel');const tally=state.last.answers.filter(x=>x.correct).length;section.append(el('h2','Последний билет'),el('p',tally+' из '+state.last.answers.length+(state.last.direction==='choice'?' верно.':' совпали с образцом.')),button('Открыть итоги',()=>go('result')));app.append(section)}
 app.append(reference());
}
function record(correct,selected){
 const a=state.active,id=a.order[a.at];if(a.answers.length!==a.at)return;
 const prev=state.stats[id]||{seen:0};state.stats[id]={seen:prev.seen+1,last:correct};
 a.answers.push({id,correct,...(selected?{selected}:{})});
 return true
}
function advance(){
 const a=state.active;if(!a||a.answers.length!==a.at+1)return;
 if(a.at+1>=a.order.length){state.last=a;state.active=null;save();go('result')}
 else{a.at++;a.revealed=false;delete a.choices;prepareChoices(a);save();go('quiz')}
}
function mark(correct){
 const a=state.active;if(a?.revealed&&a.direction!=='choice'&&record(correct))advance()
}
function choose(id){
 const a=state.active;if(a?.direction!=='choice'||!a.choices?.includes(id)||!record(id===a.order[a.at],id))return;
 save();draw();document.getElementById('sign-answer')?.focus()
}
function multipleChoice(panel,a,q){
 if(!a.choices){prepareChoices(a);save()}
 const checked=a.answers[a.at],list=el('div',null,'sign-choice-options');
 list.setAttribute('role','group');list.setAttribute('aria-label','Варианты ответа');
 panel.append(figure(q.image,checked?'Условное обозначение: '+q.label:'Условный знак для вопроса',true,Boolean(checked)));
 for(const [index,id] of a.choices.entries()){
  const opt=byId.get(id);if(!opt)continue;
  const pick=button('',()=>choose(id),'secondary sign-choice-option');
  pick.append(el('span',String(index+1),'sign-choice-index'));
  pick.firstChild.setAttribute('aria-hidden','true');
  const label=el('span',opt.label,'sign-choice-label');pick.append(label);
  if(checked){
   pick.disabled=true;
   if(id===q.id){pick.classList.add('sign-choice-right');label.append(el('span',checked.correct?'✓ Ваш ответ верный':'✓ Правильный ответ','answer-flag'))}
   else if(id===checked.selected){pick.classList.add('sign-choice-miss');label.append(el('span','✗ Ваш ответ неверный','answer-flag'))}
  }
  list.append(pick)
 }
 panel.append(list);
 if(!checked)return;
 const feedback=el('div',null,'callout sign-feedback'+(checked.correct?'':' warn'));feedback.id='sign-answer';feedback.tabIndex=-1;
 feedback.append(el('h2',checked.correct?'✓ Верно':'✗ Неверно'),el('p','Правильный ответ: '+q.label));
 if(q.detail)feedback.append(el('p',q.detail));panel.append(feedback);
 panel.append(button(a.at+1===a.order.length?'Посмотреть результат':'Следующий знак',advance,''))
}
function quiz(){
 const a=state.active;if(!a){go('home');return}
 const q=byId.get(a.order[a.at]),inverse=a.direction==='label';
 const head=el('div',null,'row split');head.append(el('p',modeLabel(a.direction)+' · '+(a.group||'все разделы'),'eyebrow'),button('К режимам',()=>go('home')));app.append(head);
 app.append(el('p','Знак '+(a.at+1)+' из '+a.order.length,'muted'));const prog=el('progress');prog.value=a.answers.length;prog.max=a.order.length;prog.setAttribute('aria-label','Проверено обозначений');app.append(prog);
 const panel=el('section',null,'panel');panel.append(el('h1',a.direction==='choice'?'Что обозначает этот знак?':inverse?'Вспомни, как рисуется знак':'Назови обозначение','sign-prompt'));
 if(a.direction==='choice'){multipleChoice(panel,a,q);app.append(panel);return}
 if(inverse)panel.append(el('h2',q.label));else panel.append(figure(q.image,a.revealed?'Условное обозначение: '+q.label:'Условный знак без подписи',true,a.revealed));
 if(!a.revealed){panel.append(el('p',inverse?'Попробуй представить или нарисовать знак перед проверкой.':'Назови значение вслух или про себя.','muted'),button('Показать ответ',()=>{a.revealed=true;save();draw();document.getElementById('sign-answer')?.focus()},''));app.append(panel);return}
 const answer=el('div',null,'callout sign-feedback');answer.id='sign-answer';answer.tabIndex=-1;
 answer.append(el('h2','Ответ: '+q.label));if(q.detail)answer.append(el('p',q.detail));
 if(inverse)answer.append(figure(q.image,'Условное обозначение: '+q.label,true));panel.append(answer);
 const actions=el('div',null,'row sign-reveal-actions');actions.append(button('✓ Я ответил верно',()=>mark(true),'sign-correct'),button('↻ Нужно повторить',()=>mark(false),'sign-wrong'));panel.append(actions);app.append(panel)
}
function result(){
 const s=state.last;if(!s){go('home');return}
 const total=s.answers.length,right=s.answers.filter(x=>x.correct).length;
 app.append(el('p','Билет · '+(s.group||'все разделы'),'eyebrow'),el('h1','Билет завершён'),stats([[right+' / '+total,s.direction==='choice'?'верных ответов':'совпало с образцом'],[total-right,'нужно повторить']]));
 const missed=s.answers.filter(x=>!x.correct&&byId.has(x.id)).map(x=>x.id);
 const actions=el('div',null,'row sign-action-row'),retry=button('Повторить ошибки',()=>{const opts={ids:missed,group:s.group||'',direction:s.direction};if(state.active){screen='home';pending={mode:'wrong',opts};draw();document.getElementById('sign-confirm')?.focus()}else begin('wrong',false,opts)});retry.disabled=!missed.length;
 actions.append(button('К режимам',()=>go('home'),''),retry);
 if(source.note||source.noteImage)actions.append(button('Проверить примечание',()=>{go('home');const tip=document.getElementById('sign-note');tip?.focus({preventScroll:true});tip?.scrollIntoView()}));
 app.append(actions);
 const panel=el('section',null,'panel'),ul=el('ul',null,'sign-result-list');panel.append(el('h2','Что было в билете'));
 for(const ans of [...s.answers].sort((a,b)=>Number(a.correct)-Number(b.correct))){const q=byId.get(ans.id);if(!q)continue;const li=el('li'),details=el('details');details.append(el('summary',(ans.correct?'✓ Верно: ':'↻ Повторить: ')+q.label),figure(q.image,'Условное обозначение: '+q.label));if(!ans.correct&&ans.selected&&byId.has(ans.selected))details.append(el('p','Ваш ответ: '+byId.get(ans.selected).label));if(q.detail)details.append(el('p',q.detail));li.append(details);ul.append(li)}panel.append(ul);app.append(panel);
}
function draw(){app.replaceChildren();if(screen==='quiz')quiz();else if(screen==='result')result();else home()}
draw();
})();
