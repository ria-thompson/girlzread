'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lock='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
// Manager configuration: edit the book, dates, location and Partiful URL here.
const defaultBook={id:'butter',title:'Butter',author:'Asako Yuzuki',cover:'butter-cover.webp',backCover:'butter-back.webp',goodreads:'https://www.goodreads.com/book/show/156007966-butter',pages:464,start:'2026-11-07',end:'2027-01-09',time:'3 pm',location:'',partiful:'https://partiful.com/e/krvDjG2SjBlxzbqUwlfQ?'};
const past=[{id:'kin',title:'Kin',author:'Tayari Jones',coverUrl:'kin-cover.png',goodreads:'https://www.goodreads.com/book/show/241126800.Kin'}];
let state={book:{...defaultBook},questions:[]};

// Only the public API key belongs in the static site.
const clubEndpoint='https://aqvvzmiyfaectwtonlkg.supabase.co/functions/v1/club-notes';
const publicKey="sb_publishable_ti_NPPR5rIZUUyU7SWcCNA_Ubr2y2Rz";
const readLocal=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const writeLocal=(k,v)=>{try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch{}};
const deviceKey='girlz-read-device-v1';
let deviceToken=readLocal(deviceKey);
writeLocal('girlz-read-club-code-v1','');
if(!/^[0-9a-f]{64}$/.test(deviceToken)){deviceToken=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');writeLocal(deviceKey,deviceToken)}
let notesStatus='loading',refreshing=false,mutationPending=false,notesRevision=0;
async function api(action,fields={}){
 const res=await fetch(clubEndpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey},body:JSON.stringify({device:deviceToken,book:state.book.id,action,...fields})});
 const result=await res.json().catch(()=>({}));
 if(!res.ok){const err=new Error(res.status===403?'Only the original author’s device can remove this note.':'Couldn’t connect to discussion notes. Please try again.');err.status=res.status;throw err}
 return result;
}
async function refreshNotes(){
 if(refreshing||mutationPending)return;
 refreshing=true;const rev=notesRevision;
 try{const result=await api('list');if(rev!==notesRevision)return;const changed=notesStatus!=='ready'||JSON.stringify(state.questions)!==JSON.stringify(result.notes);state.questions=result.notes;notesStatus='ready';if(changed&&tab!=='shelves')render()}
 catch(e){if(rev!==notesRevision)return;if(notesStatus!=='ready'){notesStatus='error';if(tab!=='shelves')render()}}
 finally{refreshing=false}
}
// Shareable hash routes work on GitHub Pages without server-side rewrites.
const tabRoutes={reading:'#read',discuss:'#discussion',shelves:'#shelf'};
function tabFromURL(){return Object.keys(tabRoutes).find(key=>tabRoutes[key]===window.location.hash.toLowerCase())||'reading'}
let tab=tabFromURL(),mode=false;
if(window.location.hash!==tabRoutes[tab])history.replaceState(null,'',tabRoutes[tab]);
const revealed=new Set();
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let frame=0,angle=-22;

const toast=msg=>{const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('show'),2300)};
const dateFmt=(value,opts)=>new Date(value+'T12:00:00').toLocaleDateString('en-US',opts||{month:'short',day:'numeric'});
const dayNum=value=>{const d=value instanceof Date?value:new Date(value+'T12:00:00');return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000};
function metrics(){
 const b=state.book,now=dayNum(new Date()),start=dayNum(b.start),end=dayNum(b.end),total=Math.max(1,end-start),days=end-now;
 const progress=Math.round(100*Math.min(1,Math.max(0,(now-start)/total)));
 return {days,progress,dailyPages:days>0?Math.ceil(b.pages/days):null,dailyPercent:days>0?Math.ceil(100/days):null};
}
function book3d(b){
 const jacket=b.cover?'<div class="face front cover-photo"></div>':'<div class="face front"><div class="cover-title">'+esc(b.title)+'</div><div class="cover-author">'+esc(b.author)+'</div></div>';
 const reverse=b.backCover?'<div class="face back back-photo"></div>':'<div class="face back"><span>'+esc(b.title)+'</span><small>'+esc(b.author)+'</small></div>';
 return '<div class="book3d '+(b.cover?'butter-book':'')+'" aria-hidden="true">'+jacket+reverse+'<div class="face spine">'+esc(b.title)+' · '+esc(b.author)+'</div><div class="face pages"></div><div class="face top-face"></div><div class="face bottom-face"></div></div>'
}
function partifulURL(value){try{const u=new URL(value);return u.protocol==='https:'&&(u.hostname==='partiful.com'||u.hostname.endsWith('.partiful.com'))?u.href:''}catch{return ''}}
function eventRibbon(b){
 const url=partifulURL(b.partiful),date=dateFmt(b.end,{weekday:'short',month:'short',day:'numeric'})+' at '+b.time;
 const content='<span>Next <em>girlzzzz</em> book club: '+esc(date)+'</span>'+(url?'<span class="ribbon-partiful">View all details on Partiful</span>':'');
 const copy='<span class="ribbon-copy">'+content+'</span>';
 const track='<span class="ribbon-track"><span class="ribbon-group">'+copy+'</span><span class="ribbon-group" aria-hidden="true">'+copy+'</span></span>';
 return '<div class="event-ribbon" aria-label="Next book club">'+(url?'<a class="ribbon-window" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="Next girlzzzz book club: '+esc(date)+'. View all details on Partiful">'+track+'</a>':'<div class="ribbon-window">'+track+'</div>')+'</div>';
}
function reading(){
 const b=state.book,m=metrics(),pct=m.progress;
 const catchup=m.days>0?'<div class="riso-catchup"><p class="riso-pace-label">Haven’t started yet?</p><p class="reading-pace">Read <strong>'+m.dailyPages+' pages a day</strong> to finish before we meet.</p></div>':m.days===0?'<p class="reading-pace">Book club is today. Finish what you can.</p>':'';
 const approxPage=Math.max(1,Math.min(b.pages,Math.round(pct*b.pages/100)));
 const noteSummary=notesStatus==='ready'?state.questions.length+' '+(state.questions.length===1?'discussion note':'discussion notes'):notesStatus==='loading'?'Loading notes…':'Discussion notes unavailable';
 const notesLink='<div class="riso-notes-section"><div class="riso-note-copy"><span class="riso-note-prompt">Have a thought or question?</span><button class="riso-note-link riso-note-count" type="button" data-tab="discuss"><span class="riso-dot" aria-hidden="true"></span><span class="riso-note-link-label">'+noteSummary+'</span><svg class="riso-note-arrow" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 10h13m-5-5 5 5-5 5"/></svg></button></div><button class="riso-add-note" type="button" data-add aria-label="Add a discussion note"><span class="riso-add-label">Add a note</span></button></div>';
 return '<section class="page reading"><div class="currently">Currently reading:</div><h1 class="now">'+esc(b.title)+'</h1><p class="book-author">'+esc(b.author)+'</p><div class="scene"><span class="shadow" aria-hidden="true"></span><div class="book-control" id="dragBook" tabindex="0" role="slider" aria-label="Rotate book; drag horizontally or use left and right arrow keys" aria-valuemin="0" aria-valuemax="359" aria-valuenow="338" aria-orientation="horizontal">'+book3d(b)+'</div></div><section class="checkout" aria-label="Reading progress and suggested pace"><div class="riso-tag-shadow"><div class="reading-target"><h2 class="reading-label">Where you should be</h2><div class="riso-tag-value"><p class="reading-value">'+pct+'%</p><span class="riso-page-estimate">≈ p. '+approxPage+' / '+b.pages+'</span></div><div class="ruler" role="progressbar" aria-label="Suggested reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-valuetext="'+pct+' percent through the book"><div class="ruler-fill" style="width:'+pct+'%"></div></div>'+catchup+'</div></div>'+notesLink+'</section></section>';
}
function isOwnNote(q){return q.owned===true}
function noteContext(q,hideLocation=false){
 const author=String(q.author||'You').trim()||'You';
 const initial=Array.from(author)[0].toLocaleUpperCase();
 const hash=Array.from(author.toLocaleLowerCase()).reduce((h,c)=>(Math.imul(h,31)+c.codePointAt(0))>>>0,0);
 const location=hideLocation?'':(q.location?' · '+esc(q.location):q.page?' · p. '+esc(q.page):'');
 return '<span class="note-avatar avatar-'+(hash%8)+'" aria-hidden="true">'+esc(initial)+'</span><span class="note-byline">'+esc(author)+location+'</span>';
}
const trashIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
function question(q){
 const isHidden=q.protected&&!mode&&!revealed.has(q.id);
 return '<article class="question"><div class="question-meta">'+noteContext(q,isHidden)+(isOwnNote(q)?'<button class="remove" type="button" aria-label="Delete note" data-delete="'+esc(q.id)+'">'+trashIcon+'</button>':'')+'</div>'+(isHidden?'<button class="hidden-question spoiler-reveal" type="button" data-reveal="'+esc(q.id)+'">'+lock+' <span>Spoiler hidden</span><span class="reveal-label">Reveal</span></button>':'<div class="question-text">'+esc(q.text)+'</div>')+'</article>';
}
function discussionSwitch(){
 return '<div class="discussion-paper"><div class="discussion-switch-row"><div><span class="switch-label">Discussion mode</span><p class="switch-help" id="discussion-mode-help">Turn on to view all questions and comments for our book club discussion. They may contain spoilers.</p></div><button type="button" class="mode-switch" role="switch" aria-label="Discussion mode" aria-describedby="discussion-mode-help" aria-checked="'+mode+'" data-toggle-mode '+(notesStatus==='ready'?'':'disabled')+'><span class="switch-track"><span class="switch-thumb"></span></span></button></div></div>';
}
function emptyNotes(){
 return '<div class="notes-empty notes-empty-invitation"><div class="empty-postit" aria-hidden="true"><span></span><span></span><span></span></div><div class="empty-copy"><p class="empty-title">Have a thought, question or comment?</p><p class="empty-hint">Save it here to bring up at book club.</p></div><button class="primary wide" data-add>Add a note</button></div>';
}
function discuss(){
 const n=state.questions.length;
 const available=notesStatus==='ready';
 const content=available?(n?'<div class="question-list">'+state.questions.map(question).join('')+'</div>':emptyNotes()):'<div class="notes-empty"><p class="empty-title">'+(notesStatus==='loading'?'Loading discussion notes…':'Couldn’t load notes.')+'</p>'+(notesStatus==='loading'?'':'<button class="primary wide" data-retry>Try again</button>')+'</div>';
 return '<section class="page discussion"><div class="riso-discussion-eyebrow">'+esc(state.book.title)+'</div><div class="page-header"><h1>Discussion</h1>'+(available&&n?'<button class="secondary" data-add>Add a note</button>':'')+'</div>'+discussionSwitch()+content+'</section>';
}
function mini(b){if(b.coverUrl)return '<div class="mini-cover external-cover"><strong>'+esc(b.title)+'</strong><small>'+esc(b.author)+'</small><img src="'+esc(b.coverUrl)+'" alt="Cover of '+esc(b.title)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></div>';return b.cover?'<div class="mini-cover cover-photo" aria-label="Cover of '+esc(b.title)+'"></div>':'<div class="mini-cover '+(b.cls||'')+'"><strong>'+esc(b.title)+'</strong><small>'+esc(b.author)+'</small></div>'}
function goodreadsURL(b){
 if(b.goodreads){try{const url=new URL(b.goodreads);if(url.protocol==='https:'&&(url.hostname==='goodreads.com'||url.hostname==='www.goodreads.com'))return url.href}catch{}}
 return 'https://www.goodreads.com/search?q='+encodeURIComponent(b.title+' '+b.author);
}
function shelfCard(b,current=false){
 const back=b.backCover?'<div class="shelf-book-back butter-shelf-back" aria-hidden="true"></div>':'<div class="shelf-book-back" aria-hidden="true"><span>'+esc(b.title)+'</span><small>'+esc(b.author)+'</small></div>';
 return '<div class="shelf-item"><a class="shelf-link" data-book-link href="'+esc(goodreadsURL(b))+'" aria-label="'+esc(b.title)+' by '+esc(b.author)+(current?', currently reading':'')+' on Goodreads"><div class="shelf-book">'+mini(b)+back+'</div><div class="shelf-title-row"><span class="shelf-name">'+esc(b.title)+'</span>'+(current?'<span class="shelf-current-badge">Currently</span>':'')+'</div><span class="shelf-author">'+esc(b.author)+'</span>'+(!current&&b.date?'<span class="date">'+esc(b.date)+'</span>':'')+'</a></div>';
}
function shelf(){return '<section class="page shelves"><div class="page-header"><h1>Shelf</h1></div><div class="shelf-section"><div class="shelf-grid">'+shelfCard(state.book,true)+past.filter(b=>b.id!==state.book.id).map(b=>shelfCard(b)).join('')+'</div></div></section>'}

function animatePageEntry(){
 const page=$('#main .page');
 if(!page||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const items=page.classList.contains('reading')
  ?page.querySelectorAll('.currently,.now,.book-author,.scene,.reading-target,.riso-notes-section')
  :page.children;
 [...items].forEach((item,index)=>{
  item.classList.add('soft-entry');
  item.style.setProperty('--entry-delay',Math.min(index,6)*55+'ms');
  item.addEventListener('animationend',e=>{if(e.target===item&&e.animationName==='soft-page-entry'){item.classList.remove('soft-entry');item.style.removeProperty('--entry-delay')}});
 });
}
function render(animate=false){if(frame)cancelAnimationFrame(frame);frame=0;document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(!$('#ribbon').innerHTML)$('#ribbon').innerHTML=eventRibbon(state.book);$('#main').innerHTML=({reading,discuss,shelves:shelf}[tab])();if(tab==='reading')bindBook();if(animate)animatePageEntry()}
function showTab(next){
 if(next===tab)return;
 if($('#dialog').open)closeDialog();
 tab=next;mode=false;render(true);window.scrollTo(0,0);
}
function go(next){
 if(!Object.prototype.hasOwnProperty.call(tabRoutes,next))return;
 if(window.location.hash!==tabRoutes[next])history.pushState(null,'',tabRoutes[next]);
 showTab(next);
}
function syncTabFromURL(){showTab(tabFromURL())}
window.addEventListener('popstate',syncTabFromURL);
window.addEventListener('hashchange',syncTabFromURL);
function openDialog(title,body){$('#dialogBody').innerHTML='<div class="dialog-heading"><h2>'+title+'</h2><button class="close" data-close aria-label="Close"><svg class="dialog-close-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'+body;$('#dialog').showModal()}
function closeDialog(){if($('#dialog').open)$('#dialog').close()}
function add(){
 openDialog('Add a note','<form id="qForm" class="form"><div class="note-question-group"><label class="field"><span>Question or comment</span><textarea name="text" required maxlength="2000" placeholder="What are you thinking about as you read?"></textarea></label><label class="check spoiler-check"><input name="spoiler" type="checkbox" checked>May contain spoilers</label></div><label class="field"><span>Page or chapter <span class="optional-label">(Optional)</span></span><input name="location" type="text" maxlength="80" placeholder="e.g. Page 42 or Chapter 4"></label><label class="field"><span>Your name <span class="optional-label">(Optional)</span></span><input name="author" type="text" maxlength="60" autocomplete="given-name" placeholder="Your name"></label><div class="form-actions"><button class="secondary" type="button" data-close>Cancel</button><button class="primary" type="submit">Save note</button></div><p class="note-visibility">Notes are visible to anyone with the site link.</p></form>');
 const noteId=crypto.randomUUID();
 $('#qForm').onsubmit=async e=>{e.preventDefault();const form=e.target,data=new FormData(form),text=data.get('text').trim(),button=form.querySelector('[type=submit]');if(!text){toast('Write a question or comment first.');return}if(mutationPending)return;mutationPending=true;notesRevision++;button.disabled=true;
 try{const result=await api('add',{id:noteId,text,author:String(data.get('author')||'').trim(),location:String(data.get('location')||'').trim(),protected:data.has('spoiler')});state.questions=[result.note,...state.questions.filter(q=>q.id!==result.note.id)];closeDialog();render();toast('Note saved.')}
 catch(err){toast(err.message||'Couldn’t save your note. Try again.')}
 finally{mutationPending=false;button.disabled=false;refreshNotes()}
 };

}
function bindBook(){
 const el=$('#dragBook'),book=el.querySelector('.book3d'),shadow=$('.shadow');
 let pointer=null,lastX=0,lastT=0,resumeAt=0;
 function paint(updateAria=false){
  angle=((angle%360)+360)%360;
  book.style.setProperty('--angle',angle+'deg');
  shadow.style.setProperty('--shadow-scale',String(.3+.65*Math.abs(Math.cos(angle*Math.PI/180))));
  if(updateAria)el.setAttribute('aria-valuenow',String(Math.floor(angle)));
 }
 function tick(t){
  if(!reduceMotion&&pointer===null&&t>=resumeAt){if(lastT)angle+=Math.min(50,t-lastT)*360/16000;paint();}
  lastT=t;frame=requestAnimationFrame(tick);
 }
 paint(true);if(!reduceMotion)frame=requestAnimationFrame(tick);
 el.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;lastX=e.clientX;el.setPointerCapture(e.pointerId);el.classList.add('dragging');});
 el.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;angle+=(e.clientX-lastX)*1.6;lastX=e.clientX;paint(true)});
 function end(e){if(pointer!==e.pointerId)return;pointer=null;el.classList.remove('dragging');if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);resumeAt=performance.now()+1200;paint(true)}
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end);
 el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();if(e.key==='Home')angle=0;else if(e.key==='End')angle=359;else angle+=e.key==='ArrowLeft'?-20:20;resumeAt=performance.now()+2000;paint(true)});
}
// Clicking the shelf link uses native Goodreads navigation without delay.
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('tickerPause'in d){const ribbon=b.closest('.event-ribbon'),paused=ribbon.classList.toggle('is-paused');b.setAttribute('aria-pressed',String(paused));b.setAttribute('aria-label',paused?'Resume scrolling announcement':'Pause scrolling announcement');b.innerHTML=paused?'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l8 6-8 6z" fill="currentColor"/></svg>':'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5v10M13 5v10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'}else if(d.tab){go(d.tab)}else if('openReading'in d)go('reading');else if('add'in d)add();else if('retry'in d)refreshNotes();else if('close'in d)closeDialog();else if('toggleMode'in d){mode=!mode;b.setAttribute('aria-checked',String(mode));const list=$('.question-list');if(list)list.innerHTML=state.questions.map(question).join('')}else if('reveal'in d){openDialog('Reveal this note?','<p class="muted">It may contain spoilers. Only continue if you’re ready to see them.</p><div class="form-actions" style="margin-top:20px"><button class="secondary" data-close>Keep hidden</button><button class="primary" data-confirm-reveal="'+esc(d.reveal)+'">Reveal note</button></div>')}else if('confirmReveal'in d){revealed.add(d.confirmReveal);closeDialog();render()}else if('delete'in d)openDialog('Remove note?','<p class="muted">Remove this note from the shared discussion?</p><div class="form-actions" style="margin-top:20px"><button class="secondary" data-close>Keep it</button><button class="primary" data-confirm-delete="'+esc(d.delete)+'">Remove</button></div>');else if('confirmDelete'in d){removeNote(d.confirmDelete,b)}});
$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog'))closeDialog()});
async function removeNote(id,button){
 if(mutationPending)return;mutationPending=true;notesRevision++;button.disabled=true;
 try{await api('delete',{id});state.questions=state.questions.filter(q=>q.id!==id);closeDialog();render();toast('Note removed.')}
 catch(err){toast(err.message||'Couldn’t remove this note. Try again.')}
 finally{mutationPending=false;button.disabled=false}
}
render(true);
refreshNotes();
window.addEventListener('focus',refreshNotes);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshNotes()});
setInterval(()=>{if(!document.hidden&&tab==='discuss')refreshNotes()},30000);
const ribbonElement=$('#ribbon');
function syncRibbonHeight(){
 if(ribbonElement?.getBoundingClientRect&&document.documentElement?.style)document.documentElement.style.setProperty('--ribbon-height',Math.ceil(ribbonElement.getBoundingClientRect().height)+'px');
}
function syncRibbonLoop(){
 const viewport=ribbonElement.querySelector('.ribbon-window');
 const track=ribbonElement.querySelector('.ribbon-track');
 const groups=track?.querySelectorAll('.ribbon-group');
 if(!viewport||!groups||groups.length!==2||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const first=groups[0].firstElementChild;
 const width=first.getBoundingClientRect().width;
 if(!width)return;
 const copies=Math.max(1,Math.ceil(viewport.clientWidth/width)+1);
 if(groups[0].children.length!==copies||groups[1].children.length!==copies){
   for(const group of groups){
     group.replaceChildren(first.cloneNode(true));
     for(let i=1;i<copies;i++){
       const clone=first.cloneNode(true);clone.setAttribute('aria-hidden','true');group.append(clone);
     }
   }
 }
 track.style.setProperty('--marquee-duration',Math.max(8,copies*width/32)+'s');
}
function syncRibbon(){syncRibbonHeight();syncRibbonLoop()}
syncRibbon();
if(typeof ResizeObserver==='function')new ResizeObserver(syncRibbon).observe(ribbonElement);
window.addEventListener('resize',syncRibbon,{passive:true});
document.fonts?.ready.then(syncRibbon);


// A small decorative star trail, with a bounded number of temporary nodes.
function installStarTrail(){
  if(reduceMotion)return;
  let lastT=-Infinity,lastX=-100,lastY=-100;
  const stars=new Set();
  function remove(star){stars.delete(star);star.remove()}
  function sparkle(x,y){
    const star=document.createElement('i');
    star.className='cursor-star';
    star.setAttribute('aria-hidden','true');
    const size=9+Math.random()*10;
    star.style.setProperty('--x',x+'px');
    star.style.setProperty('--y',y+'px');
    star.style.setProperty('--star-size',size+'px');
    star.style.setProperty('--star-rotation',(Math.random()*100-50)+'deg');
    star.style.setProperty('--star-drift',(Math.random()*24-12)+'px');
    stars.add(star);
    const dialog=$('#dialog');
    (dialog?.open?dialog:document.body).appendChild(star);
    star.addEventListener('animationend',()=>remove(star),{once:true});
    setTimeout(()=>remove(star),850);
    if(stars.size>35)remove(stars.values().next().value);
  }
  document.addEventListener('pointermove',e=>{
    const now=performance.now();
    if(now-lastT<27||Math.hypot(e.clientX-lastX,e.clientY-lastY)<7)return;
    lastT=now;lastX=e.clientX;lastY=e.clientY;
    sparkle(e.clientX,e.clientY);
  },{passive:true,capture:true});
  document.addEventListener('pointerdown',e=>sparkle(e.clientX,e.clientY),{passive:true,capture:true});
}
installStarTrail();
