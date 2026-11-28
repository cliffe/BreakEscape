import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca08/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 28 Nov (stills, owner: CA spoilers fine)"}
def mk(x,y,w,h,color,fr_=None,to=None):
    m={"x":x,"y":y,"w":w,"h":h,"color":color}
    if fr_ is not None: m["from"]=fr_
    if to is not None: m["to"]=to
    return m
PANEL='#131e29'
def build(narrow):
    shots=[]
    def add(s): shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":tin,"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    capall={"16:9":True,"9:16":True,"1:1":True}
    # kiosk close X over letterbox black and panel grey (16:9 only; narrow windows exclude it)
    xpatch=[mk(1871,13,40,7,"#000000"),mk(1871,20,40,30,"#434d54")]
    # hook
    hf={"16:9":fr(.5,.5,1),"9:16":fr(.708333,.472222,1.125),"1:1":fr(.692708,.5,1)}
    if narrow: hm=[mk(790,892,1130,168,"#171919")]
    else: hm=[mk(0,892,1920,168,"#171919")]+xpatch
    gp("hook",2.80,"t01_niamh_hook.trimmed.mkv",3.12,"SERVICE DESK","full",hf,"t01 Niamh sentence 1, game bar masked, burned caption","cut",0,
       {"audio":dlg,"masks":hm,"dialogue":True,"caption_breaks":True,"caption":capall,"lines":[{"start":0.0,"end":2.75,"text":"Half the floor was locked\nout of a system earlier."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"After the click","company":"Quayholt Insurance","stripe":S},"duration":6.493})
    # hour shots
    T="t02_first_hour.trimmed.mkv"
    hf16={"16:9":fr(.5,.5,1),"9:16":fr(.53125,.5,.5625),"1:1":fr(.5,.5,1)}
    def ins(src,fr_,to,at16=None,at916=None,at11=None):
        a={}
        if at16 and not narrow: a["16:9"]=at16
        if narrow:
            if at916: a["9:16"]=at916
            if at11: a["1:1"]=at11
        return {"src":src,"from":fr_,"to":to,"at":a}
    def xp(*boxes):  # narrow only
        return [] if not narrow else list(boxes)
    W=620 if not narrow else 540
    s=gp("topic",5.239,T,3.59,"THE FIRST HOUR","full",hf16,"t02 first hour panel at 14:52, nothing pressed")
    s["insets"]=[ins({"x":646,"y":362,"w":W,"h":110},0.2,5.239,{"x":340,"y":500,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":500,"scale":2})]
    if narrow: s["masks"]=[mk(1240,222,38,38,PANEL)]
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.929,"join":{"type":"seam"},"text":["You're in Hana's account"],"spoiler":sp("Attack chapter card, title only")})
    s=gp("hour_a",3.929,T,9.215,"THE FIRST HOUR","attack",hf16,"t02 read click at 1.965, clock 14:57")
    s["insets"]=[ins({"x":646,"y":332,"w":W,"h":150},2.0,3.929,{"x":340,"y":490,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":490,"scale":2})]
    if narrow: s["masks"]=[mk(1240,222,38,38,PANEL,0,1.985),mk(1240,192,38,38,PANEL,1.985,3.929)]
    s=gp("hour_b",4.584,T,14.13,"THE FIRST HOUR","attack",hf16,"t02 mailbox rule and reply clicks, clock 15:12")
    s["insets"]=[ins({"x":720,"y":478,"w":540,"h":70},1.31,2.62,{"x":420,"y":36,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":36,"scale":2}),
                 ins({"x":720,"y":478,"w":540,"h":162},2.62,4.584,{"x":420,"y":36,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":36,"scale":2})]
    if narrow: s["masks"]=[mk(1240,192,38,38,PANEL,0,1.34),mk(1225,159,53,39,PANEL,1.34,4.584)]
    s=gp("hour_c",4.584,T,19.18,"THE FIRST HOUR","attack",hf16,"t02 copy folder click, clock 15:32")
    s["insets"]=[ins({"x":646,"y":196,"w":540,"h":192},1.5,3.0,{"x":420,"y":400,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":400,"scale":2}),
                 ins({"x":646,"y":602,"w":540,"h":112},3.0,4.584,{"x":420,"y":420,"scale":2},{"x":0,"y":140,"scale":2},{"x":0,"y":420,"scale":2})]
    if narrow: s["masks"]=[mk(1225,159,53,39,PANEL)]
    lf={"16:9":fr(.5,.5102,2),"9:16":fr(.53125,.5,.5625),"1:1":fr(.5,.5,1)}
    s=gp("landed",4.584,T,27.72,"THE FIRST HOUR","attack",lf,"t02 end panel, counters, buttons and X patched")
    s["masks"]=[mk(648,668,622,56,"#1d2e3d"),mk(1240,344,38,39,PANEL)]
    if narrow: s["insets"]=[ins({"x":646,"y":395,"w":540,"h":42},0.2,4.584,None,{"x":0,"y":140,"scale":2},{"x":0,"y":40,"scale":2})]
    # anjali
    af={"16:9":fr(.5,.5,1),"9:16":fr(.53125,.472222,1.125),"1:1":fr(.53125,.5,1)}
    am=[mk(0,789,1920,271,"#171919")]
    if not narrow: am+=xpatch
    gp("anjali_inside",9.824,"t06_anjali_inside.trimmed.mkv",18.29,"TRAINING ROOM","full",af,"t06 Anjali person-chat, bar and Skip under opaque band, line burned as three cues","cut",0,
       {"audio":dlg,"masks":am,"dialogue":True,"caption_breaks":True,"caption":capall,"lines":[
        {"start":0.20,"end":1.75,"text":"To whoever's inside,"},
        {"start":1.75,"end":5.34,"text":"a trusted account is one\nits own colleagues\nwon't question,"},
        {"start":5.34,"end":9.50,"text":"and the quiet between\nthe click and the report\nis when they spend it."}]})
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":3.274,"join":{"type":"seam"},"text":["You are Ayaan"],"spoiler":sp("Defend chapter card, title only")})
    # triage
    if narrow:
        lst=("t04b_inbox_narrow.trimmed.mkv",2.2); lfr={"16:9":fr(.510417,.412037,2),"9:16":fr(.453125,.555556,1.125),"1:1":fr(.442708,.403704,2)}
        crd=("t04d_settlement_narrow.trimmed.mkv",5.35); cfr={"16:9":fr(.578125,.324074,3),"9:16":fr(.453125,.555556,1.125),"1:1":fr(.552,.407,2)}
        cm=[mk(1112,379,188,22,"#242c48"),mk(862,403,446,482,"#242c48")]
    else:
        lst=("t04_ayaan_inbox.trimmed.mkv",1.80); lfr={"16:9":fr(.510417,.412037,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)}
        crd=("t04c_settlement.trimmed.mkv",5.32); cfr={"16:9":fr(.578125,.324074,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)}
        cm=[mk(1081,374,319,24,"#242c48"),mk(830,398,570,162,"#242c48")]
    s=gp("triage_list",3.929,lst[0],lst[1],"AYAAN'S INBOX","defend",lfr,"t04 six inbox rows, nothing opened")
    if narrow: s["masks"]=[mk(606,114,394,34,"#151c35")]
    s=gp("triage_card",4.584,crd[0],crd[1],"AYAAN'S INBOX","defend",cfr,"t04c settlement email opened; body after first sentence and verdict cards patched, nothing pressed")
    s["masks"]=cm+([mk(606,114,394,34,"#151c35")] if narrow else [])
    # office, lesson
    off={"16:9":fr(.458333,.462963,2),"9:16":fr(.390625,.537037,1.125),"1:1":fr(.348958,.472222,2)}
    gp("office",4.584,"t05_machine_out.trimmed.mkv",7.116,"TRAINING ROOM","full",off,"t05 Darren walks to Anjali, bubble is the caption","cut",0,
       {"audio":dlg,"dialogue":True,"caption":{"16:9":False,"9:16":False,"1:1":False},"lines":[{"start":0.88,"end":4.37,"text":"My screen's locked me out and a shared folder won't open."}]})
    lsf={"16:9":fr(.396875,.37037,2),"9:16":fr(.40625,.5,.5625),"1:1":fr(.40625,.5,1)}
    s=gp("lesson",2.62,"t05_machine_out.trimmed.mkv",17.316,"TRAINING ROOM","full",lsf,"t05 Darren seated, Anjali's bubble; in-point 0.084 s early so the take's last frame is not frozen")
    if narrow: s["insets"]=[ins({"x":790,"y":135,"w":455,"h":135},0,1.65,None,{"x":85,"y":140,"scale":2},{"x":85,"y":10,"scale":2})]
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"After the click","tagline":"Play the attack · Learn to stop it","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Leave the device as it is","Reporting your own slip"],
      "stages":{"split":6.05},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":9.65})
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+dur,3),"text":text,"caption":cap,"file":f}
        d.update(k); return d
    vo=[v("v1",3.00,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("t1",9.49,3.768,"One fake sign-in page hands a stranger her account.","One fake sign-in page\nhands a stranger\nher account.",VO+"t1.mp3"),
        v("v2",14.73,2.400,"First, you play the attacker.","First, you play\nthe attacker.",VO+"v2.mp3"),
        v("n1",18.66,2.448,"She's in a meeting. Read her mail.","She's in a meeting.\nRead her mail.",VO+"n1.mp3"),
        v("n2",22.59,3.240,"Hide the replies. Swap the bank details.","Hide the replies.\nSwap the bank details.",VO+"n2.mp3"),
        v("n3",27.17,2.928,"Copy the claims folder. She sees nothing.","Copy the claims folder.\nShe sees nothing.",VO+"n3.mp3"),
        v("n4",31.76,1.800,"And nobody rang IT.","And nobody rang IT.",VO+"n4.mp3"),
        v("n5",46.17,1.296,"Ayaan clicked it too.","Ayaan clicked it too.",VO+"n5.mp3"),
        v("v8",49.44,2.472,"Six things turn up in his inbox.","Six things turn up\nin his inbox.",VO+"v8.mp3"),
        v("v10",53.67,3.168,"Which ones say someone else is using his account?","Which ones say someone\nelse is using his account?",VO+"v10.mp3"),
        v("n6",62.54,1.464,"Report it straight away.","Report it straight away.",VO+"n6.mp3"),
        v("only",65.96,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",71.21,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca08_trailer_r1.json'))
    e={"mission":"ca08","id":"ca08_trailer_r2"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca08 trailer, round 2 ("+("narrow file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca08_trailer_r2_narrow.json)"),
       "script":{"heading":"ca08 trailer script r6 (After the click)","owner_card":"none yet","brief":"See docs/video/scripts/ca08_trailer_script_r6.md, docs/video/takes_ca08.md and tmp/handover/ca0/ca08_edit_HANDOVER.md. Takes t01, t02_first_hour, t04/t04b/t04c/t04d, t05, t06; Sulafat_v2 VO. Total 74.61 s."},
       "fps":30,"length":74.61,
       "music":{"track":"PeaceFolk/Gently Decaying Again.mp3","analysis":"gently_decaying_again_75.json","start":41.31,"length":74.61,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
