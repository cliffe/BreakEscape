const C = {
 used: "globalVars.ca15_drop_given === true && globalVars.ca15_drop_used === true",
 found: "globalVars.ca15_drop_given === true && globalVars.ca15_drop_found === true && globalVars.ca15_drop_used !== true",
 nobody: "globalVars.ca15_drop_given === true && globalVars.ca15_drop_dropped === true && globalVars.ca15_drop_found !== true && globalVars.ca15_drop_used !== true",
 never: "globalVars.ca15_drop_given === true && globalVars.ca15_drop_dropped !== true" };
const states = { 'never dropped': {given:true,dropped:false,found:false,used:false}, 'dropped, nobody': {given:true,dropped:true,found:false,used:false}, 'found only': {given:true,dropped:true,found:true,used:false}, 'used': {given:true,dropped:true,found:true,used:true}, 'skipped Nilesh': {given:false,dropped:false,found:false,used:false}, 'declined (default undefined)': {} };
for (const [n, s] of Object.entries(states)) { const globalVars = Object.fromEntries(Object.entries(s).map(([k,v])=>['ca15_drop_'+k,v])); console.log(n.padEnd(30), Object.entries(C).filter(([k,c])=>eval(c)).map(([k])=>k).join(',') || '(none)'); }
