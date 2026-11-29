// Words in the brief, objectives (aims and tasks) and credits of rendered scenario JSON.
// Usage (from the repo root): node tools/reading_count/objcount.mjs <rendered.json> [more.json ...]
// 'run' counts the credits whose condition is true in the strongest end state (isolated, no deaths, HC-001 invalid, don't pay, pump held, ICO early, cloud restore).
import {readFileSync} from 'node:fs';
const wc=s=>String(s||'').split(/\s+/).filter(Boolean).length;
for (const p of process.argv.slice(2)){
 const d=JSON.parse(readFileSync(p,'utf8'));
 const g={...d.globalVariables,network_isolated:true,hc001_verdict:'invalid',ransom_advice:'dont_pay',pump_console_advice:'hold',patient_disclosure:'now',drug_library_override:false,pump_dose_correct:true,pump_dose_error:false,ico_notified:true,ico_notified_early:true,backup_recovery_source:'cloud_vendor',debrief_complete:true,patient_bed4_deceased:false,patient_bed2_deceased:false};
 const brief=wc(d.scenario_brief);
 let obj=0,aims=0,tasks=0;
 for(const a of d.objectives){aims++;obj+=wc(a.title)+wc(a.description);for(const t of a.tasks||[]){tasks++;obj+=wc(t.title)+wc(t.description);}}
 const cr=d.music.events.find(e=>e.credits).credits;
 let all=0,run=0;
 for(const c of cr){const w=wc(c.text);all+=w;let ok=true;if(c.condition){try{ok=!!new Function('globalVars','return ('+c.condition+')')(g)}catch(e){ok=false}}if(ok)run+=w;}
 console.log(p,{brief,obj,aims,tasks,creditsAll:all,creditsRun:run,allBranches:brief+obj+all,run:brief+obj+run});
}
