(()=>{'use strict';
const root=document.getElementById('root'),bank=window.EXAM_BANK,KEY='nyashka.exam.practice.v2',titles={ticket:'Случайный билет',all:'Весь банк',wrong:'Работа над ошибками',variant1:'Вариант 1',variant2:'Вариант 2'};
const el=(tag,txt,cls)=>{let x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x},box=(c)=>el('div',null,c),btn=(t,f,secondary=false)=>{let b=el('button',t,'btn'+(secondary?' secondary':''));b.type='button';b.onclick=f;return b};
const themeBtn=document.getElementById('theme-switch');
function updateTheme(){const light=document.documentElement.dataset.theme==='light';themeBtn.removeAttribute('aria-pressed');themeBtn.textContent=light?'☾ Тёмная тема':'☀ Светлая тема';themeBtn.title=light?'Включить тёмную тему':'Включить светлую тему';themeBtn.setAttribute('aria-label',themeBtn.title)}
themeBtn.onclick=()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;try{localStorage.setItem('nyashka.exam.theme',t)}catch{}updateTheme()};updateTheme();
if(!Array.isArray(bank)||!bank.length){root.replaceChildren(el('h1','Банк не загружен'),el('p','Проверьте, что файл bank.js находится рядом с index.html.'));return}
const Q=new Map(bank.map(q=>[q.id,q])),ids=[...Q.keys()],N=ids.length,sig=bank.reduce((hash,q)=>{for(const c of JSON.stringify([q.id,q.text,q.options,q.correct,q.correctSets]))hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;return hash},2166136261);
const variants=Object.fromEntries([1,2].map(n=>{const prefix='v'+n+'-';return ['variant'+n,ids.filter(id=>id.startsWith(prefix)&&/^\d+$/.test(id.slice(prefix.length))).sort((a,b)=>Number(a.slice(prefix.length))-Number(b.slice(prefix.length)))]}));
const blocks=[
 {id:'topic-models',title:'Виды и подходы к моделированию',first:[1,2,3,5,8],second:[1,3,5,8,9,19],primer:'Модель можно построить по уравнениям или по наблюдаемым входам и выходам. В имитации воспроизводят ход процесса, а натурный эксперимент проводят на реальном объекте; в полунатурной модели часть объекта заменена вычислениями.',cue:'Спроси себя: что именно заменено моделью и что можно наблюдать?'},
 {id:'topic-quality',title:'Свойства и качество модели',first:[4,9],second:[2,4],primer:'Хорошая модель проще объекта, но сохраняет свойства, необходимые для задачи. Чувствительность показывает, как меняется выход, а устойчивость модели по смыслу этих вопросов означает сохранение её пригодности при изменении нагрузки.',cue:'Отличай изменение результата от потери пригодности модели.'},
 {id:'topic-time',title:'Модельное время и события',first:[6,7,23],second:[6,7,13],primer:'С постоянным шагом время идёт по сетке Δt, поэтому события внутри шага могут сдвигаться. При событийном продвижении Δz часы сразу переходят к ближайшему событию из календаря. Гибридная система сочетает непрерывную динамику и дискретные переключения.',cue:'Сначала реши: нужен очередной шаг сетки или ближайшее событие?'},
 {id:'topic-numerical',title:'Численное интегрирование',first:[10,11,12,13,16],second:[10,11,12,14,15],primer:'Численный метод приближает решение, поэтому важны точность, устойчивость и размер шага. Явный метод берёт уже известные данные, а неявный может зависеть от нового значения; многошаговый использует данные с нескольких предыдущих шагов. Решатель выбирают по жёсткости, точности и затратам вычислений.',cue:'В формуле найди, где взята правая часть: в старой или новой точке.'},
 {id:'topic-tools',title:'Средства моделирования и потоки данных',first:[15,17,18,19],second:[16,17,18,22],primer:'Различай подготовку модели, запуск эксперимента и показ результатов. В схеме потоков данных узел ждёт все входы, а в физической схеме связи между компонентами не обязаны быть направленными сигналами. Взаимное исключение ограничивает одновременный доступ к общему ресурсу.',cue:'Уточни, кто выполняет действие: интерфейс, моделятор или узел схемы.'},
 {id:'topic-random',title:'Случайные числа и события',first:[20,21,22],second:[20,21],primer:'Монте-Карло использует повторные случайные прогоны, а гистограмма помогает проверить равномерность. Чтобы выбрать один из несовместных исходов, разбей отрезок [0; 1] на интервалы по их вероятностям и используй одно случайное число.',cue:'Сравни число с порогом или с накопленной суммой вероятностей.'},
 {id:'topic-petri',title:'Сети Петри',first:[14,24,25],second:[23,24,25],primer:'Позиции хранят фишки, а переход разрешён, если во всех его входных позициях хватает фишек. При срабатывании фишки забираются со входов и добавляются на выходы. Безопасная позиция не накапливает больше одной фишки; ω в дереве покрываемости показывает отсутствие конечной верхней границы.',cue:'На рисунке сначала найди входные дуги и проверь вес каждой.'}
].map(b=>({...b,questions:[...b.first.map(n=>'v1-'+n),...b.second.map(n=>'v2-'+n)].filter(id=>Q.has(id))}));
const blockById=Object.fromEntries(blocks.map(b=>[b.id,b]));
const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i)),sets=q=>q.correctSets||((q.correct||[]).length?[q.correct]:[]),canonical=q=>[...new Set(sets(q).flat())],multiple=q=>sets(q).some(s=>s.length>1);
const empty=()=>({signature:sig,stats:{},active:null,last:null,history:[],size:Math.min(25,N)});
let mem=empty(),storageOK=true;try{const prev=JSON.parse(localStorage.getItem(KEY));if(prev&&prev.signature===sig&&prev.stats&&Array.isArray(prev.history))mem=prev}catch{storageOK=false}
let screen='home',abandon=null;const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(mem));storageOK=true}catch{storageOK=false}};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
if(!mem.lastOrders){mem.lastOrders={};for(const s of [mem.last,mem.active])if(s)for(const a of s.order.slice(0,s===mem.active?s.at+1:s.order.length))mem.lastOrders[a.id]=[...a.opts];save()}
function nextOptions(id){const q=Q.get(id),base=q.options.map((_,i)=>i),previous=mem.lastOrders[id]||base;
 if(q.fixedOrder)return base;const result=shuffle(base);
 if(result.length>1&&result.every((v,i)=>previous[i]===v)){const k=1+Math.floor(Math.random()*(result.length-1));[result[0],result[k]]=[result[k],result[0]]}return result}
const misses=()=>ids.filter(id=>mem.stats[id]?.last==='wrong'),seen=()=>ids.filter(id=>mem.stats[id]?.tries>0),mastered=()=>ids.filter(id=>mem.stats[id]?.last==='right');
const modeName=s=>titles[s.mode]||blockById[s.mode]?.title||'Тренировка',resetView=()=>{window.scrollTo(0,0);root.focus({preventScroll:true})};
function start(mode,replace=false){const original=variants[mode],pool=original||blockById[mode]?.questions||(mode==='wrong'?misses():ids);if(!pool.length)return;
 if(mem.active&&!replace){abandon=mode;render();return}
 abandon=null;let count=mode==='ticket'?mem.size:pool.length;
 mem.active={mode,at:0,order:(original?pool:shuffle(pool)).slice(0,count).map(id=>({id,opts:nextOptions(id),pick:[],checked:false,outcome:null})),started:Date.now()};save();screen='quiz';render();resetView()}
function end(){mem.last={...mem.active,ended:Date.now()};const s=mem.last;mem.history.unshift({mode:s.mode,date:s.ended,n:s.order.length,right:s.order.filter(a=>a.outcome==='right').length,graded:s.order.filter(a=>a.outcome!=='unknown').length});mem.history=mem.history.slice(0,24);mem.active=null;save();screen='result';render();resetView()}
function statRow(items){let row=box('stats');for(const [v,t] of items){let a=box('');a.append(el('strong',v),el('span',t));row.append(a)}return row}
function topicSection(){
 const section=el('section');section.setAttribute('aria-labelledby','topic-blocks-title');
 const h=el('h2','Подготовка по темам');h.id='topic-blocks-title';
 const intro=el('p','Прочитай краткую памятку и потренируй одну тему. Прогресс учитывает ответы из всех режимов.','muted');
 const grid=box('grid topic-grid');
 for(const b of blocks){const qs=b.questions;if(!qs.length)continue;
  const n=qs.length,answered=qs.filter(id=>mem.stats[id]?.tries>0).length,right=qs.filter(id=>mem.stats[id]?.last==='right').length;
  const c=el('article',null,'card topic-card');c.dataset.topic=b.id;
  const title=el('h3',b.title);title.id=b.id+'-title';c.setAttribute('aria-labelledby',title.id);
  const bar=el('progress');bar.max=n;bar.value=right;bar.setAttribute('aria-label','Последний ответ верный: '+right+' из '+n);
  const cue=el('p',null,'topic-cue');cue.append(el('strong','Подсказка: '),document.createTextNode(b.cue));
  const stats=el('p','Отвечено: '+answered+'/'+n+' · Верно в последний раз: '+right+'/'+n,'small topic-stats');
  const startButton=btn('Пройти блок',()=>start(b.id),true);startButton.setAttribute('aria-label','Пройти блок «'+b.title+'»');
  c.append(title,el('p',n+' '+(n===1?'вопрос':n>=2&&n<=4?'вопроса':'вопросов'),'small topic-count'),el('p',b.primer),cue,stats,bar,startButton);grid.append(c)
 }
 section.append(h,intro,grid);return section
}
function home(){
 root.append(el('p','Экзамен / самостоятельная подготовка','eyebrow'),el('h1','Тренажёр к пересдаче'),el('p','Разбери вопросы по темам или потренируйся в экзаменационном режиме.','muted'));
 const signLink=el('a','Тренажёр условных знаков','btn secondary');signLink.href='signs.html';const iglaLink=el('a','ПЗРК «Игла»: БИП и БЧ','btn secondary');iglaLink.href='igla/';const signNav=box('row');signNav.append(signLink,iglaLink);root.append(signNav);
 const guideTemplate=document.getElementById('guide-template');
 if(guideTemplate){const content=guideTemplate.content.cloneNode(true),guide=content.querySelector('#guide');
  if(location.hash==='#guide'){guide.open=true;requestAnimationFrame(()=>guide.scrollIntoView({block:'start'}))}
  root.append(content);
 }
 root.append(statRow([[N,'в банке'],[seen().length,'уже отвечено'],[mastered().length,'верно в последний раз'],[misses().length,'требуют повторения']]));
 if(!storageOK)root.append(el('p','Браузер не разрешил постоянное сохранение. До закрытия вкладки тренировка продолжит работать.','callout warn'));
 if(mem.active){const s=mem.active,area=box('status row split');area.append(el('b',modeName(s)+' · вопрос '+(s.at+1)+' из '+s.order.length),btn('Продолжить',()=>{abandon=null;screen='quiz';render();resetView()}));root.append(area)}
 if(abandon){let a=box('callout warn');a.append(el('b','Заменить незавершённую тренировку?'),el('p','Уже проверенные ответы останутся в статистике.'),btn('Начать новый',()=>start(abandon,true)),btn('Оставить текущий',()=>{abandon=null;render()},true));root.append(a)}
 root.append(topicSection(),el('h2','Другие режимы'));
 let g=box('grid');for(const [i,mode,desc,label] of [['01','ticket','Вопросы из разных вариантов в случайном порядке.','Собрать билет'],['02','all','Каждый из '+N+' вопросов появится ровно один раз за проход.','Пройти все '+N],['03','wrong','Ещё раз ответьте на вопросы, в которых ошиблись.','Повторить ошибки']]){
 let c=box('card');c.append(el('span',i+' / Режим','eyebrow'),el('h2',titles[mode]),el('p',desc));
 if(mode==='ticket'){let l=el('label','Вопросов: ','small'),input=el('input');input.type='number';input.min='1';input.max=String(N);input.value=String(mem.size);input.onchange=()=>{mem.size=Math.min(N,Math.max(1,Math.trunc(Number(input.value))||Math.min(N,25)));input.value=mem.size;save()};l.append(input);c.append(l)}
 let b=btn(label,()=>start(mode),mode!=='ticket');if(mode==='wrong'&&!misses().length)b.disabled=true;c.append(b);g.append(c)}root.append(g);
 const section=el('section');section.setAttribute('aria-labelledby','original-variants-title');const h=el('h2','Экзаменационные варианты');h.id='original-variants-title';section.append(h);
 const exact=box('grid variant-grid');for(const mode of ['variant1','variant2']){const c=box('card'),count=variants[mode].length,n=mode.slice(-1);c.append(el('h3',titles[mode]),el('p',count+' вопросов в исходном порядке. Ответы перемешиваются.'));const b=btn('Пройти вариант '+n,()=>start(mode),true);b.disabled=!count;c.append(b);exact.append(c)}section.append(exact);root.append(section);
 if(mem.last){let a=box('panel');a.append(el('h2','Последний результат'),btn('Открыть разбор',()=>{screen='result';render();resetView()},true));if(mem.history.length){let d=el('details'),ol=el('ol',null,'history');d.append(el('summary','История завершённых тренировок'));for(const h of mem.history)ol.append(el('li',new Date(h.date).toLocaleDateString('ru-RU')+' · '+modeName(h)+' · '+h.right+' из '+h.graded));d.append(ol);a.append(d)}root.append(a)}
}
function line(where,label,text){let p=el('p',null,'result-line verbatim');p.append(el('b',label+' '),document.createTextNode(text));where.append(p)}
function describe(q,ix){return ix.map(i=>q.options[i]).join(' • ')}
function figures(q){
 const out=document.createDocumentFragment();
 for(const [i,url] of (q.images||[]).entries()){
  const figure=el('figure',null,'media exam-figure'), caption=q.imageCaptions?.[i]||'Иллюстрация к вопросу';
  const zoom=el('a',null,'figure-link'),im=el('img');
  zoom.href=url;zoom.target='_blank';zoom.rel='noopener';zoom.setAttribute('aria-label','Открыть в полном размере: '+caption+' (новая вкладка)');
  im.src=url;im.alt=caption;im.loading='lazy';im.decoding='async';zoom.append(im);
  figure.append(zoom,el('figcaption',caption+' · открой рисунок, чтобы увеличить','small muted'));
  out.append(figure);
 }
 return out;
}
function feedback(q,a){const w=box('callout'+(a.outcome==='wrong'?' warn':''));w.setAttribute('role','status');w.append(el('h3',a.outcome==='right'?'Верно':a.outcome==='wrong'?'Неверно':'Без оценки'));
 if(a.outcome!=='right'&&a.pick.length)line(w,'Ваш ответ:',describe(q,a.pick));if(canonical(q).length)line(w,'Правильный ответ:',describe(q,canonical(q)));if(q.explanation)line(w,'Почему:',q.explanation);if(q.note)line(w,'Примечание:',q.note);if(q.source||q.topic)w.append(el('p',[q.source&&('Источник: '+q.source),q.topic&&('Тема: '+q.topic)].filter(Boolean).join(' · '),'small muted ref'));if(q.reference?.url&&q.reference.title){try{const u=new URL(q.reference.url);if(['https:','http:'].includes(u.protocol)){const r=el('p','Почитать по теме: ','small ref'),a=el('a',q.reference.title);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';r.append(a);w.append(r)}}catch{}}return w}
function quiz(){let s=mem.active;if(!s){screen='home';home();return}let a=s.order[s.at],q=Q.get(a.id),mx=multiple(q);if(!mem.lastOrders[a.id]||mem.lastOrders[a.id].join(',')!==a.opts.join(',')){mem.lastOrders[a.id]=[...a.opts];save()}
 let top=box('row split');top.append(el('p',modeName(s),'eyebrow'),btn('К режимам',()=>{screen='home';render();resetView()},true));root.append(top);
 root.append(el('p','Вопрос '+(s.at+1)+' из '+s.order.length,'muted'));let bar=el('progress');bar.max=s.order.length;bar.value=s.order.filter(x=>x.checked).length;bar.setAttribute('aria-label','Проверено вопросов');root.append(bar);
 let c=box('panel');c.append(el('h1',q.text,'question verbatim'));c.append(figures(q))
 let field=el('fieldset');field.append(el('legend',mx?'Можно выбрать несколько ответов.':'Выберите один ответ.'));
 let confirm=btn('Проверить ответ',()=>{if(a.checked||!a.pick.length)return;const cs=sets(q);a.checked=true;a.outcome=!cs.length?'unknown':cs.some(set=>same(a.pick,set))?'right':'wrong';let st=mem.stats[a.id]||{tries:0,right:0};st.tries++;st.right+=(a.outcome==='right');st.last=a.outcome;mem.stats[a.id]=st;save();render();root.querySelector('[data-next]')?.focus({preventScroll:true})});confirm.disabled=!a.pick.length;
 for(const i of a.opts){let lab=el('label',null,'option'+(a.checked&&canonical(q).includes(i)?' yes':a.checked&&a.pick.includes(i)&&a.outcome==='wrong'?' no':'')),input=el('input');input.type=mx?'checkbox':'radio';input.name='option';input.value=i;input.checked=a.pick.includes(i);input.disabled=a.checked;input.onchange=()=>{a.pick=mx?(input.checked?[...new Set([...a.pick,i])]:a.pick.filter(k=>k!==i)):[i];confirm.disabled=!a.pick.length;save()};let text=el('span',q.options[i],'verbatim');const content=el('span',null,'opt-content');content.append(text);if(a.checked){const ok=canonical(q).includes(i),picked=a.pick.includes(i);if(ok||picked&&a.outcome==='wrong'){const msg=ok?(picked?'✓ Ваш ответ — верно':'✓ Правильный вариант'):'× Ваш ответ — неверно';content.append(el('span',msg,'answer-flag'))}}lab.append(input,content);field.append(lab)}c.append(field);
 if(a.checked){c.append(feedback(q,a));let next=btn(s.at===s.order.length-1?'Посмотреть результат':'Следующий вопрос',()=>{if(s.at===s.order.length-1)end();else{s.at++;save();render();resetView()}});next.dataset.next='1';c.append(next)}else c.append(confirm);root.append(c)
}
function result(){let s=mem.last;if(!s){screen='home';home();return}let good=s.order.filter(a=>a.outcome==='right').length,bad=s.order.filter(a=>a.outcome==='wrong'),n=good+bad.length;
 root.append(el('p',modeName(s)+' / Итоги','eyebrow'),el('h1','Тренировка завершена'),statRow([[good+' / '+n,'верных ответов'],[n?Math.round(good/n*100)+'%':'—','результат'],[bad.length,'ошибок']]));
 if(n<s.order.length)root.append(el('p',(s.order.length-n)+' без подтверждённого ключа: в оценку не входят.','callout warn'));
 let tools=box('row');tools.append(btn('К режимам',()=>{screen='home';render();resetView()}));if(misses().length)tools.append(btn('Повторить ошибки',()=>{if(mem.active){screen='home';abandon='wrong';render()}else start('wrong')},true));root.append(tools);
 let panel=box('panel');panel.style.marginTop='18px';panel.append(el('h2','Разбор ответов'));for(const a of [...bad,...s.order.filter(a=>a.outcome!=='wrong')]){let q=Q.get(a.id),d=el('details');d.append(el('summary',(a.outcome==='wrong'?'Ошибка':a.outcome==='right'?'Верно':'Без оценки')+' · '+q.text,'verbatim'),figures(q),feedback(q,a));panel.append(d)}root.append(panel)
}
function render(){root.replaceChildren();if(screen==='quiz')quiz();else if(screen==='result')result();else home()}
document.getElementById('home-link').onclick=e=>{e.preventDefault();abandon=null;screen='home';render();resetView()};render()
})();