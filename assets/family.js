// Practice is stored as counts on this device. Utterances never enter this store.
const practiceNames=['Animals','Space','Sports','Games','Maths','Free talk']
const practiceArt=[2,1,0,5,3,4]
const levels=['First words','Short sentences','Storyteller']
const checks=[
 [['A bird has two ___.','wings','paws','fins'],['The dog ___ fast.','runs','run','running'],['Yesterday the cats ___ asleep.','fell','fall','falls']],
 [['We live on ___.','Earth','the Sun','Mars'],['The stars ___ bright.','are','is','am'],['If I had a rocket, I ___ fly.','would','did','was']],
 [['I hit the ball with a ___.','bat','shoe','hat'],['She ___ cricket.','plays','play','playing'],['We ___ our match yesterday.','won','win','winning']],
 [['After my turn, it is ___ turn.','your','you','yours'],['Can we ___ together?','play','played','plays'],['I have never ___ this game.','tried','try','trying']],
 [['One and one make ___.','two','three','four'],['I have ___ pencils than you.','more','much','many'],['I ___ the sweets equally yesterday.','shared','share','sharing']]
]
const starters=[
 ['Which animal do you like?','What does your favourite animal do?','Imagine a tiger came to school. What would happen?'],
 ['What can you see in the night sky?','What would you pack for the Moon?','Tell me how you would explore a new planet.'],
 ['Which sport do you like?','Who do you like to play with?','Can you explain how to play your favourite sport?'],
 ['What game do you like?','How do you win your favourite game?','Invent a game. What would the rules be?'],
 ['What can you count near you?','Tell me how you add two and three.','How would you share twelve apples among four friends?']
]
const topicFor={quiz0:2,quiz1:1,quiz2:0,quiz3:4,match:3,spell:3}
const localDate=()=>{let d=new Date();return [d.getFullYear(),String(1+d.getMonth()).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const prefs=x=>get('limits.'+x.id,{minutes:[-1,-1,-1,-1,-1,-1],voice:true,photo:true,coach:true,games:true})
const logKey=x=>'practice.'+x.id
const records=x=>get(logKey(x),[])
function today(x){
 const list=records(x)
 return list.find(d=>d.date===localDate())||{date:localDate(),topics:{}}
}
function summary(x,i){
 return today(x).topics[i]||{ms:0,turns:0,spoken:0,words:0,sentences:0,attempts:0,right:0}
}
function addStats(x,i,diff){
 if(!x||i==null)return
 const d=today(x),s=summary(x,i)
 for(const [k,n] of Object.entries(diff))s[k]=(s[k]||0)+n
 d.topics[i]=s;save(logKey(x),[d,...records(x).filter(a=>a.date!==d.date)].slice(0,30))
}
let topic=5,session=null,clockAt=0,limitPause=false,checking=false
const duration=ms=>Math.floor(ms/60000)+'m '+Math.floor(ms/1000%60)+'s'
function left(x,i){let n=prefs(x).minutes[i];return n<0?Infinity:Math.max(0,n*60000-summary(x,i).ms)}
function accountTopic(){return activeRoute==='talk'?(session||checking?topic:null):topicFor[activeRoute]}
function tick(){
 const now=Date.now(),i=accountTopic(),dt=clockAt?Math.max(0,Math.min(now-clockAt,4000)):0
 clockAt=now
 if(!explorer||i==null||limitPause||document.hidden||!id('loading').hidden||(modal.open&&!checking))return
 if(dt)addStats(explorer,i,{ms:dt})
 const remain=left(explorer,i)
 if(remain===0){
  const label=practiceNames[i]
  limitPause=true;checking=false;endPractice(false);stop();route('progress',true)
  openPanel('Time for a break');info('That’s all for '+label+' today. You can pick another topic tomorrow or check your stickers.');wide('My stickers',()=>modal.close(),'primary')
 }else if(id('remaining'))id('remaining').textContent=remain===Infinity?'':duration(remain)+' left'
}
setInterval(tick,1000)
function ensureSession(){
 if(!explorer||activeRoute!=='talk'||checking)return false
 if(!left(explorer,topic)){denied(topic);return false}
 if(!session){clockAt=Date.now();session={i:topic,turns:0,words:0,spoken:0,sentences:0};id('endPractice').hidden=false}
 return true
}
function countTurn(q,voice){
 if(!session)return
 const n=(q.match(/[A-Za-z0-9]+(?:['’][a-z]+)?/g)||[]).length
 if(!n)return
 const delta={turns:1,spoken:+voice,words:n,sentences:+(n>=4)}
 for(const [k,v] of Object.entries(delta))session[k]+=v
 addStats(explorer,session.i,delta)
}
function endPractice(recap=true){
 const last=session;session=null;checking=false
 id('endPractice').hidden=true
 if(!last)return
 stop();historyLog=[];topic=5
 if(last.turns){
  save('last.'+explorer.id,{...last,date:localDate()})
  if(recap){
   show('You used '+last.words+' words in '+last.turns+(last.turns===1?' turn.':' turns.'),'Practice complete')
   button(choices,'My scorecard',()=>route('progress'),'primary')
   button(choices,'Take a break',()=>route('welcome'))
  }
 }else if(recap)home()
 practiceLabel()
}
function practiceLabel(){
 id('topicLabel').textContent=practiceNames[topic]
 id('remaining').textContent=''
}
function denied(i){stop();openPanel('Choose another activity');info(practiceNames[i]+' is paused for today. A parent can change this in Family settings.')}
function config(){
 const p=prefs(explorer),level=get('check.'+explorer.id+'.'+topic,null)
 return {topic:practiceNames[topic],level:levels[level?.score==null?1:Math.max(0,level.score-1)],coach:p.coach}
}
function selectTopic(i,again=false){
 tick();endPractice(false);stop();historyLog=[];quiz=null
 if(!left(explorer,i)){topic=5;practiceLabel();denied(i);return}
 topic=i;practiceLabel();clockAt=Date.now()
 if(i===5){home();return}
 const key='check.'+explorer.id+'.'+i
 const startAt=n=>{
  checking=false;modal.close()
  ensureSession()
  const level=Math.max(0,n-1)
  show(starters[i][level],practiceNames[i]+' · '+levels[level])
  historyLog=[['assistant',current]]
  button(choices,'Try the check again',()=>selectTopic(i,true))
  read()
 }
 let past=get(key,null)
 if(past&&!again){startAt(past.score);return}
 checking=true
 let at=0,right=0
 function check(){
  openPanel(practiceNames[i]+' · '+(at+1)+' of 3')
  checking=true
  info('Choose the word that fits.')
  const [q,solution,...others]=checks[i][at]
  const h=document.createElement('h3');h.textContent=q;panel.append(h)
  for(let option of shuffle([solution,...others]))wide(option,()=>{
   const ok=option===solution
   if(ok)right++
   for(let b of panel.querySelectorAll('button')){b.disabled=true;if(b.textContent===solution)b.className='wide won'}
   info((ok?'That’s it! ':'Let’s try it this way. ')+q.replace('___',solution))
   wide(at===2?'Start talking':'Next',()=>{
    if(++at===3){save(key,{score:right,date:localDate()});startAt(right)}else check()
   },'primary')
  })
 }
 check()
}
function topicChoices(){
 let box=id('cards');box.replaceChildren()
 practiceNames.forEach((name,i)=>{
  let b=button(box,'',()=>selectTopic(i),'practiceTile tile'+practiceArt[i])
  b.innerHTML=art(practiceArt[i])+'<span>'+name+'</span>'
  if(!left(explorer,i)){b.classList.add('resting');b.setAttribute('aria-label',name+' paused')}
 })
 glyphs()
}
function totalRows(x,days=1){
 const start=new Date();start.setDate(start.getDate()-days+1);start.setHours(0,0,0,0)
 return records(x).filter(d=>new Date(d.date+'T12:00:00')>=start).flatMap(d=>Object.values(d.topics))
}
function metrics(x,days){
 const rows=totalRows(x,days)
 let sum=k=>rows.reduce((a,b)=>a+(b[k]||0),0)
 return {turns:sum('turns'),words:sum('words'),spoken:sum('spoken'),ms:sum('ms'),sentences:sum('sentences'),right:sum('right'),attempts:sum('attempts')}
}
function tiles(x,days=1){
 const m=metrics(x,days)
 return '<div class="metrics">'+[[m.spoken,'Spoken turns'],[m.words,'Words used'],[m.sentences,'4+ word turns'],[duration(m.ms),'Practice time']].map(([n,t])=>'<div><b>'+n+'</b><small>'+t+'</small></div>').join('')+'</div>'
}
function units(n,word){return n+' '+word+(n===1?'':'s')}
function cardText(x,last){
 const d=metrics(x,1)
 return last?'Buddy · '+last.date+' · '+practiceNames[last.i]+'\n'+units(last.spoken,'spoken turn')+', '+units(last.turns,'total turn')+', '+units(last.words,'word')+' and '+units(last.sentences,'longer turn')+'.':'Buddy · '+localDate()+'\n'+d.spoken+' spoken turns, '+d.words+' words and '+duration(d.ms)+' practice. Quiz answers correct '+d.right+' of '+d.attempts+'.'
}
function shareCard(x,last){
 openPanel('Share a scorecard')
 const text=cardText(x,last)
 const preview=info(text);preview.className='summaryPreview'
 info('No name, recordings or chat text included. Choose WhatsApp in the share sheet if available, or copy and paste the card. Sending needs a connection.')
 if(bridge||navigator.share)wide('Choose an app…',async()=>{
  try{if(bridge)await native('share',{text});else await navigator.share({text})}catch{info('Sharing closed. You can copy the scorecard instead.')}
 },'primary')
 wide('Copy scorecard',async()=>{
  try{if(bridge)await native('copy',{text});else await navigator.clipboard.writeText(text);info('Copied. Paste it into a message when ready.')}catch{info('Select the card text above and copy it.')}
 })
 wide('Back',()=>parents(x))
}
async function digest(text){
 if(bridge)return native('hash',{text})
 const raw=new TextEncoder().encode(text)
 const result=await crypto.subtle.digest('SHA-256',raw)
 return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,'0')).join('')
}
function gate(next,changing=false){
 const saved=changing?null:get('guard',null)
 openPanel(saved?'Parent access':'Set a parent PIN')
 info(saved?'Enter your family PIN.':'A grown-up should set a six-digit PIN. It protects the controls on this device. Remember it before continuing.')
 const field=()=>{const f=document.createElement('input');f.inputMode='numeric';f.maxLength=6;f.type='password';f.autocomplete='off';f.placeholder='6 digits';f.setAttribute('aria-label','Parent PIN');panel.append(f);return f}
 const pin=field(),confirm=saved?null:field();if(confirm){confirm.placeholder='Repeat PIN';confirm.setAttribute('aria-label','Repeat PIN')}
 const status=info('')
 const ok=wide(saved?'Unlock':'Save PIN',async()=>{
  if(Date.now()<get('retryAt',0)){status.textContent='Wait a minute before trying again.';return}
  if(!/^\d{6}$/.test(pin.value)||(confirm&&pin.value!==confirm.value)){status.textContent='Check the six digits and try again.';return}
  const salt=saved?.salt||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  try{
   const hash=await digest(salt+':'+pin.value)
   if(!ok.isConnected||!modal.open)return
   if(!saved)save('guard',{salt,hash})
   else if(saved.hash!==hash){
    let misses=get('misses',0)+1
    if(misses>=5){save('retryAt',Date.now()+60000);misses=0}
    save('misses',misses);pin.value='';status.textContent='That PIN didn’t match.';return
   }
   save('misses',0);modal.close();next()
  }catch(e){status.textContent='PIN unavailable on this device.'}
 },'primary')
 ;(confirm||pin).onkeydown=e=>{if(e.key==='Enter')ok.click()}
 pin.focus()
}
function parents(x=explorer||players[0],days=1){
 openPanel('Family centre')
 panel.classList.add('family')
 const row=document.createElement('div');row.className='kidTabs';panel.append(row)
 for(const child of players)button(row,child.name,()=>parents(child,days),child.id===x.id?'primary':'')
 button(panel,'Today',()=>parents(x,1),days===1?'primary':'')
 button(panel,'Last 7 days',()=>parents(x,7),days===7?'primary':'')
 panel.insertAdjacentHTML('beforeend',tiles(x,days))
 const m=metrics(x,days)
 info(units(m.turns,'total turn')+' · '+m.right+' of '+m.attempts+' quiz answers correct. Word counts include typing. Speech recognition can make mistakes.')
 const last=get('last.'+x.id,null)
 if(last)wide('Last conversation · '+practiceNames[last.i],()=>shareCard(x,last))
 wide('Share today’s scorecard',()=>shareCard(x,null))
 const rules=prefs(x)
 const heading=document.createElement('h3');heading.textContent='Daily limits for '+x.name;panel.append(heading)
 info('Time resets at local midnight. Limits apply to the selected activity. Turn off Free talk to restrict open practice.')
 practiceNames.forEach((name,i)=>{
  const item=document.createElement('div');item.className='rule';panel.append(item)
  const result=get('check.'+x.id+'.'+i,null)
  item.innerHTML='<div><b>'+name+'</b><small>'+duration(summary(x,i).ms)+' today'+(result?' · '+result.score+'/3 · '+levels[Math.max(0,result.score-1)]:'')+'</small></div>'
  let select=document.createElement('select');select.setAttribute('aria-label',name+' minutes')
  for(let v of [-1,0,1,5,10,15,20,30,45,60])select.add(new Option(v<0?'Unlimited':v===0?'Off':v+' min',v))
  select.value=rules.minutes[i];select.onchange=()=>{rules.minutes[i]=+select.value;save('limits.'+x.id,rules)}
  item.append(select)
 })
 info('The three-question check sets a suggested practice level. It is not a language qualification.')
 for(const [key,label] of [['voice','Microphone'],['photo','Family photo tutor'],['coach','Gentle English tips'],['games','Game room']]){
  const b=wide('',()=>{rules[key]=!rules[key];save('limits.'+x.id,rules);sync()})
  function sync(){b.textContent=label+' · '+(rules[key]?'On':'Off');b.setAttribute('aria-pressed',rules[key])}
  sync()
 }
 wide('Manage profiles',()=>{modal.close();route('welcome',true);managing=true;profileList()})
 wide('Change PIN',()=>gate(()=>parents(x),true))
 wide('Done',()=>modal.close(),'primary')
}
function englishHint(q){
 const s=q.trim().replace(/[.!]+$/,'')
 if(!/^[a-zA-Z ]{3,64}$/.test(s)||/address|password|name|secret|kill|phone|sex|hate|hurt/i.test(s))return ''
 const forms=[[/^i (?:is|are) /i,'I am '],[/^i has /i,'I have '],[/^(he|she|it) are /i,'$1 is '],[/^(we|they|you) is /i,'$1 are '],[/^(he|she|it) have /i,'$1 has '],[/^(he|she|it) like /i,'$1 likes '],[/^i goed /i,'I went '],[/^i like (cats|dogs|tigers|lions|birds|pandas) because they is /i,'I like $1 because they are ']]
 for(const [rule,replacement] of forms)if(rule.test(s)){let fixed=s.replace(rule,replacement);return 'Try saying, “'+fixed[0].toUpperCase()+fixed.slice(1)+'.”'}
 return ''
}
