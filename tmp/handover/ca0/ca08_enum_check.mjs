import * as M from '../../../public/break_escape/js/minigames/takeover-clock/takeover-clock-model.js';
const runs = M.enumerate();
const comp = new Set(runs.map(r=>r.taken.filter(e=>e.status==='done').map(e=>e.id).join(',')));
const len = runs.filter(r=>M.ranLength(r)).length;
console.log('sequences', runs.length, 'completed-distinct', comp.size, 'ranLength', len);
let ties=0, bad=0, a1552=0, back=0;
const seqs=runs;
for (const r of runs){
  const t=M.replay(r,'tell').tally,p=M.replay(r,'password').tally,l=M.replay(r,'let').tally;
  if(!M.noWorse(t,p)||!M.noWorse(t,l)) bad++;
  if(M.sameTally(t,p)||M.sameTally(t,l)||M.sameTally(p,l)) ties++;
  if(M.anchorOf(r)===M.END) a1552++;
}
console.log({bad,ties,a1552});
const nc = runs.filter(r=>!r.taken.some(e=>e.status==='cutoff'));
console.log('no cutoff', nc.length, 'ranLength among', nc.filter(M.ranLength).length, 'neverRing', nc.filter(r=>r.ring===null).length);
console.log('anchor1552 among nc', nc.filter(r=>M.anchorOf(r)===M.END).length);
const noPip = nc.filter(r=>r.anchor===null).length; console.log('noPip', noPip);
console.log('back', nc.filter(r=>M.replay(r,'password').events.some(e=>e.type==='back')).length);
console.log('allSame actions', nc.filter(r=>{const a=['tell','password','let'].map(m=>M.replay(r,m).tally.actions.join());return a[0]===a[1]&&a[1]===a[2]}).length);
