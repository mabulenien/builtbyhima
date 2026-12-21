import * as S from './sim.mjs';
const D=86400000; let fails=0;
function story(name, fn){ S.reset(); const notes=[]; let ok=true;
 const e=(label,got,want)=>{const pass=want instanceof RegExp?want.test(String(got)):String(got)===String(want); if(!pass) ok=false; notes.push(`${pass?'✓':'✗'} ${label}: ${got}${pass?'':'   (expected '+want+')'}`);};
 try{fn(e);}catch(x){ok=false;notes.push('✗ crashed '+x);} if(!ok) fails++; console.log(`${ok?'PASS':'FAIL'}  ${name}`); notes.forEach(n=>console.log('      '+n)); }
const ME='me@privaterelay.appleid.com';
story('A. Sign in with Apple, pay Hima 3 months with Apple Pay, log out and in', e=>{
  S.phone('iphone','ios','appleMe'); const u=S.signUp('iphone',ME,'apple');
  e('before paying',S.who('iphone'),/locked/); e('Apple Pay sheet -> pay',JSON.stringify(S.buy('iphone','hima.3m')),/"active":true/);
  e('after paying',S.who('iphone'),/hima/); S.signOut('iphone'); e('logged out',S.who('iphone'),'signed out');
  S.signIn('iphone',ME); e('logged in again',S.who('iphone'),/hima/); e('day count',S.dayOf(u),1); });
story('B. Deletes the account on day 20, signs up again with Apple on the same iPhone', e=>{
  S.phone('iphone','ios','appleMe'); S.signUp('iphone',ME,'apple'); S.buy('iphone','hima.3m'); S.state.now+=19*D;
  S.deleteAccount('iphone'); e('after delete',S.who('iphone'),'signed out');
  const u2=S.signUp('iphone','new.me@privaterelay.appleid.com','apple');
  e('new account (Apple sub follows the Apple ID)',S.who('iphone'),/hima/);
  e('"Your subscription moved here" message shown',JSON.stringify(S.state.last.check),/reattached/);
  e('new account starts at Day 1 (owner rule Dec 14)',S.dayOf(u2),1); });
story('C. After the delete, logs in to ANOTHER existing account on the same iPhone and buys another service', e=>{
  S.phone('iphone','ios','appleMe'); S.signUp('iphone',ME,'apple'); S.buy('iphone','hima.3m');
  S.signOut('iphone'); const other=S.signUp('iphone','sister@gmail.com','email',false); S.signOut('iphone');
  S.signIn('iphone',ME); S.state.now+=10*D; S.deleteAccount('iphone');
  S.signIn('iphone','sister@gmail.com'); e('other account opens',S.who('iphone'),/hima/);
  e('buys Coach yourself (other service)',JSON.stringify(S.buy('iphone','self.monthly')),/"active":true/);
  e('other account now',S.who('iphone'),/hima/); e('Coach yourself saved on it',Object.values(S.W.subs).filter(s=>s.user_id===other&&s.kind==='self').length,1); });
story('D. Account still alive, 2nd account on the same iPhone tries to pay', e=>{
  S.phone('iphone','ios','appleMe'); const u=S.signUp('iphone',ME,'apple'); S.buy('iphone','hima.3m'); S.signOut('iphone');
  const w=S.signUp('iphone','wife@gmail.com','email',true);
  e('2nd account',S.who('iphone'),/locked/); e('plans page note',JSON.stringify(S.state.last.check),/other_account.*apple/);
  e('tries to buy Hima again',S.buy('iphone','hima.1m'),/currently subscribed.*other_account/);
  e('buys Coach yourself instead',JSON.stringify(S.buy('iphone','self.monthly')),/"active":true/); e('2nd account now',S.who('iphone'),/self/);
  S.signOut('iphone'); S.signIn('iphone',ME); e('1st account untouched',S.who('iphone'),/hima/); });
story('E. Coach yourself paid, 2nd account on same iPhone uses "Move here", then logs out', e=>{
  S.phone('iphone','ios','appleMe'); S.signUp('iphone',ME,'apple',false); S.buy('iphone','self.yearly'); S.signOut('iphone');
  S.signUp('iphone','second@gmail.com','email',false); e('before move',S.who('iphone'),/locked/);
  S.restore('iphone',true); e('after Move here',S.who('iphone'),/self/); S.signOut('iphone'); S.signIn('iphone',ME); e('1st account after move',S.who('iphone'),/locked/); });
story('F. Hima can NOT be moved with "Move here"', e=>{
  S.phone('iphone','ios','appleMe'); S.signUp('iphone',ME,'apple'); S.buy('iphone','hima.3m'); S.signOut('iphone');
  S.signUp('iphone','second@gmail.com'); e('Move here on Hima',JSON.stringify(S.restore('iphone',true)),/other_account/); e('2nd account',S.who('iphone'),/locked/); });
console.log(`\n${6-fails}/6 passed`);
