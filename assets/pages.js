const players=get('learners',[{name:'Tiger',grade:2,face:0,id:'tiger'},{name:'Panda',grade:4,face:1,id:'panda'}])
if(!get('learners',null)){
 for(const x of players)save('points.'+x.id,get('stars'+x.grade,0))
 save('learners',players)
}
let managing=false,transition=0,roundId=0,activeRoute='welcome'
const face=i=>'<span class="face face'+i+'"></span>'
const icon=i=>'<i data-lucide="'+i+'"></i>'
const glyphs=()=>lucide.createIcons()
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function profileList(){
 const box=id('players');box.replaceChildren()
 for(const x of players){
  let b=button(box,'',()=>managing?editor(x):enter(x),'learner')
  b.innerHTML=face(x.face)+'<b></b><span class="grade">Grade '+x.grade+'</span><span class="go">'+icon(managing?'pencil':'arrow-right')+'</span>'
  b.querySelector('b').textContent=x.name
 }
 id('manage').innerHTML=icon(managing?'check':'lock-keyhole')+(managing?' Done':' Parents')
 id('add').hidden=players.length>=4
 id('instruction').textContent=managing?'Choose a profile to edit':'Choose your explorer to begin'
 glyphs()
}
id('manage').onclick=()=>{if(managing){managing=false;profileList()}else gate(()=>parents())}
id('familyBtn').onclick=()=>gate(()=>parents())
id('endPractice').onclick=()=>endPractice(true)
id('add').onclick=()=>get('guard',null)?gate(()=>editor()):editor()
function editor(x){
 openPanel(x?'Edit explorer':'New explorer')
 let avatar=x?.face??[0,1,2,3].find(i=>!players.some(p=>p.face===i))??0,level=x?.grade||2
 let row=document.createElement('div');row.className='faceRow';panel.append(row)
 function select(container,b){for(let el of container.children){el.classList.toggle('selected',el===b);el.setAttribute('aria-pressed',el===b)}}
 for(let i=0;i<4;i++){
  const b=button(row,'',()=>{avatar=i;select(row,b)})
  b.setAttribute('aria-label',['Tiger','Panda','Bunny','Otter'][i]);b.innerHTML=face(i)
 }
 select(row,row.children[avatar])
 info('Pick a nickname. Keep your full name private.')
 let field=document.createElement('input');field.value=x?.name||'';field.maxLength=14;field.placeholder='Nickname';field.setAttribute('aria-label','Nickname');panel.append(field)
 let levels=document.createElement('div');levels.className='levels';panel.append(levels)
 for(let i of [2,4]){let b=button(levels,'Grade '+i,()=>{level=i;select(levels,b)});if(i===level)select(levels,b)}
 const err=info('');err.setAttribute('role','alert')
 wide('Save explorer',()=>{
  const name=field.value.trim()
  if(!name||players.some(p=>p!==x&&p.name.toLowerCase()===name.toLowerCase())){err.textContent='Choose a new nickname.';return}
  const child=x||{id:Date.now().toString(36)}
  Object.assign(child,{name,face:avatar,grade:level});if(!x)players.push(child)
  save('learners',players);modal.close();managing=false;profileList()
 },'primary')
 if(x&&players.length>1)wide('Remove explorer',()=>{
  openPanel('Remove this explorer?');info(x.name+' will lose their stars and badges on this device.')
  wide('Keep explorer',()=>modal.close(),'primary');wide('Remove profile and progress',()=>{players.splice(players.indexOf(x),1);save('learners',players);save('points.'+x.id,0);save('book.'+x.id,{});save(logKey(x),[]);save('last.'+x.id,null);save('limits.'+x.id,null);for(let k=0;k<6;k++)save('check.'+x.id+'.'+k,null);managing=false;profileList();modal.close()})
 })
}
function storeVoice(){Object.assign(explorer,{male,sunny,auto,pace});save('learners',players)}
function enter(x){managing=false;explorer=x;parent=!!photo&&get('parent',false)&&prefs(x).photo;male=x.male??get('male',false);sunny=(!bridge||isMac)&&(x.sunny??!male);pace=x.pace||1;auto=x.auto??get('auto',true);grade=x.grade;id('user').innerHTML=face(x.face);id('user').title=x.name+' · Switch explorer';route('talk')}
const titles={talk:'Getting Buddy ready',welcome:'See you soon!',progress:'Polishing your stars',hub:'Opening the game room',match:'Shuffling cards',spell:'Mixing letters',quiz0:'Out to the pitch',quiz1:'Ready for lift-off',quiz2:'Into the jungle',quiz3:'Counting stars'}
function route(name,instant=false,keepMic=false){
 if(!explorer)name='welcome'
 if(explorer){
  const cat=topicFor[name]
  if((name==='hub'||cat!=null)&&!prefs(explorer).games){openPanel('Game room paused');info('Choose an English topic to practise instead.');return}
  if(cat!=null&&!left(explorer,cat)){denied(cat);return}
 }
 if(session&&keepMic){session=null;id('endPractice').hidden=true}
 else endPractice(false)
 topic=5;limitPause=false;clockAt=Date.now()

 const serial=++transition;roundId++
 if(!keepMic){stop();quiz=null;historyLog=[]}
 if(modal.open)modal.close()
 if(activeRoute==='welcome')managing=false
 const page=name.startsWith('quiz')?'quiz':name
 const loader=id('loading')
 loader.querySelector('h2').textContent=titles[name]
 loader.hidden=instant||reduced()
 loader.style.setProperty('--time',activeRoute==='welcome'?'860ms':'360ms')
 const prev=activeRoute;activeRoute=name
 if(!loader.hidden){$('header').inert=true;$('main').inert=true;for(const v of document.querySelectorAll('.view,#welcome'))v.inert=true}
 const target=page==='quiz'?'hub':name
 for(const el of document.querySelectorAll('nav button'))el.classList.toggle('active',el.id===({hub:'games',match:'games',spell:'games',progress:'rewards',talk:'talk'})[target])
 const render=()=>{
  if(serial!==transition)return
  loader.hidden=true;for(let v of document.querySelectorAll('header,main,.view,#welcome'))v.inert=false
  for(let v of document.querySelectorAll('.view,#welcome'))v.hidden=v.id!==name
  $('header').hidden=page==='welcome'
  $('main').hidden=!['talk','quiz'].includes(page)
  id('quizHead').hidden=page!=='quiz'
  body.dataset.view=page
  document.title='Buddy · '+({welcome:'Choose an explorer',hub:'Game room',talk:'Talk',progress:'My rewards',match:'Memory match',spell:'Word builder',quiz:topics[+name.slice(-1)]})[page]
  if(name==='welcome'){explorer=null;profileList();home()}
  if(name==='talk'){home();practiceLabel();topicChoices();$('#words p').textContent='What shall we explore today, '+explorer.name+'?';current=words.innerText}
  if(name==='hub')gameRoom()
  if(name==='progress')badges()
  if(name==='match')memoryGame()
  if(name==='spell')spellGame()
  if(page==='quiz'){
   const i=+name.slice(-1)
   body.dataset.topic=i
   $('#quizHead b').innerHTML='<img src="assets/'+topics[i].toLowerCase()+'.svg" alt="">'+topics[i]+' quiz'
   beginQuiz(i)
  }
  if(explorer){
   mic.hidden=!prefs(explorer).voice
   id('switch').hidden=!prefs(explorer).photo
   if(name==='progress'){
    const block=document.createElement('section')
    block.className='daily'
    block.innerHTML='<h2>My English today</h2>'+tiles(explorer)
    id('progress').insertBefore(block,id('progress').firstChild)
   }
  }
  scrollTo(0,0);loader.hidden=true;glyphs()
  const focus=page==='welcome'?$('.learner'):page==='quiz'?$('#quizHead .back'):name==='talk'?mic:document.querySelector('#'+name+' button')
  if(focus)focus.focus({preventScroll:true})
 }
 if(loader.hidden)render()
 else setTimeout(render,prev==='welcome'?890:400)
}
function goLevel(){modal.close();route('talk',true);id('settings').click()}
function openQuiz(i){route('quiz'+i,false,!!live)}
function paintSteps(n,ok){
 id('steps').innerHTML=[0,1,2].map(i=>'<span class="'+(i<n?'past':i===n?'now':'')+'">'+(i<n?'✓':i+1)+'</span>').join('')
 if(ok!=null)$('#steps .now').textContent=ok?'★':'✓'
}
function book(){return get('book.'+explorer.id,{})}
function completeRound(i,n){
 const data=book();data[i]={rounds:(data[i]?.rounds||0)+1,best:Math.max(data[i]?.best||0,n)};save('book.'+explorer.id,data)
 if(i<4){id('steps').textContent='All done!';setTimeout(()=>{if(activeRoute==='quiz'+i&&!quiz)button(choices,'Take a break',()=>route('welcome'))},0)}
}
const names=['Cricket','Space','Animals','Maths','Memory match','Word builder']
function art(i){return i<4?'<img alt="" src="assets/'+names[i].toLowerCase()+'.svg">':i===4?'<span class="duo">'+face(3)+face(2)+'</span>':'<span class="abc"><b>A</b><b>B</b><b>C</b></span>'}
function gameRoom(){
 const room=id('hub');room.innerHTML='<h1>Game room</h1><p>Pick a little adventure</p><div class="gameShelf"></div>'
 for(let i of [4,5,0,1,2,3]){
  let b=button($('.gameShelf'),'',()=>route(i<4?'quiz'+i:i===4?'match':'spell'),'gameTile tile'+i)
  b.innerHTML=art(i)+'<strong>'+names[i]+'</strong><small>'+['Cricket quiz','Space quiz','Animal quiz','Number quiz','Find 6 pairs','Build 3 words'][i]+'</small>'+icon('arrow-right')
 }
}
function badges(){
 let data=book(),p=id('progress'),stars=score()
 p.innerHTML='<h1>My sticker book</h1><p><span class="star">★</span> '+stars+' stars earned · Finish a round to collect a sticker</p><div class="stickerGrid"></div>'
 for(let i=0;i<6;i++){
  let d=data[i],b=button($('.stickerGrid'),'',()=>route(i<4?'quiz'+i:i===4?'match':'spell'),'sticker '+(d?'earned':'empty'))
  b.innerHTML=art(i)+'<b>'+names[i]+'</b><small>'+(d?'Best round · '+d.best+' ★':'Play to collect')+'</small>'
 }
 button(p,'Take a break',()=>route('welcome'),'soft')
}
function stage(key,title,desc){
 const p=id(key);p.innerHTML='<button class="back">'+icon('arrow-left')+' Games</button><h1>'+title+'</h1><p aria-live="polite">'+desc+'</p><div class="board"></div>'
 p.querySelector('button').onclick=()=>route('hub')
 return [p,p.querySelector('p'),p.querySelector('.board')]
}
function result(key,i,n){
 completeRound(i,n);const p=id(key)
 p.innerHTML='<div class="finishArt">'+art(i)+'</div><h1>Round complete!</h1><p>You collected '+n+' stars.</p>'
 button(p,'All games',()=>route('hub'),'soft');button(p,'Play again',()=>route(key),'play');button(p,'Take a break',()=>route('welcome'),'soft')
}
function memoryGame(){
 const [p,hint,board]=stage('match','Memory match','Turn over two cards to find a pair.')
 const token=roundId;let first=null,pairs=0,busy=false
 shuffle([0,1,2,3,4,5,0,1,2,3,4,5]).forEach((i,j)=>{
  const b=button(board,'',()=>{
   if(busy||b.disabled||token!==roundId)return
   b.disabled=true;b.classList.add('up');b.setAttribute('aria-label',i===4?'Tiger':i===5?'Panda':names[i]);b.innerHTML=i<4?art(i):face(i-4)
   if(!first){first={b,i};return}
   if(first.i===i){first.b.classList.add('pair');b.classList.add('pair');first=null;pairs++;hint.textContent=pairs+' of 6 pairs found!'
    if(pairs===6){award(20);result('match',4,20)}
   }else{busy=true;setTimeout(()=>{if(token!==roundId)return;for(let el of [first.b,b]){el.disabled=false;el.classList.remove('up');el.setAttribute('aria-label','Hidden card');el.textContent='?'}first=null;busy=false},950)}
  },'flip')
  b.textContent='?';b.setAttribute('aria-label','Card '+(j+1))
 })
}
function spellGame(){
 const token=roundId
 let items=shuffle(grade===2?[['BAT','You hit a cricket ball with it.'],['SUN','Our brightest star in the sky.'],['CAT','It purrs and says meow.'],['MOON','It orbits Earth.'],['LION','A big cat that roars.']]:[['PLANET','Earth is one.'],['TIGER','A striped big cat.'],['WICKET','Three stumps and two bails.'],['ROCKET','It can carry people into space.'],['OCEAN','A huge body of salt water.']]).slice(0,3)
 let at=0
 function next(){
  const [word,hint]=items[at], [p,label,board]=stage('spell','Word builder','Word '+(at+1)+' of 3 · '+hint)
  board.innerHTML='<div class="slots"></div><div class="letters"></div><p aria-live="polite">Tap the letters in order.</p>'
  let pos=0,letters=shuffle([...word]);if(letters.join('')===word)letters.push(letters.shift())
  for(let c of word)button($('.slots'),'',null).disabled=true
  for(let c of letters){
   let b=button($('.letters'),c,()=>{
    if(token!==roundId||b.disabled)return
    let hint=$('#spell .board p')
    if(c!==word[pos]){hint.textContent='Try the letter '+word[pos]+'.';$('.slots').children[pos].textContent=word[pos];return}
    b.disabled=true;const tile=$('.slots').children[pos++];tile.textContent=c;tile.classList.add('filled');hint.textContent='Keep going!'
    if(pos===word.length){
     award(10);hint.textContent='You spelled '+word+'!  +10 ★';read('You spelled '+word.toLowerCase()+'!')
     button(board,at===2?'See results':'Next word',()=>{quiet();if(++at===3)result('spell',5,30);else next()},'play')
    }
   })
  }
  glyphs()
 }
 next()
}
id('home').onclick=id('talk').onclick=()=>route('talk')
id('games').onclick=$('#quizHead .back').onclick=()=>route('hub')
id('user').onclick=()=>route('welcome')
id('rewards').onclick=id('score').onclick=()=>route('progress')
profileList()

modal.addEventListener('close',()=>{
 if(modal.open)return
 if(checking){checking=false;topic=5;practiceLabel();home()}
 if(explorer){
  mic.hidden=!prefs(explorer).voice
  id('switch').hidden=!prefs(explorer).photo
  if(!prefs(explorer).photo&&parent){parent=false;home()}
  if(activeRoute==='talk')topicChoices()
  if(!prefs(explorer).games&&(activeRoute==='hub'||topicFor[activeRoute]!=null))route('talk',true)
 }
})
