// Simulation of BBH accounts + Apple IAP + access rules. Logic ported from:
//  supabase/functions/iap/index.ts apply() (v10), src/state/data.tsx access, handle_new_user + coach_activate_client SQL,
//  claim_device (one phone per account), delete-account (cascade).
const DAY = 86400000; let NOW = Date.parse('2026-12-10T12:00:00Z');
const PRODUCTS = { 'self.monthly':{kind:'self',weeks:4,en:'Coach yourself · monthly',days:30}, 'self.yearly':{kind:'self',weeks:52,en:'Coach yourself · yearly',days:365},
  'hima.1m':{kind:'hima',weeks:4,en:'Hima 1m',days:30}, 'hima.3m':{kind:'hima',weeks:13,en:'Hima 3m',days:91} };
let seq=0; const id=(p)=>`${p}${++seq}`;
const W = { users:{}, profiles:{}, subs:{}, invites:{}, payments:[], devices:{}, appleIds:{}, phones:{} };
const COACH='coach';
W.users[COACH]={id:COACH,email:'builtbyhima@gmail.com',provider:'email'}; W.profiles[COACH]={id:COACH,role:'coach',coached:true};
const exists=(u)=>!!W.profiles[u];
const ownerHint=(u)=>{const x=W.users[u]; if(!x) return null; if(x.email.endsWith('privaterelay.appleid.com')||x.provider==='apple') return 'apple'; const [n,d]=x.email.split('@'); return n.slice(0,Math.min(2,n.length-1)||1)+'•••@'+d;};
function apply(tx, userHint, move=false){
  const p=PRODUCTS[tx.productId]; const saved=W.subs[tx.otid];
  let user = saved?.user_id && exists(saved.user_id) ? saved.user_id : null;
  let gone=false; if(!user){ user=tx.token||null; if(user&&!exists(user)){ user=null; gone=true; } }
  if(!user) user=userHint;
  if(!user) return {ok:true,active:false,ignored:true};
  const reattached=!move&&((!!saved&&saved.user_id!==user)||(!saved&&gone));
  if(userHint && user!==userHint){ if(!move||p.kind!=='self') return {ok:false,error:'other_account',product:tx.productId,owner:ownerHint(user)}; user=userHint; }
  const active=!tx.revoked && tx.expires>NOW;
  W.subs[tx.otid]={user_id:user,kind:p.kind,product:tx.productId,expires:tx.expires,revoked:tx.revoked||null};
  const pr=W.profiles[user];
  if(p.kind==='hima'&&active){ // v12: a renewal carries on the running package (start kept, weeks grow)
    const prev=pr.coached&&pr.package_start&&pr.package_weeks?pr.package_start:0;
    const carry=!!prev&&prev<=tx.purchased&&prev+(pr.package_weeks*7+3+4)*DAY>=tx.purchased;
    const start=carry?prev:reattached?NOW:tx.purchased; const cover=Math.ceil((tx.expires-start)/(7*DAY));
    Object.assign(pr,{coached:true,package_name:p.en,package_weeks:Math.max(carry?pr.package_weeks:p.weeks,cover,p.weeks),package_start:start}); }
  if(p.kind==='self'&&active){ const end=pr.package_start?pr.package_start+pr.package_weeks*7*DAY:0; if(pr.coached&&end<NOW) pr.coached=false; }
  if(p.kind==='hima'&&!active){ const others=Object.entries(W.subs).filter(([k,s])=>k!==tx.otid&&s.user_id===user&&s.kind==='hima'&&!s.revoked&&s.expires>NOW);
    if(!others.length&&pr.package_name===p.en&&pr.package_start){ const end=tx.revoked??tx.expires; pr.package_weeks=Math.max(0,Math.floor((end-pr.package_start)/(7*DAY))); } }
  return {ok:true,active,kind:p.kind,...(reattached&&active?{reattached:true}:{})};
}
function access(u){ const p=W.profiles[u]; if(!p) return 'signed out'; if(p.role==='coach') return 'coach';
  const subs=Object.values(W.subs).filter(s=>s.user_id===u); const live=s=>!s.revoked&&s.expires>NOW;
  const pkgEnd=p.package_start&&p.package_weeks!=null?p.package_start+(p.package_weeks*7+3)*DAY:0;
  if(pkgEnd>NOW||subs.some(s=>s.kind==='hima'&&live(s))) return 'hima'; if(subs.some(s=>s.kind==='self'&&live(s))) return 'self';
  return p.coached?'pending (locked, plans page)':'none (locked, plans page)'; }
// accounts
function newUser(email,provider,choseHima=true){ const u=id('u'); W.users[u]={id:u,email:email.toLowerCase(),provider};
  const inv=W.invites[email.toLowerCase()]; W.profiles[u]={id:u,role:'client',coached:true,email:email.toLowerCase()};
  if(inv&&!inv.used){ Object.assign(W.profiles[u],{coach_id:COACH,package_name:'Coaching',package_weeks:inv.weeks,package_start:NOW}); W.payments.push({client:u,amount:inv.amount}); inv.used=u; }
  if(!choseHima && !W.profiles[u].package_start) W.profiles[u].coached=false; // onboarding "Coach yourself" (link_coach keeps coached while a package runs)
  return u; }
const findUser=(email,provider)=>Object.values(W.users).find(x=>x.email===email.toLowerCase()&&(provider?x.provider===provider:true))?.id;
function phone(name,os,appleId){ W.phones[name]={os,appleId,user:null}; if(appleId&&!W.appleIds[appleId]) W.appleIds[appleId]={txs:[]}; }
function claim(ph,u){ W.devices[u]=ph; for(const [n,x] of Object.entries(W.phones)) if(n!==ph&&x.user===u&&W.profiles[u].role!=='coach') x.user=null; }
function signUp(ph,email,provider='email',choseHima=true){ // Apple on the same Apple account email = same account (Supabase links same verified email)
  let u=findUser(email); if(u) return signIn(ph,email); u=newUser(email,provider,choseHima); W.phones[ph].user=u; claim(ph,u); openApp(ph); return u; }
function signIn(ph,email){ const u=findUser(email); if(!u) throw 'no account '+email; W.phones[ph].user=u; claim(ph,u); openApp(ph); return u; }
function signOut(ph){ W.phones[ph].user=null; }
function deleteAccount(ph){ const u=W.phones[ph].user; delete W.users[u]; delete W.profiles[u]; for(const [k,s] of Object.entries(W.subs)) if(s.user_id===u) delete W.subs[k]; W.payments=W.payments.filter(p=>p.client!==u); for(const x of Object.values(W.phones)) if(x.user===u) x.user=null; }
// Apple side
const appleTxs=(ph)=>{const a=W.phones[ph].appleId; return a?W.appleIds[a].txs:[];};
let last={};
function openApp(ph){ // gated person: plans page runs checkApple (quiet restore) on iPhone
  const x=W.phones[ph]; if(!x.user) return; const a=access(x.user); last={};
  if(x.os==='ios' && /locked/.test(a)) { last.check=restore(ph,false); } }
function restore(ph,move){ const x=W.phones[ph]; if(x.os!=='ios') return [{error:'storeOff'}];
  return appleTxs(ph).filter(t=>t.expires>NOW).map(t=>apply(t,x.user,move&&t.productId.startsWith('self'))); }
function buy(ph,product){ const x=W.phones[ph]; if(x.os!=='ios') return 'Android: no store, toast "App Store can\'t be reached"';
  const p=PRODUCTS[product]; const txs=appleTxs(ph);
  const same=txs.find(t=>PRODUCTS[t.productId].kind===p.kind&&!t.revoked&&t.expires>NOW);
  if(same){ const r=restore(ph,false); return 'Apple: "You are currently subscribed" -> app restores: '+JSON.stringify(r.filter(v=>v.kind===p.kind||v.error)); }
  const t={productId:product,otid:id('ot'),token:x.user,purchased:NOW,expires:NOW+p.days*DAY}; txs.push(t); return apply(t,x.user); }
function renewAll(){ for(const a of Object.values(W.appleIds)) for(const t of a.txs) if(!t.revoked&&!t.cancelled&&t.expires<=NOW+DAY){ t.purchased=t.expires; t.expires+=PRODUCTS[t.productId].days*DAY; apply(t,null);} }
function cancelAndExpire(ph,product){ const t=appleTxs(ph).find(t=>t.productId===product); t.cancelled=true; NOW=t.expires+4*DAY; apply(t,null); }
function refund(ph,product){ const t=appleTxs(ph).find(t=>t.productId===product); t.revoked=NOW; apply(t,null); }
function coachActivate(email,weeks,amount=0){ const u=findUser(email); if(u){ Object.assign(W.profiles[u],{coached:true,coach_id:COACH,package_name:'Coaching',package_weeks:weeks,package_start:NOW}); W.payments.push({client:u,amount}); return 'activated now'; }
  W.invites[email.toLowerCase()]={weeks,amount}; return 'waiting for sign-up'; }
function reset(){ seq=0; NOW=Date.parse('2026-12-10T12:00:00Z'); for(const k of ['users','profiles','subs','invites','devices','appleIds','phones']) for(const x of Object.keys(W[k])) if(x!==COACH) delete W[k][x]; W.payments=[]; }
const who=(ph)=>{const u=W.phones[ph].user; return u?`${W.users[u].email}: ${access(u)}`:'signed out';};
const dayOf=(u)=>{const p=W.profiles[u]; return p&&p.package_start?Math.floor((NOW-p.package_start)/DAY)+1:null;};
export { dayOf, W, phone, signUp, signIn, signOut, deleteAccount, buy, restore, renewAll, cancelAndExpire, refund, coachActivate, reset, who, access, findUser, ownerHint };
export const state={ get last(){return last;}, get now(){return NOW;}, set now(v){NOW=v;} };
