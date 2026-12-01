import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
V9='/home/cliffe/video-takes-local/ca09/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#3b5b8c'
P=0.6592
def fr(px,py,z): return {"cx":round(px/1920,6),"cy":round(py/1080,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r2, built r2 (no scores, tallies or debrief)"}
# cut grid: hook 5.0 then beats of 0.6592
BEATS=[("open",9),("topic",9),("red_card",6),("research",6),("build",9),("lands",9),("flip",5),("blue_card",4),("list",5),("card",10),("chidi",11),("rows",7),("close",16)]
D={}; T={"hook":0.0}; acc=0
D["hook"]=5.0; T["end_hook"]=5.0
prev=5.0
for n,b in BEATS:
    acc+=b; t=round(5.0+acc*P,3) if n!="close" else 74.875
    D[n]=round(t-prev,3); T[n]=prev; prev=t
LEN=74.875
assert abs(sum(D.values())-LEN)<1e-6, sum(D.values())
ST=dict(T)  # shot start times (edit clock)
def build(narrow):
    shots=[]
    def gp(id,file,tin,chip,seat,framing,note,gain=-6,join='cut',extra=None):
        d=D[id] if id!="hook" else 5.0
        s={"id":id,"type":"gameplay","duration":d,"join":{"type":join},"source":{"file":file,"in":round(tin,3),"out":round(tin+d,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"framing":framing}
        s["seat"]={"seat":seat,"chip":chip,"stripe":S} if chip else {"seat":seat}
        if extra: s.update(extra)
        shots.append(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    capall={"16:9":True,"9:16":True,"1:1":True}
    off=0.3 if narrow else 0.0  # t02b runs 0.3 s behind t02 (pinned on frames)
    T02="t02b_attack_run_narrow.trimmed.mkv" if narrow else "t02_attack_run.trimmed.mkv"
    # ---- hook (t01, bar masked, burned caption)
    hf={"16:9":fr(960,540,1),"9:16":fr(1320,540,1.125),"1:1":fr(1320,540,1)}
    gp("hook","t01_nilesh_hook.trimmed.mkv",12.10,None,"full",hf,"t01 Nilesh sentences 2 and 3, dialogue bar masked, caption burned in",0,'cut',
       {"audio":{**dlg,"post":0.3},"masks":[{"x":0,"y":892,"w":1920,"h":168,"color":"#191a1d"}],"dialogue":True,"caption_breaks":True,"caption":capall,
        "lines":[{"start":0.19,"end":2.27,"text":"Most passwords\naren't cracked."},{"start":2.51,"end":5.0,"text":"They're guessed, reused\nor handed over."}]})
    shots.append({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Passwords","company":"Tarrowby Logistics","stripe":S},"duration":D["open"]})
    # ---- topic: guess list, every row waiting (framed on the reuse row)
    if narrow: gf={"16:9":fr(960,540,2),"9:16":fr(960,540,1.125),"1:1":fr(960,509,2)}
    else: gf={"16:9":fr(960,532,2),"9:16":fr(960,540,1.125),"1:1":fr(960,532,2)}
    gp("topic",T02,30.07+off,"PASSWORD GUESSER","attack",gf,"t02 guess list, every row waiting, nothing pressed")
    shots.append({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":D["red_card"],"join":{"type":"seam"},"text":["Get into Colin's\nwork account."],"spoiler":sp("Attack chapter card, title only")})
    # ---- research: Colin's posts (same browser layout in t02 and t02b; t02b offset +0.3 confirmed on frames)
    if narrow: rf={"16:9":fr(916,650,2),"9:16":fr(726,540,1.125),"1:1":fr(726,670,2)}
    else: rf={"16:9":fr(916,650,2),"9:16":fr(726,540,1.125),"1:1":fr(726,670,2)}
    gp("research",T02,17.03+off,"OPEN-SOURCE RESEARCH","attack",rf,"t02 Colin's Friendface posts, team and dog posts noted")
    gp("build",T02,36.10+off,"PASSWORD GUESSER","attack",gf,"t02 three guesses turn to did not work")
    s=gp("lands",T02,42.03+off,"PASSWORD GUESSER","attack",gf,"t02 reuse row turns red, one breach opened the work account")
    s["voPos"]={"1:1":"top"}  # 1:1 only: burned caption in the top band so it clears the red result box (v5/v6); 16:9 and 9:16 unchanged
    if narrow: pass  # CA0: no inset in the narrow edit (same 2x as the main view, red row would show twice)
    else:
        s["insets"]=[{"src":{"x":668,"y":689,"w":584,"h":97},"from":1.6,"to":D["lands"],"label":"REUSED PASSWORD","at":{"16:9":{"x":84,"y":60,"scale":3}}}]
    # ---- flip (attacker seat to defender seat), no mask
    ff={"16:9":fr(960,430,2),"9:16":fr(870,540,1.125),"1:1":fr(870,440,2)}
    gp("flip",T02,49.70+off,"YOUR PHONE","defend",ff,"t02 flip panel: Now it's your phone, the 02:40 sign-in card",-6,'flip')
    shots.append({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":D["blue_card"],"join":{"type":"seam"},"text":["Lock your own account down"],"spoiler":sp("Defend chapter card, title only")})
    # ---- list (t06 wide in both edits) and card (t06 wide / t06b narrow)
    lf={"16:9":fr(980,400,2),"9:16":fr(660,450,1.6875),"1:1":fr(775,400,2)}
    gp("list","t06_push_unstarted.trimmed.mkv",11.50,"SIGN-IN PROMPTS","defend",lf,"t06 inbox list, the 02:40 row hovered and focused, nothing pressed")
    if narrow:
        cf={"16:9":fr(1032,310,3),"9:16":fr(970,502,1.125),"1:1":fr(970,420,2)}
        gp("card","t06b_push_unstarted_narrow.trimmed.mkv",16.733,"SIGN-IN PROMPTS","defend",cf,"t06b the 02:40 sign-in card (Are you trying to sign in?), verdicts hidden by the take")
    else:
        cf={"16:9":fr(1032,310,3),"9:16":fr(970,502,1.125),"1:1":fr(970,420,2)}
        gp("card","t06_push_unstarted.trimmed.mkv",16.00,"SIGN-IN PROMPTS","defend",cf,"t06 the 02:40 sign-in card (Are you trying to sign in?), verdicts hidden by the take")
    # ---- chidi (burned two-cue caption)
    chf={"16:9":fr(580,540,2),"9:16":fr(610,600,1.125),"1:1":fr(610,670,2)}
    gp("chidi","t05_chidi_note.trimmed.mkv",10.12,"THE DEPOT","full",chf,"t05 Chidi at his desk, bubble pages, caption burned in two cues",0,'cut',
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":capall,
        "lines":[{"start":0.54,"end":4.48,"text":"Right, sorted. New one's\non a sticky note on my"},{"start":4.48,"end":6.95,"text":"screen so I don't forget it.\nOwt I should flag?"}]})
    # ---- rows (t04 wide)
    rwf={"16:9":fr(980,400,2),"9:16":fr(660,450,1.6875),"1:1":fr(775,400,2)}
    gp("rows","t04_defend_list.trimmed.mkv",11.90,"SIGN-IN PROMPTS","defend",rwf,"t04 hover passes the question rows 5 to 8, count cropped")
    shots.append({"preset":"ca-close","id":"close","join":{"type":"seam"},"duration":D["close"],"ca":{
        "name":"Passwords","cta":"Learn on Hacktivity.co.uk","wordmark":["HACKTIVITY","CYBER AWARE"],"layout":{"1:1":{"mark_y":0.14}},
        "only":["The only security awareness","training where you play","the attacker first."],"only_pos":"top",
        "alsoInside":["Passkeys beat passwords","Fake IT messages","Three random words"],
        "timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0},"stages":{"split":6.33}}})
    def v(id,start,text,cap,f,**k):
        import subprocess
        dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
        d={"id":id,"start":round(start,3),"end":round(start+dur,3),"text":text,"caption":cap,"file":f}; d.update(k); return d
    c=lambda n: round(ST[n]+0.2,3)
    vo=[v("v1",5.40,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V9+"v1.mp3"),
        v("t1",c("topic"),"A password reused elsewhere is a free way in.","A password reused elsewhere\nis a free way in.",V9+"t1.mp3"),
        v("t2",c("red_card"),"Get into Colin's work account.","Get into Colin's\nwork account.",V9+"t2.mp3",onCard="hide"),
        v("v3",c("research"),"His own posts hand you the guesses.","His own posts hand you\nthe guesses.",V9+"v3.mp3"),
        v("v4",c("build"),"Turn his team, his dog and the company's founding year into guesses.","Turn his team, his dog\nand the company's founding\nyear into guesses.",V9+"v4.mp3"),
        v("v5",c("lands"),"His angling forum was breached.","His angling forum\nwas breached.",V9+"v5.mp3"),
        v("v6",round(ST["lands"]+0.2+1.992+0.31,3),"The same password opens his work account.","The same password opens\nhis work account.",V9+"v6.mp3"),
        v("f1r",round(ST["flip"]+0.1,3),"Now it's yours.","Now it's yours.",V9+"f1r.mp3"),
        v("v9",c("list"),"Did you start this sign-in?","Did you start this sign-in?",V9+"v9.mp3"),
        v("n5",c("card"),"A prompt you didn't start means someone has your password.","A prompt you didn't start\nmeans someone has\nyour password.",V9+"n5.mp3"),
        v("v10",c("rows"),"One password per account, kept in a manager.","One password per account,\nkept in a manager.",V9+"v10.mp3"),
        v("only",round(ST["close"]+1.0,3),"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",round(ST["close"]+6.63,3),"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca09_trailer_r1.json'))
    return {"mission":"ca09","id":"ca09_trailer_r2"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca09 trailer, round 2 ("+("narrow take file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca09_trailer_r2_narrow.json)"),
       "script":{"heading":"ca09 trailer script r2 (Passwords)","owner_card":"none yet","brief":"See docs/video/scripts/ca09_trailer_script_r2.md and tmp/handover/ca0/ca09_r2_build_HANDOVER.md. Takes t01, t02/t02b, t04, t05, t06 (list, 16:9 card; 9:16 and 1:1 list) and t06b (9:16 and 1:1 card); Sulafat_v2 VO with f1r. Total 74.875 s."},
       "fps":30,"length":LEN,
       "music":{"track":"PeaceFolk/Quietly Cinematic.mp3","analysis":"quietly_cinematic_75.json","start":1.088,"length":LEN,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":{"bpm":91.02,"period":0.6592,"offset":0.3856},"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
