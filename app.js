const memoryStore=new Map(Object.entries(window.buddyProfiles||{}).map(([key,value])=>[key,JSON.parse(value)]))
const $=s=>document.querySelector(s),id=s=>$('#'+s),save=(k,v)=>{memoryStore.set(k,v);if(window.buddyProfiles){window.webkit.messageHandlers.buddy.postMessage({action:'store',key:k,value:JSON.stringify(v)});return}try{localStorage.setItem('buddy.'+k,JSON.stringify(v))}catch{}},get=(k,v)=>{if(memoryStore.has(k))return memoryStore.get(k);if(window.buddyProfiles)return v;try{return JSON.parse(localStorage.getItem('buddy.'+k)??JSON.stringify(v))}catch{return v}}
const words=id('words'),choices=id('choices'),note=id('note'),mic=id('mic'),modal=$('dialog'),panel=$('article'),form=$('form'),input=$('input'),body=document.body
let style=get('style',null),useDoll=get('doll',false)
let grade=get('grade',2),male=get('male',false),auto=get('auto',true),photo=get('photo',''),parent=!!photo&&get('parent',false),historyLog=[],current='',generation=0,voiceId=0,audio,quiz,waiting=false
const topics=['Cricket','Space','Animals','Maths'],colors=['#cefae4 #8be5bb #6dcea2 #115c49','#e6deff #bdaaff #aa92ed #462b93','#ffefbc #ffd278 #f0bb5b #813f16','#d6f3ff #91d9ff #70c5ed #164c86']
const questions=[
[['Which country did Sachin play for?','India','Australia','England','He wore India’s blue shirt.'],['What did Sachin use to hit the ball?','A bat','A racket','A stick','A cricket bat has a flat face.'],['How many runs make a century?','100','10','50','Sachin made 100 international centuries!'],['Which hand did Sachin bat with?','Right','Left','Neither','He was a right-handed batter.'],['When did Sachin win the World Cup?','2011','2003','2019','India beat Sri Lanka in the final.'],['How many Test matches did Sachin play?','200','100','150','His final Test came in 2013.'],['Who did Sachin face on his Test debut?','Pakistan','England','Australia','He was just 16 in 1989.'],['How many Test centuries did Sachin score?','51','49','100','His other 49 centuries were in one-day internationals.']],
[['Where do we live?','Earth','Mars','Venus','Earth has land and oceans.'],['What lights up our day?','The Sun','The Moon','Mars','The Sun is our nearest star.'],['What goes around Earth each month?','The Moon','The Sun','Venus','Our Moon is a natural satellite.'],['Which planet looks red?','Mars','Saturn','Earth','Rusty dust makes Mars look red.'],['Which planet is the largest?','Jupiter','Saturn','Neptune','Jupiter is a gas giant.'],['What pulls us toward Earth?','Gravity','Light','Wind','Gravity pulls objects toward each other.'],['Which planet is closest to the Sun?','Mercury','Mars','Venus','It takes only 88 Earth days to orbit the Sun.'],['How many planets orbit the Sun?','8','7','9','Pluto is a dwarf planet.']],
[['Which animal has a trunk?','Elephant','Lion','Zebra','An elephant uses its trunk to smell and drink.'],['Which animal has a very long neck?','Giraffe','Tiger','Hippo','It can reach leaves high up in trees.'],['Which animal makes honey?','Bee','Ant','Fly','Honeybees turn nectar into honey.'],['Which bird swims but cannot fly?','Penguin','Duck','Eagle','Its wings work like flippers.'],['Which of these animals is a mammal?','Dolphin','Shark','Tuna','Dolphins breathe air and feed milk to their young.'],['How many legs does a spider have?','8','6','10','Spiders are arachnids. Insects have six legs.'],['What is a baby frog called after hatching?','Tadpole','Cub','Calf','Tadpoles have tails and live in water.'],['Which animal eats only plants?','Zebra','Lion','Tiger','Plant eaters are called herbivores.']]]
const pick=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{a=[...a];for(let i=a.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function maths(i){let a=4+Math.floor(Math.random()*9),b=2+Math.floor(Math.random()*7),op=grade===4?'×':i%2?'−':'+',v=op==='×'?a*b:op==='+'?a+b:a;return ['What is '+(op==='−'?a+b:a)+' '+op+' '+b+'?',String(v),String(v+1),String(v-2),op==='×'?Array(b).fill(a).join(' + ')+' makes '+v+'.':op==='−'?'Count back '+b+' from '+(a+b)+'.':'Start at '+a+' and count up '+b+'.']}
function button(container,label,fn,cl=''){let b=document.createElement('button');b.textContent=label;b.className=cl;b.onclick=fn;container.append(b);return b}
topics.forEach((t,i)=>{let b=button(id('cards'),'',()=>start(i),'card');b.style.cssText=colors[i].split(' ').map((c,j)=>'--'+['bg','to','edge','ink'][j]+':'+c).join(';');b.innerHTML='<span>'+t+'</span><i data-lucide="arrow-right"></i><img alt="" src="assets/'+t.toLowerCase()+'.svg">'})
lucide.createIcons()
let explorer=null
function starKey(){return explorer?'points.'+explorer.id:'stars'+grade}
function score(){let n=get(starKey(),0);$('#score b').textContent=n;return n}
function award(n){save(starKey(),score()+n);score()
for(let i=0;i<12;i++){let el=document.createElement('span');el.className='pop star';el.textContent='★';el.style.cssText='top:'+ (43+Math.random()*30)+'%;left:'+ (30+Math.random()*45)+'%;--x:'+ (Math.random()*300-150)+'px;animation-delay:'+i*.032+'s';(modal.open?panel:body).append(el);setTimeout(()=>el.remove(),1800)}}
function show(text,label=''){words.replaceChildren();choices.replaceChildren();if(label){let l=document.createElement('small');l.textContent=label;words.append(l)}words.append(text);current=text;words.scrollTop=0}
const bridge=window.webkit?.messageHandlers?.buddy
const isMac=!!window.buddyMac
const native=(action,data={})=>bridge.postMessage({action,...data})
let sunny=!bridge&&!get('male',false),pace=1
let live=null,queue=Promise.resolve(),pending=0,controller,playingUntil=0
let finishBrowserSpeech
function status(text){
 if(!live)return
 note.textContent=text
 mic.disabled=false
 mic.classList.add('listening')
 mic.querySelector('span').textContent='End chat'
}
function quiet(){
 if(finishBrowserSpeech){finishBrowserSpeech();window.speechSynthesis?.cancel()}
 if(bridge&&pending)native('silence')
 voiceId++;pending=0;queue=Promise.resolve()
 if(audio){audio.onended?.();audio.onended=null;audio.pause();URL.revokeObjectURL(audio.src);audio=null}
 body.classList.remove('speaking')
}
function resetTurn(){
 if(bridge&&waiting)native("interrupt")
 generation++;controller?.abort();quiet();waiting=false;mic.disabled=false;note.textContent='';input.value='';type(false)
 if(live)status('Listening…')
}
function stop(){
 const old=live;live=null
 if(old){old.draft?.abort.abort();clearTimeout(old.next);
  clearInterval(old.timer)
  old.stream?.getTracks().forEach(t=>t.stop())
  old.ctx?.close()
  if(bridge)native('cancel')
 }
 resetTurn()
 mic.classList.remove('listening');mic.querySelector('span').textContent='Type to Buddy'
}
function finish(msg='Chat ended.'){
 if(session)endPractice(true)
 stop();note.textContent=msg
 if(words.textContent.includes('Let me think…'))show('Ready when you are!')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(live||pending||waiting))finish()})
window.addEventListener('pagehide',stop)
async function post(path,data){
 if(bridge)return {json:()=>native(path,data)}
 let response=await fetch('/'+path,{method:'POST',body:data instanceof Blob?data:JSON.stringify(data)})
 if(!response.ok)throw Error()
 return response
}
function enqueue(text,force=false,prepared=null){
 if(!text||(!auto&&!force))return
 const v=voiceId
 text=text.replaceAll('×',' times ').replaceAll('−',' minus ').replaceAll('+',' plus ')
 pending++
 queue=queue.then(async()=>{
  if(v!==voiceId)return
  try{
   if(bridge){
    status('Getting my voice ready…')
    const timed=isMac&&!id('portrait').hidden
    await native('speak',{text,male,pace,sunny,timed,portraitImage:timed&&get('portraitVideo',true)?photo:null})
   }else{
    const speaker=window.speechSynthesis
    const voices=speaker?.getVoices().filter(voice=>voice.localService&&/^en/i.test(voice.lang))
    const voice=voices?.find(voice=>voice.name===(male?'Daniel':'Samantha'))??voices?.[0]
    if(!voice){if(force)note.textContent='An installed English voice is needed to read aloud.';return}
    await new Promise(resolve=>{
     const utterance=new SpeechSynthesisUtterance(text)
     utterance.voice=voice
     utterance.rate=pace*.94
     const end=()=>{clearTimeout(timeout);if(finishBrowserSpeech===end)finishBrowserSpeech=null;resolve()}
     const timeout=setTimeout(()=>{speaker.cancel();end()},15_000)
     finishBrowserSpeech=end
     utterance.onstart=()=>{if(v===voiceId)body.classList.add('speaking')}
     utterance.onend=end
     utterance.onerror=end
     speaker.speak(utterance)
    })
   }
  }catch{if(v===voiceId)note.textContent='Tap the speaker to retry.'}
  finally{if(v===voiceId){pending--;body.classList.remove('speaking');playingUntil=performance.now()+180;if(!pending&&!waiting)resumeListening()}}
 })
}
function read(text=current,force=false){
 quiet()
 if(live&&bridge)native('cancel')
 enqueue(text,force)
 if(!pending)resumeListening()
}
id('replay').onclick=()=>{if(pending){quiet();resumeListening()}else read(current,true)}
function resumeListening(){
 const s=live
 if(!s||waiting||pending||s.busy||s.talking||document.hidden||!id('loading').hidden)return
 if(quiz?.done){
  clearTimeout(s.next)
  s.next=setTimeout(()=>{if(s===live&&quiz?.done&&!pending&&!s.busy&&!s.talking)choices.querySelector('button')?.click()},750)
  return
 }
 status('Listening… Say “stop listening” to finish.')
 if(bridge&&!s.nativeBusy){
  s.nativeBusy=true
  native('listen',{history:historyLog,grade,...config(),predict:!quiz,auto,male,sunny,timed:isMac&&!id('portrait').hidden}).then(t=>{
   s.nativeBusy=false
   if(s===live&&!pending&&!waiting&&t)heard(s,t)
   else if(s===live)setTimeout(()=>{if(live===s)resumeListening()},300)
  }).catch(()=>{if(s===live)finish('Check speech and mic permissions or use the keyboard.')})
 }
}
async function heard(s,text,prep){
 if(s!==live)return
 s.busy=false
 if(!text){resumeListening();return}
 text=text.replace(/\bsachin tend(?:olker|oka|ulker|ulkar|ukar|olka|uka|alkar|olkar)\b/ig,'Sachin Tendulkar')
 s.last=performance.now()
 if(/^(?:buddy[, ]+)?(?:stop listening|end chat|stop chatting|goodbye(?: buddy)?|bye buddy|stop)[.!?, ]*$/i.test(text.trim()))return finish()
 if(/^(say that again|repeat|repeat that)[.?! ]*$/i.test(text.trim()))return read(current,true)
 await ask(text,prep)
 if(s===live&&!waiting&&!pending)resumeListening()
}
function wav(frames,rate){
 let n=frames.length*frames[0].length,buf=new ArrayBuffer(44+n*2),v=new DataView(buf)
 for(let [i,str] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let j=0;j<str.length;j++)v.setUint8(i+j,str.charCodeAt(j))
 for(let [i,x] of [[4,36+n*2],[16,16],[24,rate],[28,rate*2],[40,n*2]])v.setUint32(i,x,true)
 for(let [i,x] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,x,true)
 let i=44
 for(const a of frames)for(const x of a){v.setInt16(i,Math.min(1,Math.max(-1,x))*32767,true);i+=2}
 return new Blob([buf],{type:'audio/wav'})
}
function capture(s,a){
 if(s!==live||s.busy||!id('loading').hidden)return
 const rate=s.ctx.sampleRate,ms=a.length*1000/rate
 const rms=Math.sqrt(a.reduce((n,x)=>n+x*x,0)/a.length)
 const speaking=body.classList.contains('speaking')||performance.now()<playingUntil
 let threshold=Math.max(.009,s.floor*3.4,speaking?.028:0)
 if(!s.talking&&!speaking&&rms<threshold)s.floor=.97*s.floor+.03*rms
 s.frames.push(a)
 if(!s.talking){
  if(s.frames.length*ms>340)s.frames.shift()
  s.loud=rms>threshold?s.loud+ms:Math.max(0,s.loud-ms)
  if(s.loud<(speaking?135:75))return
  if(waiting||pending)resetTurn()
  s.talking=true;s.pause=0;s.last=performance.now();status('I hear you…')
 }
 s.pause=rms>threshold?0:s.pause+ms
 // Decode during a brief pause. Throw away any provisional turn if speech resumes.
 if(!s.pause&&s.draft){s.draft.abort.abort();s.draft=null}
 if(!s.draft&&(s.pause>=105||s.frames.length*ms>=20000)){
  const abort=new AbortController(),d=s.draft={abort}
  d.job=fetch('/listen',{method:'POST',body:wav(s.frames,rate),signal:abort.signal})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(({text})=>{
    if(!text||s!==live||abort.signal.aborted)return ''
    text=text.replace(/\bsachin tend(?:olker|oka|ulker|ulkar|ukar|olka|uka|alkar|olkar)\b/ig,'Sachin Tendulkar')
    if(!quiz&&!/stop|bye|repeat|again|quiz|^play|^start|end chat/i.test(text)){
     d.stream=replies({q:text,history:historyLog,grade},abort)
     d.first=d.stream.next().then(r=>{
      if(!r.done&&auto&&!abort.signal.aborted)d.sound=fetch('/speak',{method:'POST',body:JSON.stringify({text:r.value,male,sunny}),signal:abort.signal}).then(x=>x.ok?x.blob():null).catch(()=>null)
      return r
     }).catch(()=>null)
    }
    return text
   }).catch(()=>null)
 }
 if(s.pause<530&&s.frames.length*ms<20000)return
 const draft=s.draft;s.draft=null
 s.frames=[];s.loud=0;s.talking=false;s.busy=true;status('One moment…')
 draft.job.then(t=>{if(s!==live){draft.abort.abort();return}
  if(t===null)return finish('Speech unavailable. Try typing.')
  return heard(s,t,draft)
 }).catch(()=>{if(live===s)finish('Speech unavailable. Try typing.')})
}
async function* preparedReply(data,prep){
 if(!prep?.first){yield* replies(data);return}
 controller=prep.abort
 const first=await prep.first
 if(!first||first.done)return
 yield first.value
 yield* prep.stream
}
mic.onclick=async()=>{
 if(live)return finish()
 if(!prefs(explorer).voice)return
 if(!quiz&&!ensureSession())return
 stop()
 const s=live={last:performance.now(),frames:[],floor:.002,loud:0}
 status('Starting microphone…')
 s.timer=setInterval(()=>{if(live===s&&performance.now()-s.last>90000)finish('Paused after a little quiet time.')},1000)
 try{
  if(!bridge){
   const ctx=s.ctx=new AudioContext()
   await ctx.resume()
   await ctx.audioWorklet.addModule('/assets/input.js')
   if(live!==s)return
   s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})
   if(live!==s)return s.stream.getTracks().forEach(t=>t.stop())
   s.stream.getTracks()[0].onended=()=>{if(live===s)finish()}
   const node=new AudioWorkletNode(ctx,'frames')
   ctx.createMediaStreamSource(s.stream).connect(node);node.connect(ctx.destination)
   node.port.onmessage=e=>capture(s,e.data)
  }
  resumeListening()
 }catch{if(s===live)finish('Allow the microphone, or use the keyboard.')}
}
function type(open){form.hidden=!open;id('controls').hidden=open;if(open)input.focus()}
function arithmetic(q){
 const text=q.toLowerCase().trim().replace(/[?.!]$/,'').replace(/^(what is|what’s|what's|whats|calculate) /,'')
 const m=text.match(/^(\d{1,3})\s*(plus|minus|times|multiplied by|divided by|[+*×x÷/−-])\s*(\d{1,3})$/)
 if(!m)return
 const l=Number(m[1]),r=Number(m[3]),op=m[2]
 if(op==='plus'||op==='+')return ['That’s '+(l+r)+'!',r>0?'Start at '+l+' and count up '+r+'.':'Adding zero keeps the number the same.']
 if(['minus','−','-'].includes(op))return ['That’s '+(l-r)+'!', 'Add '+r+' back to get '+l+'.']
 if(['÷','/','divided by'].includes(op)){
  if(!r)return ['You can’t divide by zero.']
  return l%r?['That’s '+Math.floor(l/r)+' with '+l%r+' left over.']:['That’s '+l/r+'.',r+' equal groups of '+l/r+' make '+l+'.']
 }
 return ['That’s '+l*r+'!',l+' groups of '+r+' make '+l*r+'.']
}
function quick(q,history){
 let x=q.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim()
 if(/^(what|which) (is the (largest|biggest) ocean|ocean is the (largest|biggest))( in the world| on earth)?$/.test(x))return 'ocean'
 if(/^(what is gravity|whats gravity|why do things fall|how does gravity work)$/.test(x))return 'gravity'
 if(/^(how (do|can) birds fly|how does a bird fly)$/.test(x))return 'flight'
 if(/^(how does rain form|why does it rain|where does rain come from)$/.test(x))return 'rain'
 if(/^(how|why) does the moon (shine|glow)( at night)?$/.test(x))return 'moon'
 if(/^why do bees make honey$/.test(x))return 'bees'
 if(/^(why do we have day and night|what causes day and night|why does it get dark at night)$/.test(x))return 'earth'
 if(/^how do (you|players|batters) score a run in cricket$/.test(x))return 'run'
 if(/^(what is|whats) a (six|6) in cricket$/.test(x))return 'six'
 if(/^(what is zero|what does zero mean)$/.test(x))return 'zero'
 if(/^(hi|hey|hello|good morning)( buddy)?$/.test(x))return 'hello'
 if(/^(hey |hi )?(buddy )?how are you( buddy)?$/.test(x))return 'how'
 if(/^(whats your name|what is your name|who are you)$/.test(x))return 'name'
 if(/^(thanks|thank you)( buddy)?$/.test(x))return 'thanks'
 if(/^(what is|whats) a (cricket )?century( in cricket)?$/.test(x))return 'century'
 if(/^(who is|who was|tell me about) sachin( tendulkar)?$/.test(x))return 'sachin'
 if(/\bsachin\b/.test(x)||(/\b(he|his)\b/.test(x)&&history.slice(-2).some(a=>/sachin|tendulkar/i.test(a[1])))){
  if(/^(how many |tell me )/.test(x)&&/centuries/.test(x)&&!/(against|before|after|since|at |in [0-9]|home|away|world cup|during|first|last|by |kohli)/.test(x)){
   if(/^how many test centuries did (he|sachin( tendulkar)?) (score|make|hit)$/.test(x))return 'test'
   if(/^how many (odi|one day) centuries did (he|sachin( tendulkar)?) (score|make|hit)$/.test(x))return 'odi'
   if(/^how many (international )?centuries did (he|sachin( tendulkar)?) (score|make|hit)( in total)?$/.test(x))return 'centuries'
  }
  if(/^when did (he|sachin( tendulkar)?) win the (cricket )?world cup$/.test(x))return 'cup'
 }
 if(/^(what|which) planet is (called |known as )?(the )?red( planet)?$/.test(x))return 'mars'
 if(/^how many planets (are there|are in our solar system|orbit the sun|are there in our solar system)$/.test(x))return 'planets'
 if(/^(what is lightning|why do we see lightning|what causes lightning)$/.test(x))return 'lightning'
 if(/^(what is|whats) a planet$/.test(x))return 'planet'
 if(/^(which|what) (is the (largest|biggest) planet|planet is the (largest|biggest))( in our solar system)?$/.test(x))return 'jupiter'
 if(/^(what is|whats) a mammal$/.test(x))return 'mammal'
 if(/^(what|which) is the (biggest|largest) animal( on earth| in the world)?$/.test(x))return 'animal'
}

const answers={
  "hello": [
    "Hi! What are you curious about today?"
  ],
  "how": [
    "I'm ready to learn with you!",
    "How are you feeling today?"
  ],
  "name": [
    "I'm Buddy, your AI learning friend!"
  ],
  "sachin": [
    "Sachin Tendulkar is an Indian cricket legend.",
    "Fans call him the Little Master."
  ],
  "centuries": [
    "He scored a hundred international centuries!",
    "That's 51 in Tests and 49 in one-day internationals."
  ],
  "century": [
    "A century means a hundred runs by one batter in an innings."
  ],
  "test": [
    "Sachin scored 51 Test centuries."
  ],
  "odi": [
    "He scored 49 centuries in one-day internationals."
  ],
  "cup": [
    "Sachin won the Cricket World Cup with India in 2011."
  ],
  "mars": [
    "Mars is the red planet.",
    "Rust in its dust gives it that colour."
  ],
  "planets": [
    "Eight planets orbit our Sun.",
    "Can you name the planet we live on?"
  ],
  "planet": [
    "A planet is a large, round world that travels around a star.",
    "Earth is one!"
  ],
  "jupiter": [
    "Jupiter is the biggest planet in our solar system."
  ],
  "mammal": [
    "A mammal is an animal that feeds its babies milk.",
    "Even whales are mammals!"
  ],
  "animal": [
    "The blue whale is the largest animal on Earth."
  ],
  "thanks": [
    "You're welcome! What shall we explore next?"
  ],
  "lightning": [
    "Lightning is a giant electric spark.",
    "It happens when electric charges build up and suddenly move through the air."
  ],
  "ocean": [
    "The Pacific Ocean is the largest.",
    "It stretches from Asia and Australia to the Americas."
  ],
  "gravity": [
    "Gravity pulls things together.",
    "When you drop a ball, Earth’s gravity pulls it toward the ground."
  ],
  "flight": [
    "Their wings push air down.",
    "The air pushes back up, helping the bird stay in the sky."
  ],
  "rain": [
    "Tiny drops of water join up in clouds.",
    "When the drops get big enough, they fall as rain."
  ],
  "moon": [
    "The Moon reflects sunlight.",
    "It’s a little like a mirror in the sky."
  ],
  "bees": [
    "Bees make honey for food.",
    "They store it for times when there aren’t many flowers."
  ],
  "earth": [
    "Earth spins like a top.",
    "When your part turns away from the Sun, it becomes night."
  ],
  "run": [
    "The batters can run to swap ends.",
    "Each completed swap usually adds one run to the score."
  ],
  "six": [
    "A six earns six runs.",
    "The batter hits the ball over the boundary without a bounce."
  ],
  "zero": [
    "Zero means none.",
    "Imagine an empty basket. How many apples are in it?"
  ]
}
async function* replies(data,abort){
 Object.assign(data,config())
 if(data.coach){
  const corrected=englishHint(data.q)
  if(corrected){yield corrected;yield 'Can you try that sentence with me?';return}
 }
 const sum=arithmetic(data.q)
 if(sum){yield* sum;return}
 const key=quick(data.q,data.history)
 if(key){yield* answers[key];return}
 if(bridge){
  const ticket=generation
  let part=await native('chat',data)
  while(part&&ticket===generation){yield part;if(ticket!==generation)return;part=await native('more')}
  return
 }
 yield 'Try asking “Why is the sky blue?”, “Why do bees make honey?”, or “What is 7 times 8?”'
}
function home(){stop();quiz=null;historyLog=[];score();show('');window.family=parent&&useDoll?style:null;window.dispatchEvent(new Event('character'));$('canvas').hidden=parent&&!window.family;id('portrait').hidden=!parent||!!window.family;if(parent)$('#portrait img').src=photo;else $('#portrait img').removeAttribute('src')
words.innerHTML='<h1>'+(parent?'Family time!':'Hi, I’m <em>Buddy!</em>')+' <span>👋</span></h1><p>What would you like to learn today?</p>';current=(parent?'I am your AI family helper.':'Hi, I am Buddy!')+' What would you like to learn today?';if(parent)note.textContent=window.family?'AI family avatar':'AI tutor with a family photo'}
id('type').onclick=()=>{stop();type(true)}
id('closeType').onclick=()=>type(false)
form.onsubmit=e=>{e.preventDefault();if(input.value.trim()&&!waiting)ask(input.value.trim())}
async function ask(q,prep){
 if(!quiz&&!ensureSession())return
 const byVoice=!!live
if(quiz&&/^(exit|leave|stop|end) (the )?(quiz|game)[.!? ]*$/i.test(q)){route('talk');return}
if(quiz?.done&&live){choices.querySelector('button')?.click();return}if(quiz){if(!quiz.done){let norm=x=>x.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim(),n=norm(q).replace(/\b(one hundred|two hundred|twenty eleven|fifty one|eight|ten|seven|nine|six|five|four|three|two|one|zero)\b/g,x=>({'one hundred':100,'two hundred':200,'twenty eleven':2011,'fifty one':51,eight:8,ten:10,seven:7,nine:9,six:6,five:5,four:4,three:3,two:2,one:1,zero:0})[x]),matches=quiz.answers.filter(a=>(' '+n+' ').includes(' '+norm(a).replace(/^(the|a) /,'')+' '));if(matches.length===1){answer(matches[0]);return}note.textContent='I heard “'+q.slice(0,32)+'”. Tap an answer below.';type(false);if(live)read('Can you say one of the choices again?');return}quiz=null}
resetTurn();let g=generation
if(/(quiz|^(?:let.s |can we |please )?(?:play|start) )/i.test(q)&&/cricket|sachin|animal|space|math/i.test(q)){start(Math.max(0,topics.findIndex(t=>q.toLowerCase().includes(t.slice(0,4).toLowerCase()))));return}
waiting=true;mic.disabled=!live;status('Thinking…');show('Let me think…','You · '+q)
try{
 let text='',v=voiceId
 for await(const part of preparedReply({q,history:historyLog,grade},prep)){
  if(g!==generation)return
  text=(text+' '+part).trim();show(text,'You · '+q)
  if(v===voiceId)enqueue(part,false,prep?.sound);prep=null
 }
 if(g!==generation)return
 if(!text)throw Error()
 countTurn(q,byVoice)
 historyLog.push(['user',q],['assistant',text]);historyLog=historyLog.slice(-8)
 button(choices,'Edit my question',()=>{stop();historyLog.splice(-2);type(true);input.value=q;show('What did you want to ask?')})
}catch{if(g===generation){finish();show('My offline helper is taking a break. Try a quiz below.');return}}
if(g===generation){waiting=false;mic.disabled=false;if(!pending)resumeListening()}}
function start(i){modal.close();resetTurn();historyLog=[];openQuiz(i)}
function beginQuiz(i){quiz={i,list:i===3?[0,1,2].map(maths):shuffle(questions[i].slice(grade===2?0:3,grade===2?5:8)).slice(0,3),at:0,points:0};question();scrollTo(0,0)}
function question(){resetTurn();let z=quiz,q=z.list[z.at];paintSteps(z.at);z.done=false;z.answers=shuffle(q.slice(1,4));show(q[0],topics[z.i]+' • '+(z.at+1)+' of 3');z.answers.forEach(a=>button(choices,a,()=>answer(a)));current=q[0]+' '+z.answers.join(', or ');read()}
function answer(a){let z=quiz;if(!z||z.done)return;resetTurn();z.done=true;let [q,right,,,why]=z.list[z.at],ok=right===a
addStats(explorer,topicFor[activeRoute],{attempts:1,right:+ok});if(ok){z.points+=10;award(10)}paintSteps(z.at,ok)
let text=(ok?pick(['You got it! ','Exactly! ','That’s right! ']):pick(['Nice try. ','Let’s check together. '])+'It’s '+right+'. ')+why
historyLog.push(['assistant',q],['user',a],['assistant',text])
show(text,ok?'Correct!  +10 ★':'You chose '+a)
button(choices,z.at===2?'See results':'Next question',()=>{if(++z.at<3)question();else{resetTurn();quiz=null;completeRound(z.i,z.points);show('You earned '+z.points+' stars!','Round complete');button(choices,'Play again',()=>start(z.i),'primary');button(choices,'All games',()=>route('hub'));read()}},'primary');read(text.slice(0,text.indexOf(why)).trim());enqueue(why)}
function openPanel(title){panel.classList.remove('family');if(session)endPractice(false);if(live||waiting)finish();else stop();panel.replaceChildren();let h=document.createElement('h2');h.textContent=title;panel.append(h);modal.showModal();modal.scrollTop=0}
function info(t){let p=document.createElement('p');p.textContent=t;panel.append(p);return p}
function wide(t,f,c=''){return button(panel,t,f,'wide '+c)}
id('close').onclick=()=>modal.close();modal.onclose=()=>{if(!modal.open&&!quiz&&!session){if(bridge&&!live)native('cancel');quiet()}}
const chooseTutor=()=>{openPanel('Choose your buddy');wide('🤖   Buddy the robot',()=>choose(false),parent?'':'primary');if(photo){
wide('Family photo tutor',()=>choose(true),parent&&!useDoll?'primary':'')
if(isMac){
 const animated = get('portraitVideo',true)
 wide(animated?'LivePortrait video · On':'LivePortrait video · Off',()=>{
  save('portraitVideo',!animated)
  chooseTutor()
 })
 info('LivePortrait makes a video for each reply. Turn it off for faster replies with simple lip sync.')
}
if(style)wide('Talking 3D family avatar',()=>choose(true,true),parent&&useDoll?'primary':'')
if(!bridge){let gen=wide(style?'Recreate avatar from photo':'Create 3D avatar from photo',async()=>{
let original=photo;gen.disabled=true;gen.textContent='Creating on this Mac…'
try{let result=await(await post('avatar',{image:original})).json()
if(original!==photo)return;style=result;save('style',style);if(modal.open&&gen.isConnected)choose(true,true)}
catch{gen.disabled=false;gen.textContent='Try creating avatar again';if(gen.isConnected)info('Make sure Ollama is running with Qwen3-VL installed.')}})}
}
info('With a parent’s permission, choose a clear, front-facing photo of one person. It stays on this device. '+(bridge?'Buddy can animate the mouth when it detects a face. The voice is Buddy’s.':'The optional 3D cartoon uses approximate features and a built-in voice.'))
let file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;panel.append(file);wide(photo?'Replace parent photo':'Add parent photo',()=>file.click())
file.onchange=async()=>{if(!file.files[0])return;try{let img=await createImageBitmap(file.files[0]),c=document.createElement('canvas'),n=Math.min(img.width,img.height);c.width=c.height=600;c.getContext('2d').drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,600,600);photo=c.toDataURL('image/jpeg',.88);save('photo',photo);style=null;save('style',null);choose(true);chooseTutor()}catch{info('Please choose a JPG, PNG or WebP image.')}}
if(photo)wide('Remove photo',()=>{style=null;save('style',null);photo='';save('photo','');choose(false)})}
id('switch').onclick=()=>{if(prefs(explorer).photo)gate(chooseTutor)}
function choose(v,doll=false){useDoll=doll;save('doll',doll);parent=v;save('parent',v);modal.close();route("talk",true)}
id('settings').onclick=()=>{openPanel('Settings');info('Grade '+grade+' · Choose your voice. Parents can change your grade in Manage profiles.')
if(bridge&&prefs(explorer).voice){
 const result=info('Check your microphone and hear a voice sample.')
 wide('Test microphone and voice',async()=>{
  quiet()
  const ticket=voiceId
  const sample='Testing, one, two, three.'
  result.textContent='Say “'+sample+'” out loud.'
  try{
   const heard=await native('listen',{predict:false})
   if(ticket!==voiceId||!result.isConnected)return
   result.textContent=heard?'Buddy heard: '+heard:'Buddy didn’t hear any words. Try speaking closer to the microphone.'
   if(heard)enqueue(sample,true)
  }catch(error){
   if(ticket===voiceId&&result.isConnected)result.textContent=String(error)
  }
 })
}
info('Offline voice')
if(!bridge||isMac)button(panel,'Sunny',()=>{sunny=true;male=false;storeVoice();id('settings').click();read('Hi there! What are you curious about today?',true)},sunny?'primary':'')
for(let [name,m] of [[bridge&&!isMac?'Voice 1':'Heart',false],[bridge&&!isMac?'Voice 2':'Michael',true]])button(panel,name,()=>{male=m;sunny=false;storeVoice();id('settings').click();read('Hello! Let’s learn something new together.',true)},!sunny&&m===male?'primary':'')
info('Speaking pace')
for(const [label,value] of [['Gentle',.88],['Natural',1],['Lively',1.1]])button(panel,label,()=>{pace=value;storeVoice();id('settings').click();read('Let’s explore together. How does this feel?',true)},pace===value?'primary':'')
wide('Read answers aloud · '+(auto?'On':'Off'),()=>{auto=!auto;storeVoice();id('settings').click()});wide('Switch explorer',()=>{modal.close();route('welcome')});if(prefs(explorer).photo)wide('Switch buddy',()=>id('switch').click());wide('Family centre',()=>gate(()=>parents()));info('Buddy is an AI and can make mistakes. Learn together with an adult. Tap Talk to clear the conversation. Voice recordings are processed locally and are not saved by Buddy.')}
home()

if(bridge)native('features').then(mode=>{$('footer').lastChild.textContent=' Offline on '+(isMac?'Mac':'iPad')+' · '+mode}).catch(()=>{})
mic.onclick=()=>{stop();type(true)}
mic.querySelector('span').textContent='Type to Buddy'
$('footer').lastChild.textContent=' Browser preview · Progress saved on this device'
