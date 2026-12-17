// usage: node count.js <repo> <label>
const path=require('path');const fs=require('fs');
const REPO=process.argv[2];
const inkjs=require(path.join(REPO,'public/break_escape/assets/vendor/ink.js'));
const json=fs.readFileSync(path.join(REPO,'scenarios/m05_insider_trading/ink/m05_closing_debrief.json'),'utf8').replace(/^﻿/,'');
const base={found_medical_bills:true,found_door_log:true,found_incident_log:true,found_torres_journal:true,found_upload_schedule:true,found_manifest:true,flag3_submitted:true,flag4_submitted:true,named_before_portal:false,player_approach:'cautious',confront_stance:'sympathetic',recruiter_deal_offered:true,recruiter_deal_decided:true,found_pipeline_list:true,knows_full_stakes:true,handler_trust:60,door_log_reasoned:true};
const worst={found_medical_bills:true,found_vetting_file:true,found_door_log:true,found_incident_log:true,found_pamphlet:true,found_stand_down_email:true,found_halloran_vetting:true,found_torres_journal:true,found_upload_schedule:true,found_manifest:true,flag3_submitted:true,flag4_submitted:true,knows_full_stakes:true,patricia_ko:true,owen_ko:true,lisa_ko:true,halloran_ko:true,named_before_portal:true,door_log_reasoned:true,door_log_reasoned_first:true,player_approach:'diplomatic',confront_stance:'hardline',recruiter_deal_offered:true,recruiter_deal_accepted:true,recruiter_deal_decided:true,found_pipeline_list:true,ashworth_lead_texted:true,patricia_cabinet_picked:false,torres_reason_guessed:false};
const routes={turned:{final_choice:'turn_double_agent',elena_treatment_funded:true},arrest_coop:{final_choice:'arrest',elena_treatment_funded:true},arrest_silent:{final_choice:'arrest'},called_in:{final_choice:'arrest',torres_called_in:true},subdued:{final_choice:'combat_nonlethal',torres_fight_offered:true},lethal:{final_choice:'combat_lethal',torres_fight_offered:true},exposure:{final_choice:'public_exposure'}};
function run(g){const s=new inkjs.Story(json);for(const[k,v]of Object.entries(g)){try{s.variablesState[k]=v}catch(e){}}
s.ChoosePathString('start');let lines=0,choices=0,log=[];
for(let i=0;i<200;i++){while(s.canContinue){const t=s.Continue().trim();if(t){lines++;log.push(t)}}
if(s.currentChoices.length===0)break;choices++;s.ChooseChoiceIndex(0);}
return {lines,choices,total:lines+choices,log};}
const out={};
for(const[st,sv]of [['typical',base],['worst',worst]])for(const[r,rv]of Object.entries(routes)){const x=run(Object.assign({},sv,rv));out[`${r}/${st}`]=x.total;console.log(`${r.padEnd(14)} ${st.padEnd(8)} lines=${x.lines} choices=${x.choices} screens=${x.total}`);if(process.env.V)console.log(x.log.join('\n'))}
