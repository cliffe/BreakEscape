// Path word count for sis01 ink: runs each NPC with a set of globals and a
// "pick the first choice not yet taken" policy (a thorough player who tries
// every option once), counting spoken words and the choice text shown.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
// Usage (from the repo root): node tools/reading_count/pathcount.mjs [thorough|first] [ink_dir]
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const REPO=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const ink=createRequire(import.meta.url)(REPO+'/public/break_escape/assets/vendor/ink.js');
const DIR=resolve(process.argv[3]||REPO+'/scenarios/sis01_healthcare/ink')+'/';
const wc=s=>s.replace(/^[A-Z][\w .'-]{0,30}:\s/,'').split(/\s+/).filter(Boolean).length;
function run(npc, globals, policy='thorough'){
  const json=readFileSync(DIR+npc+'.json','utf8').replace(/^﻿/,'');
  const st=new ink.Story(json);
  for(const [k,v] of Object.entries(globals)){ try{ if(st.variablesState.GlobalVariableExistsWithName?.(k)!==false) st.variablesState[k]=v; }catch(e){} }
  let speech=0, choice=0, steps=0; const taken=new Set();
  let entries=0;
  outer: while(entries<3){
    entries++;
    try{ st.ChoosePathString('start'); }catch(e){ break; }
    while(steps<400){
      while(st.canContinue){ const t=st.Continue().trim(); if(t) speech+=wc(t); }
      const cs=st.currentChoices; if(!cs.length) break;
      choice+=cs.reduce((a,c)=>a+c.text.split(/\s+/).filter(Boolean).length,0);
      let pick;
      if(policy==='first') pick=cs[0];
      else pick=cs.find(c=>!taken.has(c.text)) || cs[cs.length-1];
      const fresh=!taken.has(pick.text); taken.add(pick.text);
      st.ChooseChoiceIndex(pick.index); steps++;
      if(!fresh && policy!=='first') { while(st.canContinue){ const t=st.Continue().trim(); if(t) speech+=wc(t);} break outer; }
    }
    break;
  }
  return {speech, choice};
}
const early={};
const late={bed4_escalated:true,drug_library_compromised:true,drug_library_restored:true,pump_dose_correct:true,
 network_isolated:true,network_isolation_authorised:true,isolation_compensating_controls:true,
 safety_claim_hc001_assessed:true,hc001_verdict:'invalid',safety_claim_hc003_assessed:true,
 ico_notified:true,ico_notified_early:true,ncsc_notified:true,patient_disclosure:'now',
 backup_restore_initiated:true,backup_recovery_source:'cloud_vendor',ransom_advice:'dont_pay',
 vpn_anomaly_identified:true,siem_escalated:true,pump_console_advice:'hold',helen_ico_view_heard:true,
 sharma_met:false,
 // The late state is a return visit: the four NPCs with a first-meeting intro have been met, so `start` goes to the hub and the intro is not counted twice.
 helen_met:true,david_met:true,ravi_met:true,hartley_met:true};
const mode=process.argv[2]||'thorough';
const npcs=['npc_sarah','npc_ravi','npc_david','npc_helen','npc_hartley','npc_pharmacist','npc_bed5_patient','npc_bed2_patient','npc_bed4_patient','npc_patrol_nurse'];
let S=0,C=0;
for(const n of npcs){ const a=run(n,early,mode), b=run(n,late,mode);
  console.log(n.padEnd(18),'early',a.speech,'+',a.choice,' late',b.speech,'+',b.choice); S+=a.speech+b.speech; C+=a.choice+b.choice; }
for(const pol of ['first','thorough']){ const d=run('npc_sharma',late,pol); console.log('npc_sharma debrief',pol,d.speech,'+',d.choice); }
const d=run('npc_sharma',late,mode); S+=d.speech; C+=d.choice;
console.log('TOTAL speech',S,'choice',C,'sum',S+C);
