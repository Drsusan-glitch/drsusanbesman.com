(function(){
/* Automated FAQ assistant ("Questions? Ask here"), on every page.
   Answers come from the FAQ list below; every answer ends with a next step.
   Insurance questions use assets/insurance.js (loaded when the chat opens),
   so "Do you take Cigna?" gets a real answer from the plan list.
   Keys match whole words; a key ending in * also matches longer words
   ("suicid*" matches suicide and suicidal). */
var root=(document.currentScript&&document.currentScript.src||'').replace(/assets\/chat\.js.*$/,'');
var ALMA='https://secure.helloalma.com/providers/susan-albinder/';
var BOOK='<a href="'+ALMA+'" target="_blank" rel="noopener">Schedule a Free Consultation →</a>';
var CALL='<a href="tel:+15614454787">(561) 445-4787</a>';
var COACH='<a href="'+root+'services/life-coaching/">Life coaching →</a>';
var INS_GENERAL='I’m in network with many plans through Alma, including Aetna, Cigna, UnitedHealthcare, Optum, Oxford and Oscar, plus several employee assistance programs (EAPs). <b>Type the name on your insurance card</b> and I’ll check my list. <a href="'+root+'book/#insurance">See all plans →</a>';
// Words that make a message an insurance question
var INS_KEYS=['insurance','insured','in network','in-network','copay','co-pay','copays','deductible','coverage','covered','eap','eaps','employee assistance','aetna','cigna','unitedhealthcare','united healthcare','unitedhealth','united health','uhc','optum','oxford health','umr','geha','meritain','carelon','centivo','surest','luminare','evhc','trustmark','allsavers','medicare','medicaid','tricare','humana','blue cross','bluecross','blue shield','bcbs','florida blue','anthem','ambetter','avmed','molina','kaiser','wellcare'];
// Insurers people ask about that aren't on the list (for a clear "not on my list" reply)
var OTHER=['humana','ambetter','avmed','molina','kaiser','wellcare'];
var FAQ=[
{k:['crisis','suicid*','kill myself','hurt myself','harm myself','end my life','want to die','emergency','emergencies','self harm','self-harm','988'],a:'If you are in crisis or thinking about harming yourself, please call or text <b>988</b> (Suicide &amp; Crisis Lifeline) or call <b>911</b> now. This chat is not monitored and cannot provide emergency help.'},
{k:['out of network','out-of-network','superbill*','reimburse*'],a:'For questions about out-of-network benefits, please call '+CALL+' and we’ll go over your options.'},
{k:['outside florida','out of state','another state','other state','different state','not in florida','dont live in florida','don\'t live in florida','don’t live in florida','life coach*','coaching online'],a:'Therapy is for people located in Florida, because my license covers clients in Florida. Wherever you live, I offer <b>life coaching</b> online by video: $200 per 45–60 minute session, and you can ask for a free 15-minute intro call first. '+COACH},
{k:['cost*','fee','fees','price*','pricing','how much','afford*','private pay','self pay','self-pay','rate','rates','pay','payment*'],a:'The first call is free. Private pay is $200 per individual session and $250 per couples or co-parenting session. I’m also in network with many insurance plans through Alma; type your plan’s name and I’ll check my list. '+BOOK},
{k:['book','booking','appointment*','schedule','scheduling','consult*','get started','how do i start','how to start','where do i start','first session','availability','openings','wait list','waitlist'],a:'Start with a free 15–20 minute call, booked on my secure, HIPAA-compliant Alma portal. Choose a time, complete the intake forms Alma emails you, and then we meet in person in Boca Raton or by video anywhere in Florida. '+BOOK+'<br>Prefer to talk first? Call '+CALL+'.'},
{k:['rebuild','method','pillar*','signature','framework'],a:'The REBUILD Method™ is the framework I use in therapy, built on seven pillars: Restore Your Foundation, Explore What Has Changed, Believe in Yourself, Understand Yourself Again, Intentional Living, Love, and Design Your Next Chapter. You can return to any pillar as your needs change. <a href="'+root+'rebuild-method/">How it works →</a>'},
{k:['divorce*','co-parent*','coparent*','separation','separated','separating','custody','ex husband','ex-husband','my ex'],a:'I offer divorce recovery therapy and co-parenting counseling, and I’m certified by the High Conflict Institute. <a href="'+root+'services/divorce-recovery-therapy/">Divorce recovery →</a><br>'+BOOK},
{k:['couple*','marriage','married','partner','husband','wife'],a:'I work with couples who are dating, married, separated, or deciding about the future. <a href="'+root+'services/couples-therapy/">Couples counseling →</a><br>'+BOOK},
{k:['teen*','child','children','kid','kids','my son','daughter','adolescent*'],a:'I see teens one on one, with parent check-ins so you stay informed. <a href="'+root+'services/teen-therapy/">Therapy for teens →</a><br>'+BOOK},
{k:['empty nest','empty-nest','midlife','mid-life','menopause','who am i now'],a:'Midlife changes like an empty nest, menopause or a new chapter at work can shake your sense of who you are. I help women steady themselves and decide what comes next. <a href="'+root+'services/midlife-empty-nest-therapy/">Midlife &amp; empty-nest therapy →</a><br>'+BOOK},
{k:['anxiety','anxious','worry','worried','worries','panic','overwhelm*','stress*'],a:'I offer anxiety therapy for worry, overwhelm and overthinking, in Boca Raton and online in Florida. <a href="'+root+'services/anxiety-therapy/">Anxiety therapy →</a><br>'+BOOK},
{k:['nutrigenomic*','dna','gene','genes','genetic*'],a:'Nutrigenomics testing shows how your genes affect nutrition, mood, and vitamin needs. We review results together and turn them into a plan. <a href="'+root+'services/nutrigenomics-testing/">Learn more →</a>'},
{k:['medical','doctor','hormone*','prescri*','labs','lab work','bloodwork','medication*'],a:'I’m a licensed therapist and certified health coach, not a medical doctor. Medical longevity care is provided separately by Dr. Michael Fleischer, MD, FACOG, Medical Director of Lifelong Balance.'},
{k:['online','virtual','telehealth','video','remote','zoom','in person','in-person','miami','fort lauderdale','palm beach','orlando','tampa','jacksonville'],a:'Yes. Therapy is available in person in Boca Raton or by secure video for anyone located in Florida. <a href="'+root+'services/online-therapy-florida/">How online therapy works →</a><br>Outside Florida? '+COACH},
{k:['difference','therapy or coaching','coaching','wellness','services','service','offer','which','right for me','help with'],a:'I offer psychotherapy in Boca Raton and online in Florida, guided by the REBUILD Method™: divorce recovery, midlife and the empty nest, anxiety, couples and co-parenting counseling, and therapy for teens. Separately, I offer life coaching online wherever you live, plus health &amp; wellness coaching and nutrigenomics testing. <a href="'+root+'services/">See all services →</a>'},
{k:['guide','free guide','pdf','download','workbook','checklist'],a:'My free guide, <em>Rebuilding After Divorce</em>, has gentle first steps, simple worksheets and a 30-day plan. <a href="'+root+'guide/">Get the free guide →</a>'},
{k:['where are you','location','located','office','address','boca','directions','parking'],a:'My office is at 950 Peninsula Corporate Circle, Suite 3024, Boca Raton, FL 33487. I also see clients by secure video anywhere in Florida. '+BOOK},
{k:['podcast','interview','listen'],a:'You can hear me on the NY Executive Podcast, talking about the REBUILD Method™ and starting over after divorce. <a href="'+root+'about/#podcast">Listen (about 5 minutes) →</a>'},
{k:['course*','self-paced','self paced','newsletter','email list','mailing list','sign up','subscribe'],a:'There’s no self-paced program yet. To hear about new articles and resources first, join my email list. You’ll get my free guide right away. <a href="'+root+'guide/">Get the free guide →</a>'},
{k:['credential*','qualified','qualification*','background','experience','phd','license*','licensed','who are you','about'],a:'Dr. Susan Besman, Ph.D., LMFT is a Licensed Marriage &amp; Family Therapist with more than 25 years of experience, a Board-Certified Diplomate of A4M, and a certified health coach. <a href="'+root+'about/">Read her story →</a>'},
{k:['phone','call','email','contact','reach','talk to','speak'],a:'Call '+CALL+' or email <a href="mailto:drsusan@drsusanbesman.com">drsusan@drsusanbesman.com</a>. Please don’t include health information in email. '+BOOK}
];
var CHIPS=['How do I book?','Do you take my insurance?','What does it cost?','I live outside Florida','What is the REBUILD Method?'];
var css='#sbc *{box-sizing:border-box;font-family:Mulish,sans-serif}#sbc{position:fixed;right:clamp(12px,3vw,28px);bottom:clamp(12px,3vw,28px);z-index:9999}'+
'#sbc .fab{display:flex;align-items:center;gap:10px;background:#4F6F5A;color:#FAF7EE;border:0;border-radius:100px;padding:14px 22px 14px 16px;font-size:16px;font-weight:700;cursor:pointer;box-shadow:0 10px 30px rgba(47,68,54,.35)}'+
'#sbc .fab:hover{background:#2F4436}@media(max-width:720px){#sbc .fab{width:56px;height:56px;padding:0;gap:0;justify-content:center}#sbc .fab .t{display:none}#sbc .fab i{width:34px;height:34px;font-size:18px}}#sbc .fab i{width:28px;height:28px;border-radius:50%;background:#F2CF5B;color:#2F4436;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:15px}'+
'#sbc .win{width:min(390px,calc(100vw - 24px));height:min(560px,calc(100vh - 110px));background:#FAF7EE;border-radius:20px;box-shadow:0 24px 70px rgba(47,68,54,.34);overflow:hidden;display:flex;flex-direction:column}'+
'#sbc .hd{background:#4F6F5A;color:#FAF7EE;padding:18px 20px;display:flex;align-items:center;gap:12px}#sbc .hd img{height:40px;width:auto}#sbc .hd b{display:block;font-family:"Cormorant Garamond",serif;font-size:21px;font-weight:600}'+
'#sbc .hd small{font-size:12px;color:#C9D6C3}#sbc .x{margin-left:auto;background:none;border:0;color:#FAF7EE;font-size:26px;cursor:pointer;line-height:1;padding:4px 8px}'+
'#sbc .log{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:10px}#sbc .m{max-width:86%;padding:12px 15px;border-radius:16px;font-size:15px;line-height:1.5;color:#2F4436}'+
'#sbc .m a{color:#4F6F5A;font-weight:700}#sbc .m p{margin:0 0 8px}#sbc .m p:last-child{margin:0}#sbc .m ul{margin:0 0 8px;padding-left:18px}#sbc .m li{margin:0 0 2px}'+
'#sbc .bot{background:#FFFDF6;border:1px solid #E2E6D2;border-bottom-left-radius:4px;align-self:flex-start}#sbc .me{background:#4F6F5A;color:#FAF7EE;border-bottom-right-radius:4px;align-self:flex-end}'+
'#sbc .chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px 12px}#sbc .chips button{background:#EEF2E2;border:1px solid #DCE3CC;color:#2F4436;border-radius:100px;padding:8px 13px;font-size:13px;font-weight:700;cursor:pointer}#sbc .chips button:hover{background:#F2CF5B}'+
'#sbc form{display:flex;gap:8px;padding:12px;border-top:1px solid #E2E6D2;background:#FFFDF6}#sbc input{flex:1;min-width:0;border:1px solid #CFD6BE;border-radius:100px;padding:12px 16px;font-size:15px;background:#FAF7EE;color:#2F4436}'+
'#sbc input:focus{outline:2px solid #E5B83A}#sbc form button{background:#E5B83A;color:#2F4436;border:0;border-radius:100px;padding:0 18px;font-weight:800;cursor:pointer}'+
'#sbc .ft{font-size:11px;color:#6F7A68;text-align:center;padding:0 12px 10px;background:#FFFDF6}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var w=document.createElement('div');w.id='sbc';document.body.appendChild(w);
var open=false,log,expectPlan=false;
function esc(s){return s.replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function hit(t,k){var pre=k.charAt(k.length-1)==='*';k=pre?k.slice(0,-1):k;
return new RegExp('(^|[^a-z0-9])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(pre?'':'(?![a-z0-9])')).test(t)}
function any(t,keys){for(var i=0;i<keys.length;i++){if(hit(t,keys[i]))return keys[i]}return ''}
function faq(t){for(var i=0;i<FAQ.length;i++){if(any(t,FAQ[i].k))return FAQ[i].a}return ''}
// Make sure the plan list is loaded (it is already on the home and booking pages)
function loadPlans(){if(window.SBInsurance||document.querySelector('script[src*="insurance.js"]'))return;
var s=document.createElement('script');s.src=root+'assets/insurance.js?v=3';s.async=true;document.head.appendChild(s)}
function plans(q){var I=window.SBInsurance;if(!I)return '';var r=I.lookup(q);
if(r.status==='yes'||r.status==='blue'||r.status==='gov')return I.answer(q,{compact:true}).html+(r.status==='yes'?'<p>'+BOOK+'</p>':'');
var other=any(q.toLowerCase(),OTHER);
if(other)return I.answer(other,{compact:true,name:other.charAt(0).toUpperCase()+other.slice(1)}).html;
return ''}
function answer(q){var t=q.toLowerCase();
if(any(t,FAQ[0].k)){expectPlan=false;return FAQ[0].a}
if(expectPlan){expectPlan=false;var p=plans(q);if(p)return p;var f=faq(t);if(f)return f;
if(window.SBInsurance&&q.length<=60)return window.SBInsurance.answer(q,{compact:true}).html}
if(any(t,INS_KEYS)){var a=plans(q);if(a)return a;expectPlan=true;return INS_GENERAL}
var b=faq(t);if(b)return b;
return 'I’m an automated assistant, so I can only answer common questions. For anything else, call '+CALL+', email <a href="mailto:drsusan@drsusanbesman.com">drsusan@drsusanbesman.com</a>, or '+BOOK}
function add(html,who){var d=document.createElement('div');d.className='m '+who;d.innerHTML=html;log.appendChild(d);log.scrollTop=log.scrollHeight}
function ask(q){add(esc(q),'me');setTimeout(function(){add(answer(q),'bot')},350)}
function render(){
if(!open){w.innerHTML='<button class="fab" aria-label="Open chat with questions"><i aria-hidden="true">?</i><span class="t">Questions? Ask here</span></button>';w.querySelector('.fab').onclick=function(){open=true;render()};return}
loadPlans();
w.innerHTML='<div class="win" role="dialog" aria-label="Frequently asked questions"><div class="hd"><img src="'+root+'assets/sb-emblem.png" alt=""><div><b>Ask Dr. Besman’s Office</b><small>Automated FAQ assistant · not a live person</small></div><button class="x" aria-label="Close chat">×</button></div>'+
'<div class="log" aria-live="polite"></div><div class="chips">'+CHIPS.map(function(c){return '<button type="button">'+c+'</button>'}).join('')+'</div>'+
'<form><input aria-label="Type your question" placeholder="Type a question…" autocomplete="off"><button type="submit">Send</button></form><div class="ft">Please don’t share health information here. In crisis, call or text 988.</div></div>';
log=w.querySelector('.log');w.querySelector('.x').onclick=function(){open=false;render()};
add('Hi, I’m the automated assistant for Dr. Susan Besman’s practice. Ask a question or tap one below.','bot');
w.querySelectorAll('.chips button').forEach(function(b){b.onclick=function(){ask(b.textContent)}});
var f=w.querySelector('form'),inp=f.querySelector('input');f.onsubmit=function(e){e.preventDefault();var v=inp.value.trim();if(!v)return;inp.value='';ask(v)};inp.focus()}
render();
})();
