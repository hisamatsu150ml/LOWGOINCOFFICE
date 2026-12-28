import{initializeApp,deleteApp}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,setPersistence,browserLocalPersistence,browserSessionPersistence,updatePassword,reauthenticateWithCredential,EmailAuthProvider}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,getDoc,getDocs,onSnapshot,query,where,orderBy,limit,writeBatch,deleteField,FieldPath}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
/* 日時はすべて日本時間の文字列（YYYY-MM-DD / HH:MM）で扱う */
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
const jst=(t=Date.now())=>{const[d,h]=fmt.format(new Date(t)).split(' ');return{d,h}};
/* 1回の描画で何百回も使うので、同じ1秒の間は計算し直さない */
let nowK,nowV;const now=()=>{const k=Math.floor(Date.now()/1000);if(k!==nowK){nowK=k;nowV=jst()}return nowV},today=()=>now().d;
const add=(d,n)=>{const x=new Date(d+'T00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const dow=d=>new Date(d+'T00:00Z').getUTCDay(),W='日月火水木金土';
const md=d=>`${+d.slice(5,7)}/${+d.slice(8)}（${W[dow(d)]}）`;
const addM=(m,n)=>{const x=new Date(m+'-01T00:00Z');x.setUTCMonth(x.getUTCMonth()+n);return x.toISOString().slice(0,7)};
const dom=(m,n)=>{const l=add(addM(m,1)+'-01',-1);return n>+l.slice(8)?l:`${m}-${String(n).padStart(2,'0')}`}; // その日がない月は月末
/* 日本の祝日（国民の祝日に関する法律、2022年以降の日付）。春分・秋分は天文計算の近似式で、正式な日付は前年2月の官報で決まる */
const HOL={};
const holY=y=>HOL[y]||=(()=>{const h={},p=(m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,mon=(m,n)=>{const w=dow(p(m,1));return p(m,1+(8-w)%7+(n-1)*7)},eq=b=>Math.floor(b+.242194*(y-1980)-Math.floor((y-1980)/4));
  for(const[d,n]of[[p(1,1),'元日'],[mon(1,2),'成人の日'],[p(2,11),'建国記念の日'],[p(2,23),'天皇誕生日'],[p(3,eq(20.8431)),'春分の日'],[p(4,29),'昭和の日'],[p(5,3),'憲法記念日'],[p(5,4),'みどりの日'],[p(5,5),'こどもの日'],[mon(7,3),'海の日'],[p(8,11),'山の日'],[mon(9,3),'敬老の日'],[p(9,eq(23.2488)),'秋分の日'],[mon(10,2),'スポーツの日'],[p(11,3),'文化の日'],[p(11,23),'勤労感謝の日']])h[d]=n;
  const l=Object.keys(h);for(const d of l){if(!h[add(d,1)]&&h[add(d,2)])h[add(d,1)]='国民の休日';if(!dow(d)){let x=add(d,1);while(h[x])x=add(x,1);h[x]='振替休日'}}return h})();
const hol=d=>holY(+d.slice(0,4))[d]||'';
const COLORS=['#1f63c4','#14784c','#b4540a','#7446c4','#0b7285','#8a5a00','#a12f6b','#4a5a66','#c2255c','#2b8a3e','#364fc7'];
const OFF={soft:{m:'△',s:'先約アリ',l:'予定変更可能な先約アリ'},full:{m:'✕',s:'出勤不可',l:'完全出勤不可'}};

/* 配色テーマ：基本4色＋差し色2色（sw）。p は人の色11（COLORS と同じ順、先頭が代表）の [帯の色, 文字色] */
const SKIN=[
{"k":"sand","t":"上原あかり","bg":"#fbf8f2","soft":"#f2ebdd","card":"#ffffff","ink":"#1f2f4d","sub":"#5a647c","line":"#ddd4c2","sw":["#fbf8f2","#1f2f4d","#ecc263","#c94a39","#1a7f76","#b196de"],"hot":"#c94a39","ht":"#ffffff","p":[["#b196de","#1f2f4d"],["#1f2f4d","#ffffff"],["#c94a39","#ffffff"],["#ecc263","#1f2f4d"],["#1a7f76","#ffffff"],["#6fa8dc","#1f2f4d"],["#8f5834","#ffffff"],["#e79ab0","#1f2f4d"],["#833d89","#ffffff"],["#59cb8b","#1f2f4d"],["#395eb2","#ffffff"]]},
{"k":"mono","t":"大塚ダイキ","bg":"#ffffff","soft":"#f2f2f2","card":"#ffffff","ink":"#161616","sub":"#5e5e5e","line":"#dadada","sw":["#ffffff","#161616","#c4c4c4","#f2512a","#2f62d9","#f6c927"],"hot":"#f2512a","ht":"#161616","p":[["#c4c4c4","#161616"],["#161616","#ffffff"],["#f2512a","#161616"],["#f6c927","#161616"],["#2f62d9","#ffffff"],["#2f9e6e","#161616"],["#f3a6bd","#161616"],["#8a5a3c","#ffffff"],["#6b2d7d","#ffffff"],["#03b4e9","#161616"],["#005d6f","#ffffff"]]},
{"k":"night","t":"竹ノ内舞","dark":1,"bg":"#17182e","soft":"#24264a","card":"#24264a","ink":"#f1f0ff","sub":"#b0b0d4","line":"#3a3d6b","fld":"#32356a","seg":"#5156a0","sw":["#17182e","#24264a","#b7a8f3","#7fe0c3","#ff8d78","#f8d55c"],"hot":"#7fe0c3","ht":"#17182e","p":[["#f1f0ff","#17182e"],["#a893f5","#17182e"],["#7fe0c3","#17182e"],["#f8d55c","#17182e"],["#ff8d78","#17182e"],["#6db4ff","#17182e"],["#f59ac4","#17182e"],["#b9d77a","#17182e"],["#938654","#17182e"],["#1c989c","#17182e"],["#4eb068","#17182e"]]},
{"k":"bordeaux","t":"吉川ゆいな","bg":"#fdf8f5","soft":"#f6e8e3","card":"#ffffff","ink":"#4a1524","sub":"#7d5560","line":"#e8d3cc","sw":["#fdf8f5","#5c1a2b","#f0aba6","#cf8a35","#26768a","#98a845"],"hot":"#a8622a","ht":"#ffffff","p":[["#98a845","#4a1524"],["#5c1a2b","#ffffff"],["#f0aba6","#4a1524"],["#cf8a35","#4a1524"],["#26768a","#ffffff"],["#7c69ae","#ffffff"],["#7a5a44","#ffffff"],["#a9cfd6","#4a1524"],["#005f0a","#ffffff"],["#d59cf8","#4a1524"],["#49a5f0","#4a1524"]]},
{"k":"cobalt","t":"吉川ゆうき","bg":"#f9faff","soft":"#e9eefb","card":"#ffffff","ink":"#14275f","sub":"#53618c","line":"#d2dbf0","sw":["#f9faff","#1d3fbb","#a9c4f5","#ff8a3d","#17835a","#f07ab3"],"hot":"#ff8a3d","ht":"#14275f","p":[["#a9c4f5","#14275f"],["#1d3fbb","#ffffff"],["#ff8a3d","#14275f"],["#17835a","#ffffff"],["#f07ab3","#14275f"],["#f3cf45","#14275f"],["#6a4fb5","#ffffff"],["#5f677d","#ffffff"],["#892504","#ffffff"],["#2cd4b1","#14275f"],["#a59966","#14275f"]]},
{"k":"emerald","t":"榊原柊真","dark":1,"bg":"#10211d","soft":"#1b342d","card":"#1b342d","ink":"#f5f0e1","sub":"#b3c4b8","line":"#2f4d44","fld":"#27463d","seg":"#3f6658","sw":["#10211d","#7cc29a","#f5ecd5","#dfae3c","#ee7a5c","#74b0f0"],"hot":"#d9b45b","ht":"#10211d","p":[["#f5ecd5","#10211d"],["#7cc29a","#10211d"],["#dfae3c","#10211d"],["#74b0f0","#10211d"],["#ee7a5c","#10211d"],["#c79be0","#10211d"],["#c4d65e","#10211d"],["#a9b0ad","#10211d"],["#7c9217","#10211d"],["#1d97a2","#10211d"],["#1de4f4","#10211d"]]},
{"k":"grape","t":"堀内リンカ","bg":"#fbf9fe","soft":"#efe9fa","card":"#ffffff","ink":"#2f1f57","sub":"#675a87","line":"#dcd2f0","sw":["#fbf9fe","#3d2a6b","#c6b0f2","#c8e24e","#ff7d5a","#1fa0a6"],"hot":"#c8e24e","ht":"#2f1f57","p":[["#c6b0f2","#2f1f57"],["#3d2a6b","#ffffff"],["#c8e24e","#2f1f57"],["#ff7d5a","#2f1f57"],["#1fa0a6","#2f1f57"],["#f3a3c9","#2f1f57"],["#f2c43d","#2f1f57"],["#6f687e","#ffffff"],["#005f0a","#ffffff"],["#892504","#ffffff"],["#71a342","#2f1f57"]]}];
/* 読みやすさの下限。背景 bs に対する明暗差が min に届くまで、色 c を文字色 to に寄せる */
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),lum=c=>rgb(c).reduce((a,v,i)=>a+[.2126,.7152,.0722][i]*((v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4),0);
const cr=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)};
const fit=(c,bs,min,to)=>{const a=rgb(c),b=rgb(to);let o=c;for(let i=1;i<=20&&bs.some(g=>cr(o,g)<min);i++)o='#'+a.map((v,j)=>Math.round(v+(b[j]-v)*i/20).toString(16).padStart(2,'0')).join('');return o};
const skin=()=>SKIN.find(x=>x.k===ui.skin)||SKIN[0];
function paint(){const k=skin(),st=document.documentElement.style,set=(n,v)=>st.setProperty('--'+n,v);st.setProperty('color-scheme',k.dark?'dark':'light','important');
  for(const n of['bg','soft','card','ink','line','hot','ht'])set(n,k[n]);
  const g=[k.bg,k.soft,k.card,k.fld||k.soft];set('sub',fit(k.sub,g,6.5,k.ink));set('edge',fit(k.hot,g,3.2,k.ink));k.p.forEach(([c],i)=>{const m=t=>'#'+rgb(c).map((v,j)=>Math.round(v*t+rgb(k.bg)[j]*(1-t)).toString(16).padStart(2,'0')).join('');let t=.45;while(t>.1&&cr(m(t),k.ink)<5)t-=.03;set('q'+i,m(t))});k.p.forEach(([c],i)=>set('k'+i,fit(c,g,3.2,k.ink)));
  set('fld',k.fld||k.soft);set('fld2',k.fld||k.card);set('seg',k.seg||k.card);k.p.forEach(([c,t],i)=>{set('p'+i,c);set('t'+i,t)})}
let ui={skin:'sand',me:'',tab:'calendar',month:today().slice(0,7),day:today(),bu:'',bs:'10:00',be:'19:00',bw:'o',bm:'pick',wd:[],rf:today(),rt:addM(today().slice(0,7),3),keep:true,ex:[],sub:'shift',pick:[],fu:'',fa:false};
try{Object.assign(ui,JSON.parse(localStorage.getItem('lowgo-office-ui')))}catch{}

const U=id=>S.users.find(u=>u.id===id),act=()=>S.users.filter(u=>u.active),
/* 権限：代表（すべて）／従業員（自分の入力）／外部（出退勤ボタンと閲覧だけ）。シフトと出勤不可の対象は代表以外、打刻は全員 */
staff=()=>act().filter(u=>u.role!=='owner'),me=()=>U(ui.me);
const RL={owner:'代表',staff:'従業員',ext:'外部'};
const boss=()=>me().role==='owner',can=u=>boss()||(u===ui.me&&me().role==='staff');
const hm=t=>t.replace(/^0/,''),rng=x=>hm(x.s)+(x.e?'–'+hm(x.e):'〜'); // 終了なしは「10:00〜」
/* 時刻の入力。1130、930、9、11:30、11時30分、全角のどれでも HH:MM に直す。空欄は ''、読めないときは null */
const tm=x=>{x=x.normalize('NFKC').replace(/\s/g,'').replace('半','30分');if(!x)return'';
  const m=x.match(/^(\d{1,2})[:.時](?:(\d{1,2})分?)?$/)||x.match(/^(\d{1,2}?)(\d\d)?$/);if(!m||+m[1]>23||+(m[2]||0)>59)return null;return m[1].padStart(2,'0')+':'+(m[2]||'0').padStart(2,'0')};
const TMNG='時刻は 1130 や 11:30 のように入れてください',tin=(id,x,req='')=>`<input class="tm num" id="${id}" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="${req?'例 1130':'なし'}" value="${esc(x)}" ${req}>`;
const log=(kind,text)=>S.logs.unshift({id:uid(),at:Date.now(),by:ui.me,name:me().name,kind,text});
const openP=u=>S.punches.find(p=>p.u===u&&p.d===today()&&!p.o);
/* 働き方：w は 'o'=出社、'h'=在宅 */
const wk=x=>x?.w==='h'?'h':'o',WL={o:'出社',h:'在宅'},wl=x=>WL[wk(x)];
const plist=(u,d)=>S.punches.filter(p=>p.u===u&&p.d===d).sort((a,b)=>a.i<b.i?-1:1);
const evs=(d,f=()=>true)=>S.events.filter(x=>x.d===d&&f(x)).sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0);
const eu=x=>x.u==='all'?{name:'全員',color:'var(--all)'}:U(x.u),et=x=>x.s?rng(x):'終日',el=x=>`${x.t}（${eu(x).name}）${md(x.d)} ${et(x)}`;

/* ---- ルール（画面側だけでなくここでも権限を確認する） ---- */
function sweep(){let n=0;for(const p of S.punches)if(!p.o&&p.d<today()){p.o='23:59';p.auto=true;n++}if(n)save();return n}
function setShift(u,d,s,e,w){
  if(!can(u)||U(u).role==='owner')return'権限がありません';
  const k=u+'|'+d,old=S.shifts[k];
  if(s===null){if(old){delete S.shifts[k];log('shift',`${U(u).name}さんの ${md(d)} のシフト ${rng(old)} を削除`)}return}
  if(S.offs[k]==='full')return'完全出勤不可の日には登録できません';
  if(!s)return'開始時刻を入れてください';if(e&&s>=e)return'終了は開始より後の時刻にしてください';
  w=w||wk(old);if(old&&old.s===s&&old.e===e&&wk(old)===w)return;
  S.shifts[k]={s,e,w,by:ui.me};
  log('shift',`${U(u).name}さんの ${md(d)} のシフトを ${old?rng(old)+' '+wl(old)+' から '+rng({s,e})+' '+WL[w]+' に変更':rng({s,e})+' '+WL[w]+' で登録'}`)}
/* 代表だけ：d 以降のシフトをまとめて消す。u が空なら従業員全員 */
const since=(u,d)=>Object.keys(S.shifts).filter(k=>{const[a,b]=k.split('|');return b>=d&&(u?a===u:staff().some(x=>x.id===a))}).sort((a,b)=>a.split('|')[1]<b.split('|')[1]?-1:1);
function delSince(u,d){if(!boss())return;const ks=since(u,d),old=ks.map(k=>[k,S.shifts[k]]);if(!ks.length)return;ks.forEach(k=>delete S.shifts[k]);
  log('shift',`${u?U(u).name+'さん':'全員'}の ${md(d)} 以降のシフト ${ks.length}件をまとめて削除`);const L=S.logs[0].id;
  return()=>{for(const[k,x]of old)S.shifts[k]||=x;S.logs=S.logs.filter(x=>x.id!==L)}}
/* 代表だけ：シフトを別の日へ移す。移動先に同じ人のシフトがあれば入れ替える */
function canMove(k,d){const[u,f]=k.split('|');return boss()&&S.shifts[k]&&d!==f&&S.offs[u+'|'+d]!=='full'}
function moveShift(k,d){
  const[u,f]=k.split('|'),to=u+'|'+d;if(!boss()||!S.shifts[k]||d===f)return;
  if(S.offs[to]==='full')return toast(`${md(d)} は${U(u).name}さんの完全出勤不可の日です`);
  const a=S.shifts[k],b=S.shifts[to],a0={...a},b0=b&&{...b};S.shifts[to]={...a,by:ui.me};if(b)S.shifts[k]={...b,by:ui.me};else delete S.shifts[k];
  log('shift',b?`${U(u).name}さんの ${md(f)} と ${md(d)} のシフトを入れ替え`:`${U(u).name}さんのシフト ${rng(a)} を ${md(f)} から ${md(d)} に移動`);const L=S.logs[0];
  ui.day=d;save();draw();toast((b?`${md(f)} と ${md(d)} を入れ替えました`:`${md(d)} に移動しました`)+(S.offs[to]==='soft'?'（先約アリの日です）':''),()=>{S.shifts[k]=a0;if(b0)S.shifts[to]=b0;else delete S.shifts[to];S.logs=S.logs.filter(x=>x!==L)})}
/* まとめて入力の対象日。日付選択と、曜日の繰り返し（開始日〜終了月の末日）の2通り */
function targets(){
  const st=(d,t)=>S.offs[ui.bu+'|'+d]===t,has=d=>!!S.shifts[ui.bu+'|'+d];
  let all=ui.pick,full=[],kept=[],hs=[]; // hs：繰り返しのときだけ外す祝日
  if(ui.bm==='rep'){all=[];if(ui.rf&&ui.wd.length)for(let d=ui.rf,e=add(addM(ui.rt,1)+'-01',-1);d<=e;d=add(d,1))if(ui.wd.includes(dow(d)))all.push(d);
    hs=all.filter(hol);all=all.filter(d=>!hol(d));full=all.filter(d=>st(d,'full'));kept=ui.keep?all.filter(d=>has(d)&&!st(d,'full')):[]}
  const ds=all.filter(d=>!st(d,'full')&&!kept.includes(d)&&!(ui.bm==='rep'&&ui.ex.includes(d)));
  return{all,full,kept,hs,ds,soft:ds.filter(d=>st(d,'soft')),ov:ds.filter(has)}}
const few=l=>l.slice(0,4).map(md).join('、')+(l.length>4?` ほか${l.length-4}日`:'');
const ym=m=>`${+m.slice(0,4)}年${+m.slice(5)}月`,wds=()=>[1,2,3,4,5,6,0].filter(i=>ui.wd.includes(i)).map(i=>W[i]).join('・');
function setOff(u,d,t){
  if(!can(u)||U(u).role==='owner')return'権限がありません';
  const k=u+'|'+d;if(S.offs[k]===t||(!t&&!S.offs[k]))return;
  if(t==='full'&&S.shifts[k])setShift(u,d,null);
  if(t)S.offs[k]=t;else delete S.offs[k];
  log('off',`${U(u).name}さんの ${md(d)} を「${t?OFF[t].l:'登録なし'}」に変更`)}
function setEvent(x,q){ // q が null なら削除。従業員は自分の予定だけ、代表は全員分
  if((x&&!can(x.u))||(q&&!can(q.u)))return'権限がありません';
  if(x&&!S.events.includes(x))return'この予定はすでに削除されています';
  if(!q){S.events=S.events.filter(y=>y!==x);log('event',`予定「${el(x)}」を削除`);return}
  if(!q.t||!q.d)return'予定名と日付を入れてください';
  if(q.e&&!q.s)return'終了だけは登録できません。開始時刻を入れてください';
  if(q.e&&q.s>=q.e)return'終了は開始より後の時刻にしてください';
  if(!boss())q={...q,c:x?.c}; // 色を選べるのは代表だけ
  if(!x){S.events.push({id:uid(),...q});log('event',`予定「${el(q)}」を登録`);return}
  const was=el(x),re=(x.c??null)!==(q.c??null);if(was===el(q)&&!re)return;Object.assign(x,q);
  log('event',was===el(q)?`予定「${was}」の色を変更`:`予定「${was}」を「${el(q)}」に変更`)}
/* 期間でまとめて先約アリ／出勤不可を登録。シフトの有無は問わない（出勤不可はその日のシフトを消す） */
const span=(a,b)=>{const o=[];for(let d=a;d<=b&&o.length<=100;d=add(d,1))o.push(d);return o};
function setOffs(u,a,b,t){
  if(!can(u)||U(u).role==='owner')return'権限がありません';
  if(!a||!b||b<a)return'終了日は開始日以降にしてください';
  const ds=span(a,b);if(ds.length>93)return'一度に登録できるのは3か月分までです';
  if(ds.length===1)return setOff(u,a,t);
  const L=S.logs.length,n=t==='full'?ds.filter(d=>S.shifts[u+'|'+d]).length:0;ds.forEach(d=>setOff(u,d,t));if(S.logs.length===L)return;while(S.logs.length>L)S.logs.shift();
  log('off',`${U(u).name}さんの ${md(a)}〜${md(b)} を「${OFF[t].l}」に変更${n?`（シフト${n}日分を削除）`:''}`)}
/* 繰り返し予定：1回ずつの予定として保存し、同じ g でつなぐ。gr は 'm'=月単位／'w'=毎週、gi は何か月ごとか（なし=1、12=毎年）、gd はその月の何日か */
const gap=(rep,n)=>rep==='y'?12:rep==='n'?+n:1;
const rdates=(d,rep,end,gi=1)=>{const o=[];if(rep==='w')for(let x=d,l=dom(end,31);x<=l;x=add(x,7))o.push(x);else for(let m=d.slice(0,7);m<=end;m=addM(m,gi))o.push(dom(m,+d.slice(8)));return o};
const rlab=(rep,d,n,gi=1)=>rep==='w'?`毎週${W[dow(d)]}曜日`:`${gi===12?`毎年${+d.slice(5,7)}月`:gi>1?gi+'か月ごとの':'毎月'}${n||+d.slice(8)}日`;
const later=x=>S.events.filter(y=>y.g===x.g&&y.d>=x.d);
function setSeries(x,q,rep,end,all,every){
  const gi=gap(rep,every);if(rep&&rep!=='w')rep='m';
  const ser=boss()&&x?.g&&all,L=S.logs.length,one=()=>{while(S.logs.length>L)S.logs.shift()};
  if(ser&&!q){const l=later(x),t=`${x.t}（${eu(x).name}）`;S.events=S.events.filter(y=>!l.includes(y));log('event',`繰り返し予定「${t}」を ${md(x.d)} 以降すべて削除（${l.length}回分）`);return}
  if(ser){const l=later(x).filter(y=>y!==x),was=x.d,err=setEvent(x,q);if(err)return err;one();
    const days=(Date.parse(q.d)-Date.parse(was))/864e5,mo=(+q.d.slice(0,4)-was.slice(0,4))*12+(+q.d.slice(5,7)-was.slice(5,7)),gd=q.d===was?x.gd:+q.d.slice(8),{t,u,s,e,c}=x;x.gd=gd;
    for(const y of l){Object.assign(y,{t,u,s,e,c,gd,d:x.gr==='w'?add(y.d,days):dom(addM(y.d.slice(0,7),mo),gd)})}
    log('event',`繰り返し予定「${x.t}（${eu(x).name}）」を ${md(was)} 以降すべて変更（${l.length+1}回分）：${rlab(x.gr,x.d,gd,x.gi)} ${et(x)}`);return}
  if(!boss()||!rep||!q){const d=x?.d,err=setEvent(x,q);if(!err&&x&&q&&x.d!==d)delete x.g;return err} // 1回だけ日付を動かした予定は、以後の一括変更から外す
  if(q.d&&end<q.d.slice(0,7))return'終了月は予定の日付以降にしてください';
  const err=setEvent(x,q);if(err)return err;one();
  const f=x||S.events.at(-1),ds=rdates(f.d,rep,end,gi);Object.assign(f,{g:uid(),gr:rep,gi,gd:+f.d.slice(8)});const{id,...base}=f;
  for(const d of ds.slice(1))S.events.push({...base,id:uid(),d});
  log('event',`繰り返し予定「${f.t}（${eu(f).name}）」を登録：${rlab(rep,f.d,0,gi)} ${et(f)}、${md(f.d)}から${ym(end)}まで ${ds.length}回`)}
let lastP=0;const twice=()=>Date.now()-lastP<800; // 二度押しで出勤直後に退勤などが記録されるのを防ぐ
function punch(b){if(twice())return;lastP=Date.now();const w=b.dataset.w;sweep();const n=jst(),p=openP(ui.me);
  if(p){p.o=n.h;toast(`${hm(n.h)} に退勤しました`,()=>{p.o=null})}
  else{const q={id:uid(),u:ui.me,d:n.d,i:n.h,o:null,w};S.punches.push(q);toast(`${hm(n.h)} に出勤しました（${WL[w]}）`,()=>{S.punches=S.punches.filter(x=>x!==q)})}
  save();draw()}
function setWork(w){const p=openP(ui.me);if(!p||wk(p)===w||twice())return;p.w=w;log('punch',`${me().name}さんの ${md(p.d)} の打刻を ${WL[w]} に変更`);save();draw();toast(`${WL[w]}に変更しました`)}
function setPunch(id,u,d,i,o,w){
  if(!can(u))return'権限がありません';const n=jst();
  if(!d||!i)return'日付と出勤時刻を入れてください';
  if(d>n.d||(d===n.d&&(i>n.h||o>n.h)))return'未来の時刻は登録できません';
  if(!o&&d<n.d)return'過去の日は退勤時刻が必要です';
  if(o&&o<i)return'退勤は出勤より後の時刻にしてください';
  if(plist(u,d).some(p=>p.id!==id&&i<(p.o||'24:00')&&(o||'24:00')>p.i))return'同じ日の別の打刻と時間が重なっています';
  const p=S.punches.find(x=>x.id===id),txt=`${hm(i)}–${o?hm(o):'勤務中'} ${WL[w]}`;
  if(p){if(p.i===i&&(p.o||'')===o&&p.d===d&&wk(p)===w)return;log('punch',`${U(u).name}さんの ${md(p.d)} の打刻を ${hm(p.i)}–${p.o?hm(p.o):'勤務中'} ${wl(p)} から ${p.d===d?'':md(d)+' '}${txt} に修正`);Object.assign(p,{auto:p.auto&&p.o===o,d,i,o:o||null,w,fix:true})}
  else{S.punches.push({id:uid(),u,d,i,o:o||null,w,fix:true});log('punch',`${U(u).name}さんの ${md(d)} の打刻 ${txt} を追加`)}}

const cl='<path d="M7 19a4.5 4.5 0 0 1 .3-9 5.5 5.5 0 0 1 10.500 1.500A3.800 3.800 0 0 1 17.500 19z" fill="#7f9daa"/>';
const IC={sun:['晴れ','<circle cx="12" cy="12" r="5" fill="#f0a500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="#f0a500" stroke-width="2" stroke-linecap="round"/>'],snow:['雪',`<g transform="translate(0 -4)">${cl}</g><path d="M8 18v.01M12 20v.01M16 18v.01M10 22v.01M14 22v.01" stroke="#5b9bd5" stroke-width="2.600" stroke-linecap="round"/>`],cloud:['くもり',cl],rain:['雨',`<g transform="translate(0 -4)">${cl}</g><path d="M8 17l-1 4M12.500 17l-1 4M17 17l-1 4" stroke="#2b7fd0" stroke-width="2" stroke-linecap="round"/>`]};
const wxH=d=>{const w=wx(d);return w?`<span class="wx num" title="12時 ${IC[w[0]][0]} ${w[1]}℃"><svg viewBox="0 0 24 24" role="img" aria-label="${IC[w[0]][0]}">${IC[w[0]][1]}</svg><b>${w[1]}°</b></span>`:''};

/* ---- 描画 ---- */
const I=(p,c='ic')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const P={off:'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',home:'M3 11.500 12 4l9 7.500M5.500 10v10h13V10M10 20v-6h4v6',exit:'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',me:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6 8-6s8 2 8 6',adm:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',l:'M15 5l-7 7 7 7',r:'M9 5l7 7-7 7',add:'M12 5v14M5 12h14'};
const wsel=(p,w)=>`<div class="wsel" role="radiogroup" aria-label="働き方">${['o','h'].map(k=>`<label for="${p}w${k}"><input class="sr" type="radio" name="${p}w" id="${p}w${k}" value="${k}" ${k===w?'checked':''}><span><i class="wm ${k}"></i>${WL[k]}</span></label>`).join('')}</div>`,readW=p=>document.querySelector(`[name=${p}w]:checked`).value;
const dot=(u,x)=>`<i class="${x&&wk(x)==='h'?'h':''}" ${col(u)}></i>`;
const cix=c=>Math.max(0,COLORS.indexOf(c)),cvar=c=>c.startsWith('var')?`--c:${c};--ct:var(--bg)`:`--c:var(--p${cix(c)});--ct:var(--t${cix(c)});--k:var(--k${cix(c)});--q:var(--q${cix(c)})`;
const col=u=>`style="${cvar(u.color)}"`,short=x=>rng(x).replace(/:00/g,'');
const seg=(l,cur,a)=>`<div class="seg">${l.map(([k,t,x=''])=>`<button type="button" id="${a}-${k}" data-a="${a}" data-k="${k}" ${x} aria-pressed="${k===cur}">${t}</button>`).join('')}</div>`;
/* 過ぎたシフト（今日は終了時刻を過ぎたもの。終了なしは翌日から）は薄く、これからのシフトは濃く出す */
const gone=(d,s)=>d<today()||(d===today()&&!!s.e&&s.e<=now().h);
function chips(u,d){ // シフト・出勤不可・勤務中のどれもない人は出さない
  const k=u.id+'|'+d,s=S.shifts[k],o=S.offs[k],w=d===today()&&openP(u.id),nm=`<span class="nm1">${esc(u.name)}</span>`;
  if(s||w)return`<span ${s?.e&&d===today()&&!w?`data-pe="${s.e}"`:''} ${s&&boss()?`data-mv="${esc(k)}"`:''} class="chip ${!w&&gone(d,s)?'past':''} ${wk(w||s)==='h'?'h':''} ${w?'now':''} ${w||o?'fl':''}" ${col(u)}>${nm}${s?`<span class="t num">${short(s)}</span>`:''}${w?'<span class="t st">勤務中</span>':''}<span class="sr">${wl(w||s)}</span>${o?`<span title="${OFF[o].l}">${OFF[o].m}</span>`:''}</span>`;
  if(o)return`<span class="chip fl ${o==='full'?'f':'o'}" ${col(u)}><b>${OFF[o].m}</b>${nm}<span class="t st">${OFF[o].s}</span></span>`;
  return''}
/* 予定の帯の色：c は配色テーマの色番号（0〜10）。なければ予定の持ち主の色を薄く敷く */
const ecol=x=>x.c==null?col(eu(x)):`style="--c:var(--p${x.c});--ct:var(--t${x.c});--k:var(--k${x.c})"`;
const evc=x=>`<span class="ev ${x.c==null?'':'pc'}" ${ecol(x)}>${esc(x.t)}<span class="t num"> ${x.s?hm(x.s).replace(':00','')+'〜':''}</span></span>`;
function grid(users,a,sel,cls='',f){
  const first=ui.month+'-01',st=add(first,-dow(first)),last=add(addM(ui.month,1)+'-01',-1),n=Math.ceil((dow(first)+ +last.slice(8))/7)*7;
  const hw=[...Array(n/7).keys()].map(w=>[0,1,2,3,4,5,6].some(j=>{const d=add(st,w*7+j);return d.slice(0,7)===ui.month&&hol(d)})); // 祝日のある週は全員の段をそろえて1行下げる
  const by={};for(const x of S.events)if(x.d.startsWith(ui.month)&&(!f||f(x)))(by[x.d]||=[]).push(x); // 表示中の月の分だけ先に日付で分ける
  for(const d in by)by[d].sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0);
  let h=`<div class="cal ${cls}">`+[...W].map((w,i)=>`<div class="dow s${i}">${w}</div>`).join('');
  for(let i=0;i<n;i++){const d=add(st,i);h+=`<button id="${a}-${d}" class="day s${dow(d)} ${hol(d)?'hd':''} ${d.slice(0,7)!==ui.month?'x':''} ${d===today()?'today':''}" data-a="${a}" data-d="${d}" aria-pressed="${sel(d)}"><span class="dh"><span class="dn">${+d.slice(8)}</span>${wxH(d)}</span>${d.slice(0,7)!==ui.month?'':`${hw[Math.floor(i/7)]?`<span class="hn">${hol(d)}</span>`:''}<span class="ppl">${users.map(u=>chips(u,d)).join('')}</span>${(by[d]||[]).map(evc).join('')}`}</button>`}
  return h+'</div>'}
const mbar=()=>`<div class="bar"><h2 class="num">${+ui.month.slice(5)}月<small>${ui.month.slice(0,4)}</small></h2><button id="mt" data-a="mon" data-n="0">今月</button><button id="mp" class="rd" data-a="mon" data-n="-1" aria-label="前の月">${I(P.l)}</button><button id="mn" class="rd" data-a="mon" data-n="1" aria-label="次の月">${I(P.r)}</button></div>`;
const legend=()=>`<p class="leg sub"><span><i class="wm o"></i>出社</span><span><i class="wm h"></i>在宅</span><span>薄い帯は過ぎたシフト</span><span class="lv">勤務中</span><span>△ 予定変更可能な先約アリ</span><span>✕ 完全出勤不可</span></p>`;
/* 勤務時間：出勤から退勤までの長さ。同じ日に打刻が2つ以上あるときは、その日の合計も出す（勤務中の間は出さない） */
const mins=p=>{const[a,b]=[p.i,p.o].map(t=>+t.slice(0,2)*60+ +t.slice(3));return b-a},dur=n=>`${Math.floor(n/60)}時間${n%60}分`;
const dsum=(u,d)=>{const l=plist(u,d);return l.length>1&&l.every(p=>p.o)?`<br><span class="du">この日の合計 ${dur(l.reduce((n,p)=>n+mins(p),0))}</span>`:''};
const pt=p=>`<span class="num">${hm(p.i)}–${p.o?hm(p.o):'勤務中'}</span> ${p.o?`<span class="du">${dur(mins(p))}</span> `:''}${wl(p)}${p.auto?' <span class="tag a">自動退勤</span>':p.fix?' <span class="tag">修正済み</span>':''}`;
const line=(ok,at,body)=>ok?`<button class="row" ${at}>${body}${I(P.r)}</button>`:`<div class="row">${body}</div>`;
function person(u,d){
  const k=u.id+'|'+d,s=S.shifts[k],o=S.offs[k],ps=plist(u.id,d);
  return line(can(u.id),`id="eshift-${esc(u.id)}-${d}" data-a="eshift" data-u="${esc(u.id)}" data-d="${d}"`,`${dot(u,(d===today()&&openP(u.id))||s||ps.at(-1))}<b>${esc(u.name)}</b><span class="r">${s?`<span class="num">${rng(s)}</span> ${wl(s)}`:o?'':'<span class="sub">シフトなし</span>'}${o?`<span class="sub">${s?'<br>':''}${OFF[o].m} ${OFF[o].l}</span>`:''}${ps.map(p=>`<br><span class="sub">打刻 ${pt(p)}</span>`).join('')}${dsum(u.id,d)}</span>`)}
const prow=p=>`<li>${line(true,`id="ep-${p.id}" data-a="epunch" data-id="${p.id}"`,`${dot(U(p.u),p)}<span><b>${esc(U(p.u).name)}</b><br><span class="num dt sub">${md(p.d)}</span></span><span class="r">${pt(p)}${plist(p.u,p.d).at(-1)===p?dsum(p.u,p.d):''}</span>`)}</li>`;
/* マイページの打刻一覧：1日1段の帯グラフ。帯は 6〜24時（6時前の打刻がある月は 0〜24時）、塗りつぶし＝出社、枠だけ＝在宅 */
const durH=n=>`${Math.floor(n/60)}<small>時間</small>${n%60}<small>分</small>`;
function bars(u){
  const ps=S.punches.filter(p=>p.u===u&&p.d.startsWith(ui.month)),ds=[...new Set(ps.map(p=>p.d))].sort().reverse(),ed=can(u),n=jst();
  if(!ps.length)return'<p class="sub" style="padding:12px 0">この月の打刻はありません</p>';
  const cnt=w=>new Set(ps.filter(p=>wk(p)===w).map(p=>p.d)).size,sum=l=>l.reduce((a,p)=>a+(p.o?mins(p):0),0),h0=ps.some(p=>p.i<'06:00')?0:6,x=t=>(mins({i:'00:00',o:t})-h0*60)/(24-h0)/.6;
  return`<div class="tot num"><div><small>${+ui.month.slice(5)}月の勤務</small><b>${durH(sum(ps))}</b></div><div><small>日数</small><b>${ds.length}<small>日</small></b></div><div><small>出社／在宅</small><b>${cnt('o')}<small>／</small>${cnt('h')}<small>日</small></b></div></div>
<div class="ax num" aria-hidden="true">${[0,1,2,3].map(i=>`<span>${h0+(24-h0)/3*i}${i===3?'時':''}</span>`).join('')}</div><ul class="bds" ${col(U(u))}>${ds.map(d=>{const l=plist(u,d),one=ed&&l.length===1,at=p=>`id="ep-${p.id}" data-a="epunch" data-id="${p.id}"`,
    tx=p=>`${hm(p.i)}–${p.o?hm(p.o):'<b class="nw">勤務中</b>'}<span class="sr"> ${wl(p)}</span>${p.auto?' <span class="tag a">自動退勤</span>':p.fix?' <span class="tag">修正済み</span>':''}`,
    body=`<span class="dd"><b class="num">${+d.slice(8)}</b><small>${W[dow(d)]}</small></span><span class="bb"><span class="bl num"><span>${l.map(p=>ed&&!one?`<button ${at(p)}>${tx(p)}</button>`:`<span>${tx(p)}</span>`).join('')}</span>${l.every(p=>p.o)?`<b>${durH(sum(l))}</b>`:''}</span><span class="tr">${l.map(p=>{const a=x(p.i);return`<i class="${wk(p)}" style="left:${a.toFixed(2)}%;width:${Math.max(1.5,x(p.o||n.h)-a).toFixed(2)}%"></i>`}).join('')}</span></span>`;
    return`<li>${one?`<button class="bd" ${at(l[0])}>${body}</button>`:`<div class="bd">${body}</div>`}</li>`}).join('')}</ul><p class="leg sub"><span><i class="wm o"></i>出社</span><span><i class="wm h"></i>在宅</span>${ed?'<span>押すと修正できます</span>':''}</p>`}
const lrow=l=>{const t=jst(l.at);return`<li>${esc(l.text)}<br><span class="sub num">${md(t.d)} ${hm(t.h)}　変更者 ${esc(l.name)}</span></li>`};
const accs=()=>S.users.map(x=>`<li>${line(true,`id="ac-${esc(x.id)}" data-a="acc" data-u="${esc(x.id)}"`,`<i ${col(x)}></i><b>${esc(x.name)}</b><span class="r">${RL[x.role]}${x.active?'':'（停止中）'}<br><span class="sub">ID ${esc(x.login)}</span></span>`)}</li>`).join('');
const opt=(l,cur)=>l.map(x=>`<option value="${esc(x.id)}" ${x.id===cur?'selected':''}>${esc(x.name)}</option>`).join('');
const SUB={
shift(){const u=staff().find(x=>x.id===ui.bu)||staff()[0];if(!u)return'<p>「アカウント」で従業員を追加すると、シフトを入力できます。</p>';ui.bu=u.id;
  const rep=ui.bm==='rep',{ds,soft,ov,full,kept,hs}=targets(),m0=today().slice(0,7),ms=Array.from({length:25},(_,i)=>addM(m0,i));
  return`<div class="split"><div>${mbar()}${grid([u],'pick',d=>ds.includes(d),'mini pick',x=>x.u==='all'||x.u===u.id)}${legend()}</div>
<section class="side"><h2>シフトを入力</h2>${seg([['pick','日付を選ぶ'],['rep','曜日で繰り返す']],ui.bm,'bm')}<div class="form"><label class="w" for="bu">名前<select id="bu">${opt(staff(),u.id)}</select></label><label for="bs">開始${tin('bs',ui.bs,'required')}</label><label for="be">終了${tin('be',ui.be)}</label><p class="w sub">終了は空欄でも登録できます。</p><div class="w">${wsel('b',ui.bw)}</div>${rep?`<div class="w"><p class="sub" id="wl">曜日</p><div class="wds" role="group" aria-labelledby="wl">${[1,2,3,4,5,6,0].map(i=>`<button id="wd-${i}" data-a="wd" data-k="${i}" aria-pressed="${ui.wd.includes(i)}" aria-label="${W[i]}曜日">${W[i]}</button>`).join('')}</div></div><label for="rf">開始日<input type="date" id="rf" value="${esc(ui.rf)}"></label><label for="rt">終了月（末日まで）<select id="rt">${ms.map(m=>`<option value="${m}" ${m===ui.rt?'selected':''}>${ym(m)}</option>`).join('')}</select></label>`:''}</div>${rep?`<label class="ck" for="keep"><input type="checkbox" id="keep" ${ui.keep?'checked':''}><span>登録済みの日は変更しない</span></label>`:''}
${rep&&ui.wd.length?`<p class="sub">黒い日付が対象です。押すとその日を外せます。${hs.length?`<br>祝日の${hs.length}日は登録しません：${few(hs)}`:''}${full.length?`<br>完全出勤不可の${full.length}日は登録しません。`:''}${kept.length?`<br>登録済みの${kept.length}日はそのまま残します。`:''}</p>`:''}
${soft.length?`<p class="msg warn">先約アリの日を含みます：${few(soft)}</p>`:''}${ov.length?`<p class="msg warn">登録済みのシフトを上書きします：${few(ov)}</p>`:''}
<button id="bg" class="main" style="width:100%;margin-top:12px;min-height:52px" data-a="bulk" ${ds.length?'':'disabled'}>${ds.length?ds.length+'日分を登録':rep?ui.wd.length?'登録できる日がありません':'曜日を選択':'カレンダーで日付を選択'}</button>${ui.pick.length||(rep&&ui.wd.length)?'<button id="bc" style="width:100%;margin-top:8px" data-a="pickclear">選択を解除</button>':''}<button id="ds0" class="dl" data-a="since">〇日以降のシフトを全削除</button></section></div>`},
punch(){if(!act().some(u=>u.id===ui.fu))ui.fu='';const ps=S.punches.filter(p=>p.d.startsWith(ui.month)&&(!ui.fu||p.u===ui.fu)&&(!ui.fa||p.auto)).sort((a,b)=>a.d+a.i<b.d+b.i?1:-1);
  return`<div class="nar">${mbar()}<div class="form" style="align-items:center"><select id="fu" aria-label="表示する人"><option value="">全員</option>${opt(act(),ui.fu)}</select><label class="ck" for="fa"><input type="checkbox" id="fa" ${ui.fa?'checked':''}><span>自動退勤だけ</span></label></div><button id="np" data-a="npunch" data-u="${esc((staff()[0]||me()).id)}" data-d="${today()}">打刻を追加</button><ul class="rows" style="margin-top:10px">${ps.map(prow).join('')||'<li class="sub">該当する打刻はありません</li>'}</ul></div>`},
acc:()=>`<div class="nar"><div class="bar"><h2>アカウント</h2><button id="na" class="main" data-a="acc">追加</button></div><ul class="rows">${accs()}</ul></div>`,
log:()=>`<div class="nar"><div class="bar"><h2>変更履歴</h2></div><ul class="rows">${S.logs.slice(0,50).map(lrow).join('')||'<li class="sub">まだ変更はありません</li>'}</ul></div>`};
const V={
calendar(){const p=openP(ui.me),n=jst();return`<div class="in hero"><div><p class="sub num" style="font-size:16px">${+n.d.slice(5,7)}月${+n.d.slice(8)}日（${W[dow(n.d)]}）</p><p id="clock" class="clock num">${n.h}</p></div>
<ul class="who" aria-label="今いる人">${act().map(u=>{const q=openP(u.id),l=plist(u.id,n.d).at(-1),s=S.shifts[u.id+'|'+n.d];return`<li><span class="av ${q?'now '+wk(q):''}" ${col(u)}>${esc([...u.name][0])}</span><span><b>${esc(u.name)}</b><br><span class="sub">${q?`${wl(q)} <span class="num">${hm(q.i)}〜</span>`:l?`退勤 <span class="num">${hm(l.o)}</span>`:s?`予定 <span class="num">${short(s)}</span>`:u.role==='staff'?'予定なし':'未出勤'}</span></span></li>`}).join('')}</ul>
${boss()?`<div class="cta"><button id="evt" class="main" data-a="ev" data-d="${n.d}">予定を追加</button><button id="tosh" data-a="tosh">シフトを入力</button></div>`:''}${p?`<div class="pb on"><button id="punch" class="out" data-a="punch">${I(P.exit)}<span>退勤する</span></button>${seg([['o','出社'],['h','在宅']],wk(p),'pw')}</div>`:`<div class="pb"><button id="punch" data-a="punch" data-w="o">${I(P.off)}<span><b>出社</b>で出勤</span></button><button id="punchh" data-a="punch" data-w="h">${I(P.home)}<span><b>在宅</b>で出勤</span></button></div>`}</div>
<div class="in sec">${mbar()}${grid(act(),'day',d=>d===ui.day)}${legend()}${boss()?'<p class="sub" style="margin-top:4px;font-size:13px">日付を押すと、その日の内容を開きます。シフトはドラッグで別の日へ移せます（スマホは長押ししてから動かします）。</p>':`<p class="sub" style="margin-top:4px;font-size:13px">日付を押すと、その日の内容を開きます。${can(ui.me)?'＋から自分の予定や出勤できない日を入力できます。':''}</p>`}<p class="sub" style="margin-top:4px;font-size:13px">船橋市 12時ごろの天気、9日先ごろまで。予報データ：<a href="https://api.met.no/">MET Norway</a>（<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）。先の日ほど外れやすくなります。</p></div></div>`},
mypage(){const l=bars(ui.me);
  const add=can(ui.me)?`<button id="np" class="rd" data-a="npunch" data-u="${esc(ui.me)}" data-d="${today()}" aria-label="打刻を追加">${I(P.add)}</button>`:'';
  if(me().role!=='staff')return`<div class="in sec"><div class="nar">${mbar()}<div class="hd"><h2>自分の打刻</h2>${add}</div>${l}${add?'':'<p class="sub" style="margin-top:8px;font-size:13px">修正が必要なときは、代表に連絡してください。</p>'}</div></div>`; // 代表と外部は一覧だけ。外部は見るだけ
  return`<div class="in sec"><div class="split my"><div>${mbar()}<p class="sub" style="margin-bottom:8px">日付をタップして、出勤できない日を登録します。</p>${grid([me()],'myday',()=>false,'mini',x=>x.u==='all'||x.u===ui.me)}${legend()}</div><section><div class="hd"><h2>自分の打刻</h2>${add}</div>${l}</section></div></div>`},
admin(){return`<div class="in sec" style="padding-top:24px">${seg([['shift','シフト'],['punch','打刻'],['acc','アカウント'],['log','履歴']],ui.sub,'sub')}${SUB[ui.sub]()}</div>`}};
function draw(){
  paint();
  if(!ready||!me())return;
  if(!V[ui.tab]||(ui.tab==='admin'&&!boss()))ui.tab='calendar';
  const f=document.activeElement?.id;
  $('#as').textContent=me().name;
  $('#nav').innerHTML=[['calendar','カレンダー',P.cal],['mypage','マイページ',P.me],...(boss()?[['admin','管理',P.adm]]:[])].map(([k,t,i])=>`<button id="n-${k}" data-a="tab" data-t="${k}" ${k===ui.tab?'aria-current="page"':''}>${I(i)}${t}</button>`).join('');
  $('#app').innerHTML=V[ui.tab]();if(D.open&&D.dataset.day)dDay(D.dataset.day);
  if(f&&document.activeElement?.id!==f&&!$('#dlg').open)document.getElementById(f)?.focus({preventScroll:true})}

/* ---- ダイアログ ---- */
let tt,undo;const toast=(m,u,ms=6000)=>{undo=u;$('#toast').innerHTML=`<span>${esc(m)}</span>${u?'<button id="undo" data-a="undo">取り消す</button>':''}`;clearTimeout(tt);tt=setTimeout(()=>$('#toast').innerHTML='',ms)};
let onOk;const D=$('#dlg');
function dlg(title,body,ok,{okT='保存',del,dis}={}){onOk=ok;D.dataset.day='';D.innerHTML=`<form><h2 id="dt">${title}</h2>${body}<p class="msg stop" id="err" role="alert" hidden></p><div class="end">${del?`<button type="button" class="del" data-a="dlgdel">${del}</button>`:''}<button type="button" data-a="close">${ok?'キャンセル':'閉じる'}</button>${ok?`<button class="main" ${dis?'disabled':''}>${okT}</button>`:''}</div></form>`;if(!D.open)D.showModal();rhint()}
const done=(err,m)=>{if(err){$('#err').textContent=err;$('#err').hidden=false;return}D.close();save();draw();toast(m||'保存しました')};
const v=id=>document.getElementById(id).value,tv=id=>tm(v(id))||'';
let onDel;
/* 1人・1日の編集画面。シフト／出勤不可／打刻をタブで切り替える */
const dtabs=(u,d,cur,pid)=>{const a=`data-u="${esc(u)}" data-d="${d}"`,ps=plist(u,d);return seg([['shift','シフト',a],['off','出勤不可',a],...(d<=today()?ps.length?ps.map(p=>[p.id,ps.length>1?'打刻 '+hm(p.i):'打刻',a]):[['new','打刻',a]]:[])],pid||cur,'dt')};
function dShift(u,d){if(!can(u))return;D.dataset.d=d;const k=u+'|'+d,s=S.shifts[k],o=S.offs[k];onDel=()=>done(setShift(u,d,null),'シフトを削除しました');
  dlg(`${esc(U(u).name)}さん ${md(d)}`,dtabs(u,d,'shift')+(o==='full'?'<p class="msg stop">✕ 完全出勤不可の日です。シフトは登録できません。</p>':o?'<p class="msg warn">△ 予定変更可能な先約があります。登録はできますが、本人に確認してください。</p>':'')+`<div class="form"><label for="ds">開始${tin('ds',s?.s||'10:00','required')}</label><label for="de">終了${tin('de',s?s.e:'19:00')}</label></div><p class="sub" style="margin-top:10px">終了は空欄でも登録できます。</p>${wsel('d',wk(s))}`,()=>done(setShift(u,d,tv('ds'),tv('de'),readW('d'))),{del:s&&'シフトを削除',dis:o==='full'})}
function dOff(u,d,t=S.offs[u+'|'+d]||''){if(!can(u))return;const s=S.shifts[u+'|'+d];
  dlg(`${esc(U(u).name)}さん ${md(d)}`,dtabs(u,d,'off')+[['soft','△ '+OFF.soft.l],['full','✕ '+OFF.full.l],['','登録なし']].map(([k,l])=>`<button type="button" class="big" id="o-${k}" data-a="offsel" data-k="${k}" data-u="${esc(u)}" data-d="${d}" aria-pressed="${k===t}">${l}</button>`).join('')+(s?t==='full'?`<p class="msg stop">この日はシフト ${rng(s)} があります。保存するとシフトを削除します。</p>`:`<p class="msg">この日のシフト：${rng(s)}</p>`:''),()=>done(setOff(u,d,t)))}
function dPunch(p,u,d,tab){u=p?p.u:u;if(!can(u))return;onDel=()=>{S.punches=S.punches.filter(x=>x!==p);log('punch',`${U(u).name}さんの ${md(p.d)} の打刻 ${hm(p.i)}–${p.o?hm(p.o):'勤務中'} を削除`);done(null,'打刻を削除しました')};
  dlg(tab?`${esc(U(u).name)}さん ${md(d)}`:`打刻の${p?'修正':'追加'}`,(tab?dtabs(u,d,'new',p?.id):'')+`<div class="form">${tab?'':p||!boss()?`<p class="w"><b>${esc(U(u).name)}</b></p>`:`<label class="w" for="pu">名前<select id="pu">${act().map(x=>`<option value="${esc(x.id)}" ${x.id===u?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`}<label class="w" for="pd">日付<input type="date" id="pd" value="${p?p.d:d}" max="${today()}" required></label><label for="pi">出勤${tin('pi',p?p.i:'','required')}</label><label for="po">退勤${tin('po',p?.o||'')}</label></div>${wsel('d',wk(p||S.shifts[u+'|'+d]))}<p class="sub" style="margin-top:10px">勤務中なら退勤は空欄にします（今日のみ）。</p>`,()=>done(setPunch(p?.id,document.getElementById('pu')?.value||u,v('pd'),tv('pi'),tv('po'),readW('d'))),{del:p&&'打刻を削除'})}
const shint=()=>{const h=$('#xh');if(!h)return;const d=v('xd'),ks=d?since(v('xu'),d):[],t=today(),p=ks.filter(k=>k.split('|')[1]<t).length,g=k=>md(k.split('|')[1]);
  h.textContent=!d?'日付を入れてください。':!ks.length?'この日以降のシフトはありません。':`${g(ks[0])}から${g(ks.at(-1))}までのシフト ${ks.length}件を削除します。${p?`過ぎたシフト${p}件も含みます。`:''}`;h.className=ks.length?'msg stop':'sub';D.querySelector('.main').disabled=!ks.length};
function dSince(){if(!boss())return;dlg('〇日以降のシフトを全削除',`<div class="form"><label class="w" for="xu">名前<select id="xu">${opt(staff(),ui.bu)}<option value="">全員</option></select></label><label class="w" for="xd">この日以降（この日も含む）<input type="date" id="xd" value="${today()}" required></label></div><p id="xh" aria-live="polite"></p><p class="sub">先約アリ・出勤不可・予定・打刻は消えません。</p>`,()=>{const u=v('xu'),d=v('xd'),n=since(u,d).length,un=delSince(u,d);if(!un)return;D.close();save();draw();toast(`シフト ${n}件を削除しました`,un,15000)},{okT:'削除する'});shint()}
/* 入力画面：予定／先約アリ／出勤不可をタブで切り替える。代表は従業員を選んで連休を入れる */
const mtabs=(k,d)=>seg([['ev','予定'],['soft','△ 先約アリ'],['full',boss()?'✕ 連休・不可':'✕ 出勤不可']].map(x=>[...x,`data-d="${d}"`]),k,'mt');
const mu=()=>$('#ru')?.value||ui.me;
const mhint=()=>{const h=$('#rh');if(!h)return;const a=v('rs'),b=v('re'),ds=a&&b>=a?span(a,b):[],n=h.dataset.k==='full'?ds.filter(d=>S.shifts[mu()+'|'+d]).length:0;
  h.textContent=!ds.length?'終了日は開始日以降にしてください。':`${ds.length}日分を登録します。${n?`この期間のシフト${n}日分は削除されます。`:''}`;h.className=n||!ds.length?'msg stop':'sub'};
function dMine(k,d){if(k==='ev')return dEvent(null,d,true);const l=staff();if(boss()&&!l.length)return done('従業員がいません');
  dlg(boss()?'予定の追加':'自分の予定を入力',mtabs(k,d)+`<p class="sub" style="margin-top:12px">${k==='full'?'この期間はシフトを登録できなくなります。':boss()?'シフトは登録できますが、入力時に注意が表示されます。':'シフトは登録できますが、代表に注意が表示されます。'}</p><div class="form">${boss()?`<label class="w" for="ru">名前<select id="ru">${opt(l,ui.ru)}</select></label>`:''}<label for="rs">開始日<input type="date" id="rs" value="${d}" required></label><label for="re">終了日<input type="date" id="re" value="${d}" required></label></div><p id="rh" data-k="${k}" aria-live="polite"></p>`,()=>{
    const u=mu(),a=v('rs'),b=v('re'),L=new Set(S.logs),old=a&&b>=a?span(a,b).map(x=>u+'|'+x).map(x=>[x,S.offs[x],S.shifts[x]]):[];if(boss())ui.ru=u;
    done(setOffs(u,a,b,k));if(D.open)return;show(a);
    toast(`${U(u).name}さんの${md(a)}${a===b?'':'〜'+md(b)} を登録しました`,()=>{for(const[x,o,s]of old){if(o)S.offs[x]=o;else delete S.offs[x];if(s)S.shifts[x]=s}S.logs=S.logs.filter(x=>L.has(x))})},{okT:'登録'});mhint()}
/* 日付を押すと開く、その日の予定・シフト・打刻の一覧 */
function dDay(d){const h=`<div id="side">${evs(d).map(x=>line(can(x.u),`id="ev-${x.id}" data-a="ev" data-id="${x.id}"`,`<i ${ecol(x)}></i><span><b>${esc(x.t)}</b><br><span class="sub">${esc(eu(x).name)}${x.g?'・'+rlab(x.gr,x.d,x.gd,x.gi):''}</span></span><span class="r num">${et(x)}</span>`)).join('')}${staff().filter(u=>u.role==='staff'||S.shifts[u.id+'|'+d]||S.offs[u.id+'|'+d]||boss()||plist(u.id,d).length).map(u=>person(u,d)).join('')}${act().filter(u=>u.role==='owner').flatMap(u=>plist(u.id,d).map(p=>line(boss(),`id="ep-${p.id}" data-a="epunch" data-id="${p.id}"`,`${dot(u,p)}<b>${esc(u.name)}</b><span class="r"><span class="sub">打刻 ${pt(p)}</span>${plist(p.u,d).at(-1)===p?dsum(p.u,d):''}</span>`))).join('')}</div>`,w=wx(d),t=`${md(d)}${hol(d)?`<span class="hn">${hol(d)}</span>`:''}${w?`<small>12時 ${IC[w[0]][0]} ${w[1]}℃</small>`:''}${can(ui.me)?`<button type="button" id="evn" class="rd" data-a="${boss()?'ev':'mine'}" data-k="ev" data-d="${d}" aria-label="${boss()?'予定を追加':'自分の予定・先約アリ・出勤不可を入力'}">${I(P.add)}</button>`:''}`;
  if(D.open&&D.dataset.day===d&&D.dataset.h===t+h)return;dlg(t,h);D.dataset.day=d;D.dataset.h=t+h}
const show=d=>{ui.day=d;ui.month=d.slice(0,7);draw()};
const ALL=()=>!!$('#dsall')?.checked;
function rhint(){const s=$('#er');if(!s)return;const d=$('#ed').value||today(),n=+d.slice(8),rep=s.value,gi=gap(rep,v('en')),em=$('#em');
  for(const o of s.options)if(o.value)o.textContent=o.value==='n'?'〇か月ごと':o.value==='y'?rlab('m',d,0,12):rlab(o.value,d);
  /* 〇か月ごと・毎年は、終了月の候補を実際に予定が入る月だけにする */
  const m0=d.slice(0,7),l0=gi>1?Array.from({length:gi===12?10:Math.floor(60/gi)},(_,i)=>addM(m0,gi*(i+1))):Array.from({length:25},(_,i)=>addM(today().slice(0,7),i)),key=l0.join();
  if(em.dataset.k!==key){const def=gi===12?l0[4]:gi>1?l0.filter(m=>m<=addM(m0,24)).at(-1):l0[12];em.dataset.k=key;em.innerHTML=l0.map(m=>`<option value="${m}" ${m===def?'selected':''}>${ym(m)}</option>`).join('')}
  $('#enw').hidden=rep!=='n';$('#emw').hidden=$('#eh').hidden=!rep;
  if(rep){const l=rdates(d,rep,em.value,gi).length;$('#eh').textContent=l?`${rlab(rep==='w'?'w':'m',d,0,gi)}、${ym(em.value)}まで全${l}回。${rep!=='w'&&n>28?`${n}日がない月は月末に入ります。`:''}`:'終了月は予定の日付以降にしてください。'}}
const readC=()=>{const c=D.querySelector('.ec [aria-pressed=true]')?.dataset.c;return c?+c:undefined};
function dEvent(x,d,mine){if(x&&!can(x.u))return;onDel=()=>done(setSeries(x,null,'','',ALL()),'予定を削除しました');
  dlg(x?'予定の編集':mine?'自分の予定を入力':'予定の追加',(mine||(!x&&boss())?mtabs('ev',d):'')+(boss()&&x?.g?`<p class="sub" style="margin:8px 0">${rlab(x.gr,x.d,x.gd,x.gi)}の繰り返し予定です。</p><div class="wsel" role="radiogroup" aria-label="変更する範囲">${[['one','この予定だけ'],['all','これ以降すべて']].map(([k,t])=>`<label for="ds${k}"><input class="sr" type="radio" name="dsc" id="ds${k}" ${k==='one'?'checked':''}><span>${t}</span></label>`).join('')}</div>`:'')+`<div class="form"><label for="et" class="w">予定名<input id="et" maxlength="40" value="${esc(x?.t)}" required></label><label class="w" for="ed">日付<input type="date" id="ed" value="${x?.d||d}" required></label>${boss()?`<label class="w" for="eu">誰の予定<select id="eu"><option value="all">全員</option>${S.users.filter(y=>y.active||y.id===x?.u).map(y=>`<option value="${esc(y.id)}" ${y.id===x?.u?'selected':''}>${esc(y.name)}</option>`).join('')}</select></label>`:''}<label for="es">開始${tin('es',x?.s||'')}</label><label for="ee">終了${tin('ee',x?.e||'')}</label></div><p class="sub">終了は空欄でも登録できます。開始も空欄にすると終日の予定になります。</p>${boss()?`<p class="sub" id="ecl" style="margin-top:14px">帯の色</p><div class="sw ec" role="group" aria-labelledby="ecl"><button type="button" class="au" data-a="col" data-c="" aria-pressed="${x?.c==null}">自動</button>${COLORS.map((_,i)=>`<button type="button" style="--c:var(--p${i})" data-a="col" data-c="${i}" aria-label="色${i+1}" aria-pressed="${x?.c===i}"></button>`).join('')}</div>`:''}${boss()&&!x?.g?`<div class="form"><label for="er">繰り返し<select id="er"><option value="">なし</option><option value="w"></option><option value="m"></option><option value="n"></option><option value="y"></option></select></label><label for="en" id="enw">間隔<select id="en">${Array.from({length:10},(_,i)=>`<option value="${i+2}" ${i===1?'selected':''}>${i+2}か月ごと</option>`).join('')}</select></label><label for="em" id="emw">終了月<select id="em"></select></label></div><p class="sub" id="eh" aria-live="polite"></p>`:''}`,()=>done(setSeries(x,{t:v('et').trim(),d:v('ed'),u:$('#eu')?.value||ui.me,s:tv('es'),e:tv('ee'),c:readC()},$('#er')?.value,$('#em')?.value,ALL(),$('#en')?.value)),{del:x&&'予定を削除'})}
const dSkin=()=>dlg('配色を選ぶ',`<div class="skins">${SKIN.map(x=>`<button type="button" id="sk-${x.k}" data-a="setskin" data-k="${x.k}" aria-pressed="${x===skin()}"><i style="background:linear-gradient(90deg,${x.sw.map((c,i)=>`${c} ${i/x.sw.length*100}% ${(i+1)/x.sw.length*100}%`).join(',')})"></i><span>${x.t.replace(/・/g,'・<wbr>')}</span></button>`).join('')}</div>`);
const A={
me:()=>dMe(),logout:()=>{why='';out()},
skin:dSkin,setskin:b=>{ui.skin=b.dataset.k;save();draw();dSkin();$('#sk-'+skin().k).focus()},
tab:b=>{ui.tab=b.dataset.t;location.hash=ui.tab;draw();scrollTo(0,0)},
mon:b=>{ui.month=+b.dataset.n?addM(ui.month,+b.dataset.n):today().slice(0,7);draw()},
day:b=>{ui.day=b.dataset.d;draw();dDay(ui.day)},
myday:b=>dOff(ui.me,b.dataset.d),punch,
pick:b=>{const d=b.dataset.d;if(S.offs[ui.bu+'|'+d]==='full')return toast(`${md(d)} は完全出勤不可のため選べません`);
  const t=(l)=>l.includes(d)?l.filter(x=>x!==d):[...l,d].sort();
  if(ui.bm==='pick')ui.pick=t(ui.pick);else{const x=targets();if(x.hs.includes(d))return toast(`${md(d)} は${hol(d)}のため登録しません。入れるときは「日付を選ぶ」で登録してください`);if(x.kept.includes(d))return toast(`${md(d)} は登録済みです`);if(!x.all.includes(d))return toast('選んだ曜日と期間の外の日です');ui.ex=t(ui.ex)}draw()},
bm:b=>{ui.bm=b.dataset.k;ui.pick=[];ui.ex=[];draw()},
wd:b=>{const k=+b.dataset.k;ui.wd=ui.wd.includes(k)?ui.wd.filter(x=>x!==k):[...ui.wd,k];draw()},
since:dSince,
pickclear:()=>{ui.pick=[];ui.wd=[];ui.ex=[];draw()},
bulk:()=>{if(!boss())return;const bs=tm(ui.bs),be=tm(ui.be);if(bs===null||be===null)return toast(TMNG);if(!bs)return toast('開始時刻を入れてください');if(be&&bs>=be)return toast('終了は開始より後の時刻にしてください');
  const{ds}=targets(),rep=ui.bm==='rep',u=ui.bu,k=d=>u+'|'+d,old=ds.map(d=>S.shifts[k(d)]),t=rng({s:bs,e:be}),nm=U(u).name;if(!ds.length)return;
  for(const d of ds)S.shifts[k(d)]={s:bs,e:be,w:ui.bw,by:ui.me};
  const span=rep?`毎週${wds()}、${md(ds[0])}から${ym(ui.rt)}まで`:few(ds);
  log('shift',`${nm}さんのシフト ${ds.length}日分を ${t} ${WL[ui.bw]} で登録：${span}`);
  const L=S.logs[0];ui.pick=[];ui.wd=[];ui.ex=[];save();draw();
  toast(`${ds.length}日分を登録しました`,()=>{ds.forEach((d,i)=>{if(old[i])S.shifts[k(d)]=old[i];else delete S.shifts[k(d)]});S.logs=S.logs.filter(x=>x!==L)})},
eshift:b=>dShift(b.dataset.u,b.dataset.d),eoff:b=>dOff(b.dataset.u,b.dataset.d),
offsel:b=>dOff(b.dataset.u,b.dataset.d,b.dataset.k),
epunch:b=>dPunch(S.punches.find(p=>p.id===b.dataset.id)),npunch:b=>dPunch(null,b.dataset.u,b.dataset.d),
mine:b=>dMine(b.dataset.k,b.dataset.d),mt:b=>dMine(b.dataset.k,$('#ed')?.value||$('#rs')?.value||b.dataset.d),
pw:b=>setWork(b.dataset.k),
sub:b=>{ui.sub=b.dataset.k;draw()},tosh:()=>{ui.sub='shift';ui.tab='admin';location.hash='admin';draw();scrollTo(0,0)},
dt:b=>{const{k,u,d}=b.dataset;k==='shift'?dShift(u,d):k==='off'?dOff(u,d):dPunch(S.punches.find(p=>p.id===k),u,d,true)},
ev:b=>dEvent(S.events.find(x=>x.id===b.dataset.id),b.dataset.d),
acc:b=>dAcc(U(b.dataset.u)),col:b=>D.querySelectorAll('.sw button').forEach(x=>x.setAttribute('aria-pressed',x===b)),
close:()=>D.close(),dlgdel:()=>onDel(),undo:()=>{undo?.();lastP=0;$('#toast').innerHTML='';save();draw()}};
/* シフトのドラッグ。マウスはつかんで動かす、タッチは長押ししてから動かす。前月・次月ボタンの上で止めると月が変わる */
let dg=null,eat=false;
const dgEnd=()=>{if(!dg)return;clearTimeout(dg.t);clearTimeout(dg.flip);clearInterval(dg.sc);dg.g?.remove();document.body.classList.remove('dragging');document.querySelectorAll('.drop,.no').forEach(x=>x.classList.remove('drop','no'));dg=null};
const dgOn=()=>{const g=dg.el.cloneNode(true);g.removeAttribute('data-mv');g.classList.add('ghost');g.style.width=dg.el.offsetWidth+'px';document.body.append(g);dg.g=g;document.body.classList.add('dragging');dgMove(dg.x,dg.y);
  dg.sc=setInterval(()=>{const v=dg.y<70?-9:dg.y>innerHeight-90?9:0;if(v){scrollBy(0,v);dgMove(dg.x,dg.y)}},16)};
function dgMove(x,y){dg.x=x;dg.y=y;dg.g.style.translate=`${x+8}px ${y-34}px`;const el=document.elementFromPoint(x,y),c=el?.closest('.day'),nb=el?.closest('#mp,#mn');
  document.querySelectorAll('.drop,.no').forEach(z=>z!==c&&z.classList.remove('drop','no'));dg.d=c?.dataset.d;if(c&&c.dataset.d!==dg.k.split('|')[1])c.classList.add(canMove(dg.k,c.dataset.d)?'drop':'no');
  if(nb?.id!==dg.nb){clearTimeout(dg.flip);dg.nb=nb?.id;if(nb)dg.flip=setTimeout(()=>{if(dg){A.mon(nb);dg.nb=null}},600)}}
document.addEventListener('pointerdown',e=>{eat=false;const el=e.target.closest?.('[data-mv]');if(!el||e.button||!boss())return;dgEnd();dg={el,k:el.dataset.mv,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,id:e.pointerId,touch:e.pointerType!=='mouse'};if(dg.touch){el.addEventListener('touchmove',e=>{if(dg?.g)e.preventDefault()},{passive:false});try{el.releasePointerCapture(e.pointerId)}catch{}dg.t=setTimeout(()=>dg&&dgOn(),350)}});
document.addEventListener('pointermove',e=>{if(!dg||e.pointerId!==dg.id)return;const far=Math.hypot(e.clientX-dg.x0,e.clientY-dg.y0);if(dg.g)dgMove(e.clientX,e.clientY);else if(far>(dg.touch?10:5)){if(dg.touch)dgEnd();else{dg.x=e.clientX;dg.y=e.clientY;dgOn()}}});
document.addEventListener('pointerup',e=>{if(!dg||e.pointerId!==dg.id)return;const{g,k,d}=dg;dgEnd();if(g){eat=true;setTimeout(()=>eat=false,350);if(d)moveShift(k,d)}});
document.addEventListener('pointercancel',dgEnd);document.addEventListener('keydown',e=>{if(e.key==='Escape')dgEnd()});
/* 左右キーで月をめくる。入力欄の中、ポップアップの表示中、ドラッグ中は動かさない */
document.addEventListener('keydown',e=>{const n={ArrowLeft:'#mp',ArrowRight:'#mn'}[e.key];if(!n||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||D.open||dg||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const b=$(n);if(b){e.preventDefault();b.click()}});
document.addEventListener('touchmove',e=>{if(dg?.g)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(e.target.closest?.('[data-mv]')&&dg?.touch)e.preventDefault()});
document.addEventListener('click',e=>{if(eat){eat=false;return}const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b)});
/* ポップアップの外側を押したら閉じる。中で押し始めて外で離したとき（文字の選択など）は閉じない */
const outside=e=>{const b=D.getBoundingClientRect();return e.target===D&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)};let downOut=false;
D.addEventListener('pointerdown',e=>downOut=outside(e));D.addEventListener('click',e=>{if(downOut&&outside(e))D.close();downOut=false});
D.addEventListener('submit',e=>{e.preventDefault();onOk?.()});
document.addEventListener('input',()=>{rhint();mhint();shint()});
/* 時刻欄：4けた打つとその場で 11:30 の形に、3けた以下は欄を離れたときに直す */
const tfix=(i,end)=>{const x=tm(i.value);if(x&&(end||/^[\d０-９]{4}$/.test(i.value)))i.value=x;i.setCustomValidity(x===null?TMNG:'');if(i.id==='bs'||i.id==='be')ui[i.id]=i.value},istm=e=>e.target.classList?.contains('tm');
document.addEventListener('input',e=>{if(istm(e)&&!e.isComposing)tfix(e.target)});
document.addEventListener('focusout',e=>{if(istm(e))tfix(e.target,true)});
document.addEventListener('focusin',e=>{if(istm(e)){const i=e.target;setTimeout(()=>document.activeElement===i&&i.select())}});
$('#app').addEventListener('change',e=>{const i=e.target.id;if(e.target.name==='bw'){ui.bw=e.target.value;return}if(!['bu','fu','fa','rf','rt','keep'].includes(i))return;ui[i]=i==='fa'||i==='keep'?e.target.checked:e.target.value;if(i==='bu')ui.pick=[];if(i==='bu'||i==='rf'||i==='rt')ui.ex=[];draw()});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(V[h]&&h!==ui.tab){ui.tab=h;draw()}});
let cur=today(),lastM='';
const tick=()=>{if(document.hidden||!ready)return;const n=now();if(n.d!==cur){if(ui.day===cur)ui.day=n.d;if(ui.month===cur.slice(0,7))ui.month=n.d.slice(0,7);cur=n.d;sweep();draw()}if(n.h!==lastM){lastM=n.h;if($('#clock'))$('#clock').textContent=n.h;document.querySelectorAll('[data-pe]').forEach(x=>x.classList.toggle('past',x.dataset.pe<=n.h))}};
setInterval(tick,1000);document.addEventListener('visibilitychange',tick);
if(V[location.hash.slice(1)])ui.tab=location.hash.slice(1);
/* ---- 保存：Firestore。1人1か月を1件の文書（months/利用者_年-月）にまとめ、変わった項目だけを書く ---- */
const CFG={apiKey:'AIzaSyCTgszRgkkZ4Ey7mTtD4hGgwn0i1cRQ_Oo',authDomain:'lowgoincoffice.firebaseapp.com',projectId:'lowgoincoffice',storageBucket:'lowgoincoffice.firebasestorage.app',messagingSenderId:'882693467571',appId:'1:882693467571:web:3bd1634b6ba1c4180dafc6'};
const MAIL='@lowgoincoffice.firebaseapp.com',FIRST='daihyo'; // ログインIDは内部でメール形式に直す。実在のメールではない
const fapp=initializeApp(CFG),auth=getAuth(fapp),db=initializeFirestore(fapp,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
let S={users:[],shifts:{},offs:{},punches:[],events:[],logs:[]},R={months:{},users:null,logs:null},last={},keys={},off=[],ready=false;
/* 画面のデータ S を「保存先の項目 → 値」の一覧にする */
const flat=()=>{const o={},put=(u,d,f,k,v)=>o[`months/${u}_${d.slice(0,7)}/${f}/${k}`]=JSON.stringify(v);
  for(const k in S.shifts){const[u,d]=k.split('|');put(u,d,'shifts',d.slice(8),S.shifts[k])}
  for(const k in S.offs){const[u,d]=k.split('|');put(u,d,'offs',d.slice(8),S.offs[k])}
  for(const{id,u,...x}of S.punches)put(u,x.d,'punches',id,x);
  for(const{id,u,...x}of S.events)put(u,x.d,'ev',id,x);
  for(const{id,...x}of S.users)o['users/'+id]=JSON.stringify(x);
  for(const{id,...x}of S.logs)o['logs/'+id]=JSON.stringify(x);return o};
/* 届いた文書だけを「項目 → 値」に直す。形の崩れたものは画面にも出さず、比べる対象からも外す */
const fine=x=>/^\d{4}-\d\d-\d\d$/.test(x.d),okP=x=>fine(x)&&!!x.i,okE=x=>fine(x)&&!!x.t;
const setLast=(c,docs)=>{for(const m in docs){const p=c+'/'+m;for(const k of keys[p]||[])delete last[k];const l=keys[p]=[],x=docs[m];if(!x)continue;
  if(c!=='months'){last[p]=JSON.stringify(x);l.push(p);continue}
  for(const f of['shifts','offs','punches','ev'])for(const k in x[f])if(f==='punches'?okP(x[f][k]):f==='ev'?okE(x[f][k]):true){const q=p+'/'+f+'/'+k;last[q]=JSON.stringify(x[f][k]);l.push(q)}}};
let also=null; // 次の保存と同じ一回の書き込みに入れる処理（ログインIDの変更用）
const mine=p=>boss()||p.startsWith(`months/${ui.me}_`)||p.startsWith('logs/');
function save(){
  try{localStorage.setItem('lowgo-office-ui',JSON.stringify({skin:ui.skin}))}catch{}
  if(!ready)return;const cur=flat(),docs={},b=[];
  const diff=[];for(const p in cur)if(cur[p]!==last[p])diff.push(p);for(const p in last)if(!(p in cur))diff.push(p);
  for(const p of diff){if(!mine(p))continue;
    const[c,id,f,k]=p.split('/'),x=p in cur?JSON.parse(cur[p]):null,d=docs[c+'/'+id]||={c,id,f:[],data:{}};
    if(f){(d.data[f]||={})[k]=x??deleteField();d.f.push(new FieldPath(f,k))}else d.data=x;if(p in cur){last[p]=cur[p];(keys[c+'/'+id]||=[]).push(p)}else delete last[p]}
  const l=Object.values(docs);if(!l.length)return;
  for(let i=0;i<l.length;i+=400){const w=writeBatch(db);for(const d of l.slice(i,i+400)){const r=doc(db,d.c,d.id);if(d.f.length)w.set(r,d.data,{mergeFields:d.f});else if(d.data)w.set(r,d.data);else w.delete(r)}if(!i&&also){also(w);also=null}b.push(w.commit())}
  Promise.all(b).catch(e=>{console.error(e);setLast('months',R.months);setLast('users',R.users);rebuild();toast('保存できませんでした。もう一度お試しください')})}
/* 届いたデータから S を作り直す。同じ id のものは中身だけ差し替え、編集中の画面や取り消しの参照先を保つ */
function rebuild(){
  const n={users:[],shifts:{},offs:{},punches:[],events:[],logs:boss0()?R.logs||[]:S.logs};
  for(const id in R.users)n.users.push({id,...R.users[id]});n.users.sort((a,b)=>(a.no||0)-(b.no||0));
  for(const m in R.months){const i=m.lastIndexOf('_'),u=m.slice(0,i),ym=m.slice(i+1),x=R.months[m];
    for(const d in x.shifts)n.shifts[u+'|'+ym+'-'+d]=x.shifts[d];for(const d in x.offs)n.offs[u+'|'+ym+'-'+d]=x.offs[d];
    for(const id in x.punches)n.punches.push({id,u,...x.punches[id]});for(const id in x.ev)n.events.push({id,u,...x.ev[id]})}
  n.punches=n.punches.filter(p=>okP(p)&&R.users[p.u]);n.events=n.events.filter(e=>okE(e)&&(e.u==='all'||R.users[e.u]));
  for(const k of['users','punches','events','logs']){const old=new Map(S[k].map(x=>[x.id,x]));n[k]=n[k].map(x=>{const o=old.get(x.id);if(!o||o===x)return x;for(const z in o)delete o[z];return Object.assign(o,x)})}
  S=n;sweep();later1()}
const boss0=()=>R.users?.[ui.me]?.role==='owner';
/* 入力中やドラッグ中は描き直しを待つ */
let wait;const later1=()=>{clearTimeout(wait);const a=document.activeElement;if(dg||(a?.closest?.('#app')&&/INPUT|SELECT/.test(a.tagName)&&a.type!=='checkbox'&&a.type!=='radio')){wait=setTimeout(later1,800);return}draw()};
const stop=()=>{off.forEach(f=>f());off=[];ready=false;last={};keys={};S={users:[],shifts:{},offs:{},punches:[],events:[],logs:[]};R={months:{},users:null,logs:null}};
async function start(user){
  stop();screen('<p class="sub" style="text-align:center">読み込んでいます…</p>');
  try{let s=await getDoc(doc(db,'logins',user.uid));
    if(!s.exists()&&user.email===FIRST+MAIL){const w=writeBatch(db); // 最初の1回だけ、代表の利用者を作る
      w.set(doc(db,'users','u1'),{name:'代表',role:'owner',color:COLORS[0],login:FIRST,active:true,no:1});w.set(doc(db,'logins',user.uid),{user:'u1'});w.set(doc(db,'ids',FIRST),{e:FIRST});await w.commit();s=await getDoc(doc(db,'logins',user.uid))}
    if(!s.exists())throw{code:'permission-denied'};if(auth.currentUser?.uid!==user.uid)return;ui.me=s.data().user;
    const bad=e=>{console.error(e);out(e.code==='permission-denied'?'このアカウントは利用できません。代表に確認してください。':'データを読み込めませんでした。通信を確かめて、もう一度お試しください。')};
    const got=()=>{if(!R.users||!R.first)return;const u=R.users[ui.me];if(!u?.active)return bad({code:'permission-denied'});
      if(boss0()&&!R.lq){R.lq=true;off.push(onSnapshot(query(collection(db,'logs'),orderBy('at','desc'),limit(50)),q=>{R.logs=q.docs.map(d=>({id:d.id,...d.data()}));for(const k in keys)if(k.startsWith('logs/'))setLast('logs',{[k.slice(5)]:null});setLast('logs',Object.fromEntries(q.docs.map(d=>[d.id,d.data()])));rebuild()},bad))}
      if(!ready){ready=true;why='';document.body.classList.remove('out')}rebuild()};
    off.push(onSnapshot(collection(db,'users'),q=>{R.users={};q.forEach(d=>R.users[d.id]=d.data());setLast('users',R.users);got()},bad),
      onSnapshot(collection(db,'months'),q=>{const ch={};q.docChanges().forEach(c=>{if(c.type==='removed'){delete R.months[c.doc.id];ch[c.doc.id]=null}else ch[c.doc.id]=R.months[c.doc.id]=c.doc.data()});setLast('months',ch);R.first=true;got()},bad));wxLoad()
  }catch(e){console.error(e);out(e.code==='permission-denied'?'このアカウントは利用できません。代表に確認してください。':'読み込めませんでした。通信を確かめて、もう一度お試しください。')}}
/* ---- ログイン ---- */
let why='';const out=m=>{why=m||why;stop();D.close();signOut(auth).then(()=>login())};
function screen(h){document.body.classList.add('out');$('#gate').innerHTML=`<form id="lf">${$('h1').outerHTML}${h}</form>`}
function login(){if(auth.currentUser)return;screen(`<label for="li">ログインID<input id="li" autocomplete="username" autocapitalize="off" spellcheck="false" required></label><label for="lp">パスワード<input id="lp" type="password" autocomplete="current-password" required></label><label class="ck" for="lk"><input type="checkbox" id="lk" checked><span>この端末ではログインしたままにする</span></label><p class="msg stop" id="le" role="alert" ${why?'':'hidden'}>${esc(why)}</p><button class="main" id="lb">ログイン</button><p class="sub" style="text-align:center">パスワードを忘れたときは、<br>代表に再発行を頼んでください。</p>`)}
$('#gate').addEventListener('submit',async e=>{e.preventDefault();const id=$('#li').value.trim().toLowerCase(),pw=$('#lp').value,b=$('#lb'),err=m=>{$('#le').textContent=m;$('#le').hidden=false;b.disabled=false;b.textContent='ログイン'};b.disabled=true;b.textContent='確認しています…';
  if(!/^[a-z0-9._-]+$/.test(id))return err('ログインIDは半角の英数字で入れてください。');
  try{await setPersistence(auth,$('#lk').checked?browserLocalPersistence:browserSessionPersistence);const s=await getDoc(doc(db,'ids',id));await signInWithEmailAndPassword(auth,(s.exists()?s.data().e:id)+MAIL,pw)}
  catch(e){console.error(e);err(/invalid|not-found|wrong/.test(e.code)?'ログインIDかパスワードが違います。':/too-many/.test(e.code)?'続けて間違えたため、しばらく使えません。時間をおいてお試しください。':'ログインできませんでした。通信を確かめて、もう一度お試しください。')}});
/* 代表がアカウントを作る・パスワードを再発行する。代表のログインを保つため、別の接続で登録する */
async function issue(id,loginId,pw,extra){const e=loginId+'.'+Math.random().toString(36).slice(2,8),a=initializeApp(CFG,'new'+Date.now());
  try{const c=await createUserWithEmailAndPassword(getAuth(a),e+MAIL,pw),w=writeBatch(db);const old=await getDocs(query(collection(db,'logins'),where('user','==',id)));old.forEach(d=>w.delete(d.ref));w.set(doc(db,'logins',c.user.uid),{user:id});w.set(doc(db,'ids',loginId),{e});extra?.(w);await w.commit()}finally{await deleteApp(a)}}
function dAcc(u){if(!boss())return;let c=u?.color||COLORS.find(x=>!S.users.some(y=>y.color===x))||COLORS[0];const self=u?.id===ui.me,solo=u?.role==='owner'&&u.active&&act().filter(x=>x.role==='owner').length<2;
  const out1=()=>{const p=openP(u.id);if(p){p.o=jst().h;p.auto=true}}; // 停止で、勤務中のまま残さない
  onDel=()=>{if(solo)return done('代表が1人もいなくなるため停止できません');u.active=!u.active;if(!u.active)out1();log('account',`${u.name}さんのアカウントを${u.active?'再開':'停止'}`);done()};
  dlg(u?'アカウントの編集':'アカウントの追加',`<div class="form"><label class="w" for="an">名前<input id="an" maxlength="12" value="${esc(u?.name)}" required></label><label for="al">ログインID<input id="al" maxlength="30" autocapitalize="off" autocomplete="off" value="${esc(u?.login)}" required></label><label for="ar">権限<select id="ar">${['staff','ext','owner'].map(k=>[k,RL[k]]).map(([k,t])=>`<option value="${k}" ${k===(u?.role||'staff')?'selected':''}>${t}</option>`).join('')}</select></label>${self?'':`<label class="w" for="ap">${u?'新しいパスワード（再発行するときだけ）':'最初のパスワード'}<input id="ap" autocomplete="off" autocapitalize="off" minlength="8" placeholder="8文字以上" ${u?'':'required'}></label>`}</div><p class="sub">色</p><div class="sw">${COLORS.map((x,i)=>`<button type="button" style="${cvar(x)}" data-a="col" data-c="${x}" aria-label="色${i+1}" aria-pressed="${x===c}"></button>`).join('')}</div><p class="sub" style="margin-top:10px">${self?'自分のパスワードは、右上の名前から変えられます。':'ログインIDとパスワードは、本人に直接伝えてください。'}</p>`,async()=>{
    const name=v('an').trim(),lg=v('al').trim().toLowerCase(),role=v('ar'),pw=$('#ap')?.value||'';c=D.querySelector('.sw [aria-pressed=true]').dataset.c;
    if(!name||!lg)return done('名前とログインIDを入れてください');if(!/^[a-z0-9._-]+$/.test(lg))return done('ログインIDは半角の英数字で入れてください');
    if(S.users.some(x=>x!==u&&x.login===lg))return done('このログインIDは使われています');if(solo&&role!=='owner')return done('代表が1人もいなくなるため変更できません');
    if((!u||pw)&&pw.length<8)return done('パスワードは8文字以上にしてください');
    const b=D.querySelector('.main');b.disabled=true;try{
      const id=u?.id||uid(),was=u?.login;
      if(pw)await issue(id,lg,pw,w=>{if(was&&was!==lg)w.delete(doc(db,'ids',was))});
      else if(was!==lg){let e=self?auth.currentUser.email.split('@')[0]:null;for(const k of[was,lg])if(!e){const o=await getDoc(doc(db,'ids',k));if(o.exists())e=o.data().e}
        if(!e){b.disabled=false;return done('ログインIDを変えるには、新しいパスワードも入れてください')}
        also=w=>{w.set(doc(db,'ids',lg),{e});w.delete(doc(db,'ids',was))}}
      const t=U(id)||{id,active:true,no:Math.max(0,...S.users.map(x=>x.no||0))+1},by=me().name;Object.assign(t,{name,login:lg,role,color:c});if(!u)S.users.push(t);
      log('account',`${name}さんのアカウントを${u?pw?'変更し、パスワードを再発行':'変更':'追加'}`);S.logs[0].name=by; // 自分の名前を変えたときも、変更前の名前で記録する（ルールが保存済みの名前と照らし合わせる）
      done()
    }catch(e){console.error(e);b.disabled=false;done('保存できませんでした。通信を確かめて、もう一度お試しください')}},{del:u&&!self&&(u.active?'利用を停止':'利用を再開')})}
const dMe=()=>dlg(esc(me().name)+'さん',`<div class="form"><label class="w" for="p0">今のパスワード<input id="p0" type="password" autocomplete="current-password" required></label><label class="w" for="p1">新しいパスワード（8文字以上）<input id="p1" type="password" autocomplete="new-password" minlength="8" required></label></div><button type="button" class="big" data-a="logout">ログアウト</button>`,async()=>{
  const b=D.querySelector('.main');b.disabled=true;try{const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,v('p0')));await updatePassword(u,v('p1'));D.close();toast('パスワードを変更しました')}
  catch(e){console.error(e);b.disabled=false;done(/invalid|wrong/.test(e.code)?'今のパスワードが違います':'変更できませんでした。時間をおいてお試しください')}},{okT:'変更'});
/* ---- 天気：MET Norway の予報を端末ごとに2時間おきまで取得する（船橋市、12時に近い時刻） ---- */
let WX={};const wx=d=>d>=today()&&WX[d]||null;
async function wxLoad(){let c;try{c=JSON.parse(localStorage.getItem('lowgo-wx'))}catch{}
  if(c)WX=c.w;if(c&&Date.now()-c.at<72e5)return;
  try{const r=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=35.6946&lon=139.9826');if(!r.ok)return;const w={},best={};
    for(const x of(await r.json()).properties.timeseries){const t=Date.parse(x.time),{d}=jst(t),gap=Math.abs(t-Date.parse(d+'T12:00+09:00')),y=(x.data.next_1_hours||x.data.next_6_hours||x.data.next_12_hours)?.summary?.symbol_code;
      if(!y||gap>108e5||gap>=(best[d]??1e12))continue;best[d]=gap;w[d]=[/snow|sleet/.test(y)?'snow':/rain|thunder/.test(y)?'rain':/clearsky|fair/.test(y)?'sun':'cloud',Math.round(x.data.instant.details.air_temperature)]}
    WX=w;localStorage.setItem('lowgo-wx',JSON.stringify({at:Date.now(),w}));if(ready)later1()}catch(e){console.warn('天気を取得できませんでした',e)}}
paint();screen('<p class="sub" style="text-align:center">読み込んでいます…</p>');
onAuthStateChanged(auth,u=>u?start(u):login());
addEventListener('offline',()=>ready&&toast('通信が切れています。入力は、つながったときに保存されます'));
