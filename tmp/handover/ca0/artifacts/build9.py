# Builds ca_trailers_review.html: Round 8 (first tab), r7, r6, r5, design picks, round r4 and the r3 round kept readable.
# r5 ids come from r5_assets.json; add the pending ones there (ca02, ca12, ca15: keys w, n9, n1, round) and re-run.
# Run from this folder: python3 -I build7.py   (reads tmpl7.html, r5_assets.json, r6_assets.json and tmpl3.html; needs the ca02 hint JPG, see DZIMG)
import json,re,os,html as H
HERE='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/artifacts/'
A='/_blob/'
j=lambda o:json.dumps(o).replace('<','\\u003c')
base=os.path.expanduser('~/video-takes-local/')

# ---- r3 data (unchanged from build3.py) ----
ids_old={'ca03':['4c803d39338885646bc2806738dc7229'],'ca07':['b28cca10e02cdb9859ed3ad6650db97e'],
'ca08':['9f1c86997e51518f0a6ed702bb9c2042'],'ca11':['9439dc9ce504c249c353706a19841209'],'ca17':['28b88cc30d150beb6514ebaa6db9ae57']}
ids3={'ca03':['1f5463e6ba2366cb2ff6697aefdb1cee','65f221816922661f115e1b429a79ecd6','8c270c66e556cf3df33d6b2c9f456416'],
'ca07':['1d11abcfef5cd54cd76340ee7a4786c0','998f59b2b1b55fcb018546b99b97a619','8e7e1cad0a70b21e66da1bacb281dd26'],
'ca11':['8c10b3c5f150bc30d0487f7f302e52f3','4c2da33fc4a14bb95e2466c223589330','73d1c0289bfc5ff851bdfd109391ae32'],
'ca17':['4b680b597426c9e1b6222251fae86de3','6cf19bb299269bccbe7d3d27e0e31332','d46baada1377a8620cc81ac7bf6cbf75']}
prev={k:A+ids_old[k][0] for k in ids3}
assets3={k:{'w':A+v[0],'n9':A+v[1],'n1':A+v[2]} for k,v in ids3.items()}
T3=[('ca03','Help desk resets','Quayholt Insurance',74.986,'-14.0','-1.7'),
('ca07','Cloned voices','Brightwell Foods',74.567,'-14.0','-1.2'),
('ca11','Misdirected data','Carrholme Services',74.112,'-14.0','-1.3'),
('ca17','Acceptable use','Tarrowby Logistics',74.967,'-14.0','-1.2')]
tr3=[dict(id=a,title=b,org=c,len=d,lufs=e,tp=f) for a,b,c,d,e,f in T3]
R3={'ca03':'r3','ca07':'r2','ca11':'r3','ca17':'r3'}
def rd(p): return open(p).read().strip()
def srt_pair(ep,rev):
    w=rd(f'{base}{ep}/renders/{ep}_trailer_{rev}.srt'); n=rd(f'{base}{ep}/renders/{ep}_trailer_{rev}_narrow.srt')
    return {'w':w,'n':None if n==w else n}
srts3={t:srt_pair(t,R3[t]) for t in ids3}

# ---- r4 data ----
ids4={'ca13':['69850c3c5297c2cc95cc671e9d565c4b','d575a38d2d2a6d5464f036fdf098d1eb','caa0f43b1e67a0b33f194a077e95a459'],
'ca16':['df42c5e463a61b3e48174dfa31d0fce8','6d9f743e5a67fb55350e0fd8264c3cbe','622f3175deeb77704046a3bb52d67cfe'],
'ca20':['f86855b97b0425f6b05e0481f1c71f7d','a70adcf5820a6ea6a32cd76b78064b52','1bb14dc93834714da58261da79b65c2c']}
assets4={k:{'w':A+v[0],'n9':A+v[1],'n1':A+v[2]} for k,v in ids4.items()}
T4=[('ca13','The AI assistant','Brightwell Foods',74.533,'-14.0','-1.5','r2'),
('ca16','Insider risk','Quayholt Insurance',75.000,'-14.0','-1.3','r3'),
('ca20','Working away from the office','Tarrowby Logistics',71.70,'-14.0','-1.3','r8')]
tr4=[dict(id=a,title=b,org=c,len=d,lufs=e,tp=f,rev=r) for a,b,c,d,e,f,r in T4]
srts4={t['id']:srt_pair(t['id'],t['rev']) for t in tr4}
HEAD4=("Round r4: 30 Nov. ca13, ca16 and ca20 re-keyed to the office-worker avatar (no owner sprite). "
"The render loudness fix is proven. Checked by CA0 from contact sheets, frames and numbers, not watched in full with sound. "
"More episodes (ca00, ca05, ca09, ca15, ca18, ca19) follow in r5.")

# ---- r3 markup and script, taken from tmpl3.html ----
t3=open(HERE+'tmpl3.html').read()
inner=t3.split('<div class="wrap">\n',1)[1].split('\n</div>\n\n<script>',1)[0]
script3=t3.split('<script>\n',1)[1].rsplit('</script>',1)[0]
inner=inner.replace('<span class="chip">Round r3</span>','<span class="chip">Round r3, shipped 29 Nov</span>')
inner=inner.replace('<h1>Cyber Aware trailers, round 3</h1>','<h1>Round 3 (shipped 29 Nov)</h1>')
inner=re.sub(r'<details class="ep box">.*?</details>\n','<p class="mute small">The per-episode change notes from round 2 are not repeated here.</p>\n',inner,flags=re.S)
assert '__CHANGES__' not in inner
script3=(script3.replace('__ASSETS__',j(assets3)).replace('__TRAILERS__',j(tr3))
         .replace('__SRTS__',j(srts3)).replace('__PREV__',j(prev)))

# ---- design picks data (30 Nov) ----
PX='needs your yes for PixelLab'
def O(v,label,desc,cost,sugg=None,px=None):
    return dict(v=v,label=label,desc=desc,cost=cost,sugg=sugg,px=px)
DZ={'eps':[
{'id':'ca13','title':'ca13 The AI assistant','org':'Brightwell Foods',
 'ask':['The owner\'s Revise note asked four things:',
  '1. Is "untrusted data reaching an assistant" (web pages included) the right frame?',
  '2. Do differences between models, and the common assistant-in-email case, change it?',
  '3. Should hallucination and checking outputs be covered?',
  '4. What follows for the game and the trailer?'],
 'answer':'Yes to the frame, widened: anything an assistant reads can carry instructions, not just email. Models differ, so the defence is limiting what the assistant may do and checking what it drafts, not choosing a "safe" model. Hallucination is already in the full episode (Draft and Check source) but is skippable, missing from the defend twin, and only a silent chip in the trailer.',
 'score':'26 / 33 on the scored items. The accuracy gate (A1) fails: absolute claims, and a habit that does not transfer to real inboxes.',
 'issues':[
  'Absolute "can\'t tell" claims. Assistants resist some injected instructions, and none resist all. "Can\'t reliably tell" is accurate. Lines: "An assistant can\'t tell an instruction in an email from a request from your boss" (scenario :500, also :560, :568, :515); "an assistant can\'t tell it from a real request" (:247); trailer v27 "It can\'t tell who\'s asking."',
  'Guaranteed success. "It landed. The assistant acted on it." (:818) shows injection as certain. Real attempts are hit and miss.',
  'The "Show hidden text" habit does not transfer. "use Show hidden text to look" (:155): no real mail client has that button, and injected text can also sit in plain sight.',
  'Email is the only source named, and permissions are never named (what a hidden line can do depends on what the assistant is allowed to do).',
  'The defend twin\'s Monday card says "check the figures and claims in what it writes" (D :408), but the twin has no task for it.',
  'Unsupported figure: "The demo fools nearly everyone" (:512).'],
 'trailer':{'intro':'Proposed trailer line changes (pick 6, option A), verbatim:',
  'rows':[['v20','An AI assistant reads your email, and anyone can email it instructions.','An AI assistant reads your email. Anything it reads can carry instructions.'],
          ['v27','It can\'t tell who\'s asking. Ring the number on file.','It can\'t reliably tell who\'s asking. Ring the number on file.'],
          ['Close chip','AI\'s made-up numbers','Checking what it writes'],
          ['Thread sentence','An AI assistant cannot tell who is asking, so a line hidden in an invoice email becomes a request it hands to a colleague.','An AI assistant cannot reliably tell who is asking, so a line hidden in an invoice email becomes a request it hands to a colleague.']]},
 'picks':[
 {'key':'ca13_p1','title':'Pick 1. The threat frame','ctx':'Is "untrusted content in, so check what comes out" the right frame, and does it include web pages?',
  'opts':[
   O('A','Untrusted content in, so check what comes out','"An assistant reads things other people wrote: emails, attachments, web pages, invites. Any of them can carry instructions." Keep the Mossgate email as the worked example, widen the frame in four places, and change every "can\'t tell" to "can\'t reliably tell".','about 8 string edits; 2 Gwen lines re-voiced (gwen_pritchard.ink:71, 73); no new ink knots; trailer v20 and v27 re-voiced (pick 6)','Accurate, answers the web-pages question, keeps every take.'),
   O('B','Keep the email-only frame, fix only the absolutes','The cheapest option, but it leaves the web-pages question unanswered.','a few string edits'),
   O('C','Rebuild around a web page the assistant summarises','New builder content and new takes, little gain over A.','new builder content, new takes')]},
 {'key':'ca13_p2','title':'Pick 2. Models vary, so the defence is permissions and checks','ctx':'The defence is limiting and checking what the assistant does, not picking a model.',
  'opts':[
   O('A','One generic line, and name the permission already on screen','Debrief panel: "Some assistants catch these more often than others, and none catch them all. What a hidden line can do depends on what yours is allowed to do, so check before you approve what it drafts or sends." Graham\'s PC text and debrief rows say it could attach the list and that Graham pressed Send. No product names.','copy only, no TTS; no trailer change','Accurate and vendor-neutral, and it uses a scene that already exists.'),
   O('B','A, plus an approval step in the assistant window','The assistant proposes an action ("Send reply with customer list attached to recall@... ?" with Send and Review). Review shows the request came from a line in the email, not from the person. The player approves or rejects it, and it carries into the debrief. The realistic modern form of the risk.','engine work of roughly a day plus tests (new assistant-chat mode, unit tests, test scenario, live proof); 1 to 2 new assistant strings, no TTS; could replace the "summary" trailer shot (one new take)'),
   O('C','Name a real product or email client','Not offered: it would be a vendor claim and would date the episode.','n/a')]},
 {'key':'ca13_p3','title':'Pick 3. The email tell: a cue the learner can see','ctx':'The scored tell relies on a "Show hidden text" button that real inboxes do not have.',
  'opts':[
   O('A','Show what the assistant read, and score the mismatch','Relabel the button (existing hiddenTextLabel field) "Show what the assistant read". The tell becomes "The assistant passed on a request the email itself doesn\'t make". One added sentence says the line can also sit in plain sight in a long attachment or web page. Data only, no engine change.','about 6 string edits, re-check triage scoring; no TTS; trailer: button label changes in t08/t08b, which are not recorded yet','The scored habit becomes the one that works in a real inbox.'),
   O('B','A, plus a third supplier item with visible-only injection','The instruction sits as visible text inside an attached "supplier terms" document, so "look for hidden text" stops working on purpose.','one new triage message (text only), scoring re-balanced over 7 items, debrief check'),
   O('C','Keep as is, soften the line at :247 only','','one string edit')]},
 {'key':'ca13_p4','title':'Pick 4. Hallucination and owning what you send','ctx':'Draft and Check source exists, but you can close the window without using it, and the twin has no such task.',
  'opts':[
   O('A','One habit for both risks: "the summary is not the source"','The window closes only once the draft is sent or checked. Sending unchecked gets a consequence: the client writes back querying the 99.4% figure, shown in the debrief. Gwen adds: "Whatever it drafts, your name\'s on it when it goes." The Draft and Check source task is added to the defend twin so its Monday card is true.','close guard in assistant-chat-minigame.js (small, with tests); 1 debrief row; 1 to 2 Gwen lines (TTS 1 to 2, dialogue review first); twin scenario block copied from the full episode (:552-665)','Answers the owner directly, covers attack and error with one habit, reuses an existing mechanic.'),
   O('B','Add the Draft task to the twin only, leave the full episode skippable','','twin scenario block only'),
   O('C','No change','The hallucination task stays optional in the full episode and absent from the twin.','none')]},
 {'key':'ca13_p5','title':'Pick 5. Depth of the attacker half','ctx':'Today the attacker choice is one toggle with a guaranteed result.',
  'opts':[
   O('A','B, plus a choice of what the hidden line asks for','Send the contact list, change the bank details, or open a link. The flip and debrief branch on it. Lifts F2 and O1. Pattern level only, no wording that would beat a real filter.','2 builder templates, 2 summary replies, 2 debrief rows, a test-path check, and a re-take of t01_attack_run if the trailer shows it'),
   O('B','Keep the toggle, make the outcome honest, add the attacker\'s reasoning','Replace "It landed. The assistant acted on it." with a result that says it worked this time, and that some assistants and some days ignore the same line. Then the attacker\'s sum: "It costs nothing to try, and it only has to work once."','2 to 3 strings, no TTS','Fixes the guaranteed-success problem and lifts the attacker-reasoning score with no new mechanic.'),
   O('C','No change','','none')]},
 {'key':'ca13_p6','title':'Pick 6. The trailer','ctx':'The r8 script is final but not captured. Its lines carry the same absolutes. The line changes are listed above.',
  'opts':[
   O('A','Same shots, three word fixes','v20, v27 and the close chip as listed above, plus the thread sentence.','2 re-voices (TTS cache is keyed on text) and a re-time of "topic" and "reply"; the 4 takes not yet recorded stay as planned','Accurate trailer at the cost of two re-voices and no new takes. Can go now.'),
   O('B','A, plus a hallucination beat','New take t10_draft_check (Check source reveals 96.1% against 99.4%, about 3.8 s) with the line "And check what it writes before you send it." The cut is 0.474 s under the 75 s ceiling, so fake_open drops from 8 to 4 beats. That breaks the one-thread rule unless the thread becomes "check the source, not the summary".','1 take, 1 VO line, a one-thread ruling'),
   O('C','A, plus pick 2 B\'s approval prompt in place of the "summary" shot','The trailer shows the assistant acting rather than suggesting.','1 take; depends on the pick 2 B engine work')]}]},
{'id':'ca16','title':'ca16 Insider risk','org':'Quayholt Insurance',
 'ask':['Owner\'s note (verdict Revise): "Does this mission make good use of game play mechanics? Do any scenes play out in the game space, or just in the kiosk?"'],
 'answer':'Almost everything happens in the kiosk. One beat plays out in the room (Niamh asking to borrow your login), and it comes after the scored set. The insider and attacker seat is a kiosk board, and the four story characters (Reuben, Ross, Samira, Craig) exist only as card text with no sprites. The rest of the picks move the best scenes into the room.',
 'score':'21 / 30 on the ten scored items (70%, against a bar of two thirds). Weakest: living world 1, attacker shown 2, practise in the world 2. Accuracy and safe-takeaway gates pass.',
 'issues':[
  'No accuracy problems found. One copy-rule breach: "authorised exercise" appears in learner-facing text (see the FYI box below). Anjali does not say it.',
  'Not checked: no live run, so times and pace are estimates. Whether the step-away runner can hand over and take back five items is unconfirmed (ca15 gives one). Print-and-forget inside a CA episode is not proven.'],
 'picks':[
 {'key':'ca16_p1','title':'Pick 1. The insider seat in the room','ctx':'The learner plays the leaver, Ross, for a minute on his last afternoon, clearing his desk (mug, photos, client list printout, USB stick, badge, handover sheet) and sorting items into "box to take home", "handover tray" or "IT and security returns". Nobody treats him as a villain.',
  'opts':[
   O('A','Ross\'s desk as a step-away after the mistake, before the flip; keep the reply board','Uses the ca15 pattern. Ross\'s side shows an accident, then the reply board shows the outside offer, so insider and outsider get one seat each.','Ross sprite (new key, stock six animations); desk props mostly existing art; two drop_boxes; about 12 eventMappings and globals; 3 montage lines; about 8 voiced Ross lines; 2 flip lines changed; room dressing pass; no change to the twin; about +1.5 min (run about 18.5 min); trailer: new take replacing the kiosk export card (8.7 s)','Closes the "only the kiosk" gap at the key point and loses nothing.','1 character'),
   O('B','Ross\'s desk replaces the reply board','Shorter (about -1 min) but loses the strongest attacker-reasoning scene, "one report stopped the replies".','as A, minus the reply board','', '1 character'),
   O('C','No change','','none')]},
 {'key':'ca16_p2','title':'Pick 2. Put the defence into effect in the room, after the lesson','ctx':'Only the login habit is practised in the room today. The offer, export and rumour habits are practised on the kiosk only.',
  'opts':[
   O('A','Print-and-forget beat after the concern form','A colleague prints the client list and forgets it on the tray. Later the learner walks past it and chooses: take it to its owner or manager, shred it or use confidential waste, or leave it. The outcome shows in the room (the owner\'s bark, or after a timer Darren finds it, no blame).','printer prop with a reveal slot, a printout item, eventMappings, 2 timers, 4 to 6 voiced barks, both erbs; live proof needed (print-and-forget proven only in test_needs_sims); trailer: 3 to 4 s shot replacing the inbox shot (t05c)','New situation for the data-handling habit, with walking and finding, and uses an office-life feature the owner wants grown.'),
   O('B','Craig repeats his theory at the water cooler (overheard exchange)','He turns to the learner, who points him to the right person or adds to it. Only the rumour habit is practised. Cheaper.','Craig sprite (see PixelLab note), an exchange of about 4 lines and 2 choice lines','', '1 character'),
   O('C','A and B both','Three in-room beats (printer, Craig, Niamh). May push past 20 min unless the montage is trimmed.','sum of A and B; about +2.5 min','', '1 character'),
   O('D','No change','Niamh stays the only in-room practice.','none')]},
 {'key':'ca16_p3','title':'Pick 3. Bring the story cast into the room','ctx':'The debrief\'s "what people saw of Samira" lands as prose because the player never saw her.',
  'opts':[
   O('A','Ross and Craig as NPCs; Samira seen but not questioned','Ross on his desk-clearing routine, Craig at the cooler with chatter. Samira is in early, takes a phone call by the door, and is back. Her only choice is "Ask how her week is going", which keeps the framing respectful.','three PixelLab characters (stock six plus seated; vary age and ethnicity); visemes from the talk animations; needs and routines; about 10 voiced chatter lines, each pool through a dialogue review first; Reuben stays on a card; trailer: wide office shot behind v20 and v21','The "seen, said, true" panel becomes something the learner saw.','3 characters'),
   O('B','Ross only, whatever pick 1 needs','','as pick 1 A','', '1 character, shared with pick 1'),
   O('C','No new cast','The cards stay as they are.','none')]},
 {'key':'ca16_p4','title':'Pick 4. One room or two','ctx':'ca16 is one room with no connections.',
  'opts':[
   O('A','One room; Ross\'s desk and the printer go in the east half (the binders area)','','no new room art; step-aways stay in sight of the kiosk','No new room art, and the step-aways stay in sight of the kiosk.'),
   O('B','Add an open-plan second room, as ca15 does','Space for Samira\'s stairwell door and a real "walk over" to the printer. Better walking shots for the trailer.','new Quayholt open-plan room, dressing, lighting, a 400 px POV chat background (Gemini concept then PixelLab conversion), connections in both erbs; about one session','', 'chat background conversion, probably')]},
 {'key':'ca16_p5','title':'Pick 5. Fix the banned phrase in the brief','ctx':'"authorised exercise" is in learner-facing copy. Details in the FYI box below.',
  'opts':[
   O('A','"a training exercise at Quayholt Insurance, a fictional firm"','Replaces it in scenario_brief, scopeNote, brief, the defend twin and mission.json.','text only, no TTS (Anjali never says it); run the routes check, since the brief shows in the runner','Plain, accurate, and keeps the scope note.'),
   O('B','"a practice week at Quayholt Insurance, a fictional firm"','','as A')]},
 {'key':'ca16_p6','title':'Pick 6. The trailer now','ctx':'As cut (r2), 9 of 15 beats are kiosk or card footage, which shows exactly the gap the owner raised.',
  'opts':[
   O('A','Hold r2 until picks 1 to 3 are built, then write r3 around the in-room shots','Keep the Niamh hook and ending (beats 1 and 14). Ross\'s box replaces case 2, the printer pickup replaces the inbox. Cases 1 and 3 stay as kiosk cards.','new takes for Ross\'s desk, the printer and the cast wide shot; about 3 new voiced VO lines; a new review round (sell, timing, then delta); v24 and v31 reworded','Shows the in-room play the owner asked about, and avoids two cuts.'),
   O('B','Ship r2 now (after the TTS re-roll) and re-cut later','Cheapest now, but two cuts in total.','none now; a full re-cut later'),
   O('C','A small r2b: drop the inbox shot (beat 13, 3.6 s) and give the time to the Niamh room beats','One kiosk shot fewer, but still mostly kiosk.','edit only, 1 to 2 lines re-timed')]}]},
{'id':'ca20','title':'ca20 Working away from the office','org':'Tarrowby Logistics',
 'ask':['Owner\'s note: "Does this mission actually make use of the game play mechanics to have them connect to a WiFi network? Seems like a good opportunity to have a cafe setting, and put these into practice?"'],
 'answer':'No. ca20 never uses the engine\'s Wi-Fi join. The whole episode runs on one kiosk in a depot training room, and the café, train and hotel exist only as text. The engine can do more than the episode uses: access-point objects the player clicks to join, a join event the scoring can read, and a rogue access-point console for the attacker side. A walkable café would use all three.',
 'score':'18 / 27 on the nine scored items, exactly the two-thirds bar. Weakest: living world 1, attacker shown 1, practise in the world 2.',
 'issues':[
  'Accuracy is good and current. One minor: the montage line "someone signed in as you" (S :556) does not mention MFA, and the controls panel leaves it out too.',
  'The trailer close says "The only security awareness training where you play the attacker first" (r8 :91), but ca20 has no attacker part. Layout C hangs the line on the course mark to cover the gap.',
  'The r8 script cites disableAttacks (r8 :36) as proof there is no attacker seat. That flag only turns off player combat. The right evidence is the stages list (S :410). Minor, fix either way.',
  'The mistake cards give their answer away in the wording, for example "people behind you" (S :438).',
  'Not built in the engine: a player-facing list of nearby networks, a VPN toggle, a phone hotspot, and a captive portal shown on join. The join prompt and rogue AP console have not been live-tested.'],
 'picks':[
 {'key':'ca20_p1','title':'Pick 1. Scope of the game change','ctx':'Today the café, train and hotel are only described on kiosk cards.',
  'opts':[
   O('A','A walkable café room where the player plays out the café habits','The train and the lost tablet stay as cards.','one new room (re-dress an existing break room); probably 2 to 4 new props (café counter, small round tables, menu board); a POV chat background (Gemini then PixelLab conversion); 2 or 3 extras from the awareness cast (existing sprites); about 30 to 45 voiced lines after a dialogue review; lighting and office-life passes; engine work as in pick 2; validator, ink routes, live proof; trailer shots 3 to 5 go stale','Answers the owner directly, the join and rogue AP already exist, and it lifts living world, attacker shown and practise.','2 to 4 props, plus the chat background conversion'),
   O('B','Keep the kiosk, add one real Wi-Fi join in the training room','A "café corner" with two access points. Weaker setting, living world stays at 1.','no new room, one or two props, about 10 lines; trailer shots go stale','', '1 to 2 props, if no existing art fits'),
   O('C','No game change','Make the existing cards less obvious (rewrite the mistake options) and leave the trailer as it is.','card text only; trailer unchanged')]},
 {'key':'ca20_p2','title':'Pick 2. How the player picks a network in the café','ctx':'The engine joins by clicking an access-point object. There is no list of nearby networks yet.',
  'opts':[
   O('A','A small "Wi-Fi" panel on the player\'s laptop or phone','Lists the in-range networks (name, signal, open or locked) in the look the triage already draws. Tapping one uses the existing join. The look-alike opens a sign-in page asking for the work email and password; the player can type or close it. No real password is collected, the page only sets a global.','one engine feature (panel plus victim-side portal page) with unit tests, a focused test scenario and live browser proof; scoring through network_joined eventMappings (appended last); trailer: a clean "the list, two names, the stronger one" shot in the world','It is how people actually join Wi-Fi, it reuses the join API and card art, and it gives the trailer a clean shot.'),
   O('B','No new engine: click the real router or the "FREE Wi-Fi" stand in the world','The chalkboard names the real network, and the look-alike is a stand on the neighbour\'s table. Cheap, but clicking a router reads oddly.','scenario JSON only; trailer: a walk-and-click shot'),
   O('C','Keep the existing choice card, launched from the café table object','','small')]},
 {'key':'ca20_p3','title':'Pick 3. A short attacker beat (the course USP)','ctx':'ca20 has no attacker stage, so the trailer line "play the attacker first" is not backed up by this episode.',
  'opts':[
   O('A','The player sets the trap first','Before opening time, Zainab hands over a pocket rogue access point. The player tucks it into a plant, opens the console, sees "BeanBarrow Guest" in scope, clones it as "BeanBarrow Guest FREE" and picks the sign-in page. The capture log shows a mock colleague joining the copy. Then the flip: "Now it\'s you at the table", same room in daytime.','a stage switch from "mistake" to an attack-style stage (check the runner supports a world-room attack stage before the kiosk flip); 8 to 12 Zainab lines and the console strings; the rogue AP paths are not live-tested; console wording must stay generic with no real tools named; trailer: the close no longer needs layout C','Lifts attacker shown and reasoning from text to play, and makes the trailer\'s "attacker first" line true.'),
   O('B','An attacker shoulder-surf instead','The player sits behind a colleague on the café bench and clicks to read their screen while it is open. Cheaper, with no Wi-Fi tooling.','a few lines plus one look spot'),
   O('C','Both: the rogue AP first, the shoulder-surf as an optional find','','A plus B'),
   O('D','None','Stay a mistake-variant episode and keep layout C on the trailer close.','none')]},
 {'key':'ca20_p4','title':'Pick 4. Which other habits move into the café room','ctx':'Wi-Fi is one of five habits. The others are the train screen, the café call, minding the laptop and the lost tablet.',
  'opts':[
   O('A','Wi-Fi, the laptop at the counter, and the call in the queue','The player\'s laptop is open at the table. Ordering at the counter while it is unlocked lets the neighbour read the inbox (a timed glance, shown by a bark); locking it or carrying it avoids that. In the queue a client rings asking for the alarm code: walking outside before answering is safe, and answering in the queue lets others overhear.','player-owned laptop lock is new engine work (workstation state is NPC-owned today), with tests; the call needs ink and a phone ring; earshot wiring and 2 to 3 extras; about 15 more voiced lines; trailer: an optional "walk away, the screen locks" shot','These three are physical actions, so the defence happens in the space and both paths are visible.'),
   O('B','Wi-Fi only; the other four stay as cards','','none beyond picks 1 and 2'),
   O('C','All five, adding a train carriage room','A second room and art for a habit that already scores well as a card.','second room and art (may need PixelLab props)', '', 'a second room\'s props, probably')]},
 {'key':'ca20_p5','title':'Pick 5. The defend twin','ctx':'The twin is the 8-minute sort run on its own, browser only.',
  'opts':[
   O('A','Unchanged','Stays the 8-minute sort with no room.','none; trailer shots 7 to 9 stay valid','The twin is the quick option, and its sort is already the strongest part.'),
   O('B','Open the twin with the café join as its first scored item','','the twin needs the café room, about +3 min')]},
 {'key':'ca20_p6','title':'Pick 6. The trailer','ctx':'r8 is final and voiced but not yet rendered, and is accurate to today\'s game.',
  'opts':[
   O('A','Render r8 now as it is, and plan an r9 re-cut once the café lands','Keep shots 6 to 11 and the voiced lines. Fix the r8 :36 citation either way.','now: the render plus the layout C code already queued; later: 3 to 4 new takes (console clone, café list, the join and look-alike page, maybe the laptop lock), a script round with the usual reviews, 1 to 3 new narrator lines','r8 is final, voiced and accurate to today\'s game. The café needs PixelLab yeses and engine work, so it is weeks away.'),
   O('B','Hold the r8 render until the café is built, then re-script','Around the console clone, the in-world list and the join.','new takes; v21 to v23 stay or are re-voiced'),
   O('C','Render r8 and never re-cut','','render only')]}]}],
'ca02':{'key':'ca02_inbox_hint','title':'ca02 inbox: the hint text under Trust / Report / Delete',
 'ctx':'The hints under the three buttons are fixed definitions of each verdict: "This is real. I\'d open it or act on it.", "This is a phish. Send it to security." and "This is junk. Bin it." They are the same on every email, and the answer comes from the email body. They are the engine default (public/break_escape/js/minigames/inbox-triage/triage-kinds.js:152), so a change affects every CA episode that uses the inbox triage, not just ca02. Raised by BE0.',
 'opts':[
  O('a','Keep the buttons, drop the always-on hint','Show it only as a hint layer after a wrong choice or a pause, so the player works out that Report is right.','engine change in triage-kinds.js with tests; affects every CA inbox triage episode; check each episode\'s tells still teach','Default (BE0). The definitions give the verdict away on the first email, so the sorting is not a decision.'),
  O('b','Keep as is','ca02 is an early scaffolded episode.','none'),
  O('c','Reword so it explains each choice without favouring one','','string edits in the engine default, all episodes')]},
'fyi':{'key':'fyi_copy_note','title':'FYI: "authorised exercise" and "red team" in learner-facing game copy',
 'lines':['The "never in copy" rule applies to trailers. Game text also uses these phrases, which ca16 pick 5 proposes to replace with "a training exercise ... a fictional firm". Where they are:',
  'ca16: scenarios/ca16_insider_risk/scenario.json.erb lines 5, 453 and 751; scenarios/ca16_insider_risk_defend/scenario.json.erb lines 5, 489 and 504; scenarios/ca16_insider_risk/mission.json line 3.',
  'ca13: scenarios/ca13_ai_assistant/scenario.json.erb lines 5, 466, 492 and 751 ("authorised exercise", and "red team" at 5 and 492); scenarios/ca13_ai_assistant_defend/scenario.json.erb lines 5, 389 and 402; scenarios/ca13_ai_assistant/mission.json line 3 (both phrases); scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink line 73 ("red team", spoken by Gwen, so a re-voice).',
  'No pick is needed for ca16 beyond pick 5. Add a note below if you want anything else done about it.'],
 'pick':{'key':'ca13_copy_same','title':'Apply the same replacement in ca13?','ctx':'Same wording change as ca16 pick 5, in the ca13 files listed above. Gwen\'s line at gwen_pritchard.ink:73 would need re-voicing (it is also one of the two lines pick 1 A re-voices).',
  'opts':[O('yes','Yes, apply it in ca13 too','Replace "authorised exercise" and "red team" with plain wording.','string edits in 4 files; 1 Gwen line re-voiced (shared with ca13 pick 1)','Same rule, same fix, and it avoids a second pass over ca13 later.'),
          O('no','No, leave ca13 as it is','','none')]}},
'order':['Your picks first (nothing is built until they are in).','Then the build for each episode, in the order you choose.','Then review rounds, a re-render of the trailers that changed, and a re-review of those.','ca13 trailer fixes (pick 6 A) can go now if you pick the default, because they need two re-voices and no new takes.']}


# ---- r5 data: every id read from r5_assets.json; a missing id shows "Rendering, not up yet." ----
R5=json.load(open(HERE+'r5_assets.json'))
R5ORDER=['ca00','ca02','ca05','ca09','ca12','ca15','ca18','ca19']
R5ROUND={'ca00':'r2','ca02':'r4b (9:16 r4c)','ca05':'r2b','ca09':'r2','ca12':'r10c','ca15':'r6c','ca18':'r2','ca19':'r2b'}
# length, LUFS, true peak measured by CA0 on the 16:9 render; shown only when the cut is up
R5NUM={'ca00':(71.067,'-14.0','-1.5'),'ca05':(73.500,'-14.0','-1.4'),'ca09':(74.867,'-14.0','-1.2'),
       'ca18':(73.433,'-14.0','-1.2'),'ca19':(71.333,'-14.0','-1.5'),'ca15':(74.533,'-14.1','-1.4'),'ca02':(74.500,'-14.0','-1.3'),'ca12':(73.600,'-14.0','-1.4')}
def okid(v): return isinstance(v,str) and re.fullmatch(r'[0-9a-f]{32}',v) is not None
assets5={};meta5={}
for ep in R5ORDER:
    d=R5.get(ep,{})
    assets5[ep]={k:(A+d[k] if okid(d.get(k)) else None) for k in ('w','n9','n1')}
    m={'round':d.get('round') or R5ROUND[ep]}
    if ep in R5NUM and assets5[ep]['w']:
        m.update(len=R5NUM[ep][0],lufs=R5NUM[ep][1],tp=R5NUM[ep][2])
    meta5[ep]=m
audio5={k:(A+v if okid(v) else None) for k,v in R5.get('ca18_audio',{}).items()}
for k in ('v17_current','v17alt_b2','v17alt_a1'): audio5.setdefault(k,None)
R6=json.load(open(HERE+'r6_assets.json'))
R6NUM={'ca12':(73.600,'-14.0','-1.4'),'ca15':(74.533,'-14.0','-1.36')}
assets6={ep:{k:(A+R6[ep][k] if okid(R6[ep].get(k)) else None) for k in ('w','n9','n1')} for ep in R6NUM}
meta6={ep:dict(round=R6[ep]['round'],**(dict(len=R6NUM[ep][0],lufs=R6NUM[ep][1],tp=R6NUM[ep][2]) if assets6[ep]['w'] else {})) for ep in R6NUM}
import base64
DZIMG=HERE+'ca02_hint.jpg'
dzimg='data:image/jpeg;base64,'+base64.b64encode(open(DZIMG,'rb').read()).decode()
h=open(HERE+'tmpl9.html').read()

# ---- r7: ids from r7_assets.json, episode text from r7_eps.json ----
R7=json.load(open(HERE+'r7_assets.json'))
R7EPS=json.load(open(HERE+'r7_eps.json'))
assets7={ep:{k:(A+R7[ep][k] if okid(R7[ep].get(k)) else None) for k in ('w','n9','n1')} for ep in R7EPS['order']}
meta7={ep:{'round':R7[ep]['round'],'num':R7[ep].get('num',{})} for ep in R7EPS['order']}
h=h.replace('__R7ASSETS__',j(assets7)).replace('__R7META__',j(meta7)).replace('__R7EPS__',j(R7EPS['eps']))
h=h.replace('__R7INTRO__',''.join('<p'+(' class="mute small"' if i==len(R7EPS['intro'])-1 else '')+'>'+H.escape(p)+'</p>' for i,p in enumerate(R7EPS['intro'])))

# ---- r8: ids from r8_assets.json, episode text from r8_eps.json ----
R8=json.load(open(HERE+'r8_assets.json'))
R8EPS=json.load(open(HERE+'r8_eps.json'))
assets8={ep:{k:(A+R8[ep][k] if okid(R8[ep].get(k)) else None) for k in ('w','n9','n1')} for ep in R8EPS['order']}
meta8={ep:{'round':R8[ep]['round'],'num':R8[ep].get('num',{})} for ep in R8EPS['order']}
h=h.replace('__R8ASSETS__',j(assets8)).replace('__R8META__',j(meta8)).replace('__R8EPS__',j(R8EPS['eps']))
h=h.replace('__R8INTRO__',''.join('<p'+(' class="mute small"' if i==len(R8EPS['intro'])-1 else '')+'>'+H.escape(p)+'</p>' for i,p in enumerate(R8EPS['intro'])))
h=h.replace('__R6ASSETS__',j(assets6)).replace('__R6META__',j(meta6))
h=(h.replace('__R5ASSETS__',j(assets5)).replace('__R5META__',j(meta5)).replace('__R5AUDIO__',j(audio5)))
h=h.replace('__DZDATA__',j(DZ)).replace('__DZIMG__',dzimg)
h=(h.replace('__R4HEAD__','<p>'+H.escape(HEAD4)+'</p>').replace('__R4ASSETS__',j(assets4))
    .replace('__R4TRAILERS__',j(tr4)).replace('__R4SRTS__',j(srts4))
    .replace('__R3HTML__',inner).replace('__R3SCRIPT__',script3))
left=re.findall(r'__[A-Z0-9]+__',h); assert not left,left
open(HERE+'ca_trailers_review.html','w').write(h)
print(len(h.encode()))
