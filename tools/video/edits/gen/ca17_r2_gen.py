import json,sys,copy
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca17/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
T=0.0
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def win(x0,y0,z,W=1920,H=1080,sw=1920,sh=1080):
    pass
def cxy(x0,y0,w,h): return ((x0+w/2)/1920,(y0+h/2)/1080)
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 28 Nov (stills, owner: CA spoilers fine)"}
def build(narrow):
    shots=[]; t=[0.0]
    def add(s):
        s['start_plan']=round(t[0],3); t[0]+=s['duration']; shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":tin,"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    # hook/format framing
    hf={"16:9":fr(.5,.5,1),"9:16":fr(1373/1920,.462963,1.125),"1:1":fr(1330/1920,.5,1)}
    bar=[{"x":0,"y":850,"w":1920,"h":230,"color":"#000000"},{"x":1871,"y":13,"w":40,"h":7,"color":"#000000"},{"x":1871,"y":20,"w":40,"h":30,"color":"#434d54"}]  # last two: kiosk close X (button x1873-1907, y16-47) over letterbox black and panel grey
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    capall={"16:9":True,"9:16":True,"1:1":True}
    gp("hook",4.91,"t01_nilesh_talk.trimmed.mkv",9.173,"SERVICE DESK","full",hf,"t01 Nilesh welcome sentences 1-2, game bar masked, burned captions","cut",0,{"audio":dlg,"masks":bar,"dialogue":True,"caption_breaks":True,"caption":capall,
      "lines":[{"start":0.21,"end":1.62,"text":"Nilesh, service desk."},{"start":2.54,"end":4.73,"text":"Every rule here\nhas a 'because'."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Acceptable use","company":"Tarrowby Logistics","stripe":S},"duration":5.70})
    gp("room",3.20,"t06_room_end.trimmed.mkv",10.4,"TRAINING ROOM","full",{"16:9":fr(.390625,.675926,2),"9:16":fr(.473958,.555556,1.125),"1:1":fr(.505208,.694444,2)},"t06 depot room, silent, Chidi stands up")
    # topic
    if narrow: topic_src=("t04b_sort_narrow.trimmed.mkv",16.65); tf=fr(.5,.5,2); tf9=fr(.5,.5,1.125)
    else: topic_src=("t04_sort_cards.trimmed.mkv",16.55)
    pw={"x":640,"y":575,"w":470,"h":88,"color":"#f4f6f6"}
    pn={"x":690,"y":590,"w":470,"h":70,"color":"#f4f6f6"}
    pn1={"x":690,"y":575,"w":470,"h":70,"color":"#f4f6f6"}
    cardfr={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,2)}
    top3={"16:9":"top","9:16":"top","1:1":"top"}
    cardfr2=dict(cardfr); cardfr2["16:9"]=fr(.5,.5-21/1080,2); cardfr2["1:1"]=fr(.5,.5-21/1080,2)  # two-line captions: panel 42 px lower so the caption clears the frame top
    def card(id,dur,tin_w,tin_n,chip,patch_w,patch_n,note,extra=None,cf=None,gain=-6):
        f,tin=("t04b_sort_narrow.trimmed.mkv",tin_n) if narrow else ("t04_sort_cards.trimmed.mkv",tin_w)
        m=[patch_n if narrow else patch_w] if (patch_w or patch_n) else None
        e=dict(extra or {})
        if m: e["masks"]=m
        gp(id,dur,f,tin,'"CAN I?" CARDS',"defend",cf or cardfr,note,"cut",gain,e)
    card("topic",4.80,16.55,16.65,0,pw,pn,"S11 USB card, held, bins patched out, nothing pressed")
    gp("format",5.21,"t01_nilesh_talk.trimmed.mkv",14.09,"SERVICE DESK","full",hf,"t01 Nilesh sentence 3, bar masked, burned captions","cut",0,{"audio":dlg,"masks":bar,"dialogue":True,"caption_breaks":True,"caption":capall,
      "lines":[{"start":0.11,"end":2.72,"text":"First the dispatch desk,\nas an outsider,"},{"start":2.72,"end":3.66,"text":"then the week,"},{"start":3.66,"end":5.21,"text":"then the 'can I?' cards."}]})
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.2,"join":{"type":"seam"},"text":["You planted a free converter"],"spoiler":sp("Attack chapter card, title only")})
    # desk
    if narrow:
        gp("desk",7.0,"t08b_dispatch_desk_narrow.trimmed.mkv",3.867,"THE DESK","attack",{"16:9":fr(.5,.5,1),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)},"t08b outsider at the dispatch PC, Customers_all line, Send hover, cut on mouseup (send-up 10.867) before the summary")
    else:
        dk=cxy(412,143,1080,790)[0]
        gp("desk",7.0,"t08_dispatch_desk.trimmed.mkv",3.907,"THE DESK","attack",{"16:9":fr(.5,.5,1),"9:16":fr(dk,.5,.5625),"1:1":fr(dk,.5,1)},"t08 outsider at the dispatch PC, Customers_all line, Send hover, cut on mouseup before the summary","cut")
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":3.0,"join":{"type":"seam"},"text":["You sit at the same desk"],"spoiler":sp("Defend chapter card, title only")})
    s=gp("week",4.10,"t09_week_desk.trimmed.mkv",2.92,"YOUR WEEK","defend",{"16:9":fr(.5,.5,1),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)},"t09 Tuesday selected, call card, five-day strip all Not set; inset of Tuesday's sentence","cut")
    s["insets"]=[{"src":{"x":424,"y":430,"w":404,"h":152},"label":"TUESDAY","from":0.2,"to":4.10,"at":{"16:9":{"x":556,"y":300,"scale":2},"9:16":{"x":136,"y":560,"scale":2},"1:1":{"x":136,"y":300,"scale":2}}}]
    # bins
    f,tin=("t04b_sort_narrow.trimmed.mkv",5.98) if narrow else ("t04_sort_cards.trimmed.mkv",5.97)
    gp("bins",2.10,f,tin,'"CAN I?" CARDS',"defend",cardfr,"S03 PDF card, all three bins in frame, cursor sweeps, nothing pressed")
    card("card_a",2.60,0.55,0.55,0,pw,pn,"S01 football card, bins patched",{"voPos":top3})
    pwb=dict(pw,y=592); 
    card("card_b",3.40,11.7,11.75,0,pwb,pn,"S09 chatbot card, bins patched",{"voPos":top3},cardfr2)
    card("card_c",3.00,22.15,22.35,0,pw,pn1,"S12 holiday laptop card, bins patched; take audio muted (NPC chatter audible at 0:50, owner r3)",{"voPos":top3},cardfr2,-60)
    # inbox
    if narrow:
        TT=6.667; src="t05b_inbox_narrow.trimmed.mkv"
        inf={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
        inc={"16:9":fr(.5,.5,2),"9:16":fr(1114/1920,.5,1.125),"1:1":fr(1114/1920,330/1080,2)}
    else:
        TT=6.633; src="t05_inbox.trimmed.mkv"
        inf={"16:9":fr(.5,370/1080,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}; inc=inf
    gp("inbox_list",4.40,src,round(TT-4.40,3),"INBOX","defend",inf,"inbox six unread rows, nothing opened")
    gp("inbox_card",3.10,src,TT,"INBOX","defend",inc,"inbox Formatmoor card opened, no verb buttons in frame",extra=({"voPos":{"1:1":"top"}} if narrow else None))
    gp("room_end",5.33,"t06_room_end.trimmed.mkv",25.48,"TRAINING ROOM","full",{"16:9":fr(.4,.661111,2),"9:16":fr(.47,.555556,1.125),"1:1":fr(.49,.731481,2)},"t06 Fatima joins Chidi at the machine, speech burned as caption","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":capall,"lines":[{"start":3.83,"end":5.03,"text":"Depot's heaving today."}]})
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Acceptable use","tagline":"Make the calls · Learn where the line sits","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","only_pos":"top","layout":{"1:1":{"mark_y":0.05},"16:9":{"mark_y":0.12}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["'Log in as me'","Passwords on sticky notes","What work monitors"],
      "stages":{"split":6.3},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":9.9})
    for s in shots: s.pop('start_plan',None)
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+dur,3),"text":text,"caption":cap}
        if f: d["file"]=f
        d.update(k); return d
    vo=[v("v1",5.11,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("v1b",10.81,2.136,"A working day at a haulage firm.","A working day\nat a haulage firm.",VO+"v1b.mp3"),
        v("v1c",14.01,3.792,"Acceptable use: the rules for work kit and data.","Acceptable use: the rules\nfor work kit and data.",VO+"v1c.mp3"),
        v("v11",24.02,2.160,"You play the attacker first.","You play the attacker first.",VO+"v11.mp3"),
        v("v12",27.22,4.584,"Someone installed your free app on a work PC. What can it reach?",False,VO+"v12.mp3",caption=False),
        v("v12a",27.22,3.08,"Someone installed your free app on a work PC.","Someone installed your\nfree app on a work PC.",None),
        v("v12b",30.886,0.918,"What can it reach?","What can it reach?",None),
        v("v2",34.22,1.824,"Then you make the calls.","Then you make the calls.",VO+"v2.mp3"),
        v("v13",37.22,3.072,"Set five calls, then see what held.","Set five calls,\nthen see what held.",VO+"v13.mp3"),
        v("v4",43.42,1.584,"Football at lunch.","Football at lunch.",VO+"v4.mp3"),
        v("v6",46.02,2.592,"A complaint into a free chatbot.","A complaint into\na free chatbot.",VO+"v6.mp3"),
        v("v6b",49.42,2.328,"A laptop on holiday abroad.","A laptop on\nholiday abroad.",VO+"v6b.mp3"),
        v("v7",52.42,1.872,"Then six emails to handle.","Then six emails\nto handle.",VO+"v7.mp3"),
        v("v7b",54.54,1.968,"Some want a rule bent.","Some want\na rule bent.",VO+"v7b.mp3"),
        v("v8",56.82,1.656,"What would you do with this one?","What would you do\nwith this one?",VO+"v8.mp3"),
        v("v9",59.92,2.520,"Not sure it's allowed? Ask first.","Not sure it's allowed?\nAsk first.",VO+"v9.mp3"),
        v("only",66.05,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",71.55,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    # v12 caption False placeholder fix
    for c in vo:
        if c["id"]=="v12": c["caption"]=False
    base=json.load(open(R+'ca17_trailer_r1.json'))
    e={"mission":"ca17","id":"ca17_trailer_r3"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca17 trailer, round 3 (16:9"+("" if not narrow else "; narrow file for 9:16 and 1:1")+")" if narrow else "Cyber Aware ca17 trailer, round 3 (16:9; 9:16 and 1:1 render from ca17_trailer_r3_narrow.json)",
       "script":{"heading":"ca17 trailer script r7 (Acceptable use)","owner_card":"none yet","brief":"See docs/video/scripts/ca17_trailer_script_r7.md, docs/video/takes_ca17.md (r7 fold-in) and tmp/handover/ca0/ca17_edit_HANDOVER.md. Takes t01, t04/t04b, t05, t06, t08, t09; Sulafat_v2 VO. Total 74.95 s."},
       "fps":30,"length":74.95,
       "music":{"track":"PeaceFolk/Gently Decaying.mp3","analysis":"gently_decaying_75.json","start":74.492,"length":74.95,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
