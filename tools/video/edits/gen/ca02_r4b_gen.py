import json, math
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
V='/home/cliffe/video-takes-local/ca02/vo/Sulafat_v2/trim/'
S='#6b4c9a'
B=0.6592
def bt(n): return round(n*B,4)
def fr(cx,cy,z): return {"cx":round(cx/1920,6),"cy":round(cy/1080,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r4b (framing fixes on r4), built 30 Nov, windows pinned from 30 fps frame-diff decodes"}
def mk(x,y,w,h,color,**k):
    m={"x":x,"y":y,"w":w,"h":h,"color":color}; m.update(k); return m
def mr(x0,y0,x1,y1,color,**k): return mk(x0,y0,x1-x0,y1-y0,color,**k)

def build(narrow):
    shots=[]
    def add(s): shots.append(s)
    def gp(id,beats,file,tin,chip,seat,framing,note,gain=-60,extra=None):
        dur=bt(beats)
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":math.ceil((tin+dur)*1000-1e-6)/1000},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    T2="t02n_attack_run_narrow.trimmed.mkv" if narrow else "t02_attack_run.trimmed.mkv"
    T10="t10n_inbox_narrow.trimmed.mkv" if narrow else "t10_inbox.trimmed.mkv"
    # Chidi room crop, centred on his PC (590, 630 source)
    room={"16:9":fr(650,660,3),"9:16":fr(590,558,1.125),"1:1":fr(590,630,2)}
    nocap={"16:9":False,"9:16":False,"1:1":False}
    gp("hook",5,"t07r_chidi_prompt.trimmed.mkv",6.10,"TARROWBY LOGISTICS","full",room,"t07r Chidi seated at his PC, bubble hidden (bubble-state-check), first bark audio-start 6.359",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":nocap,
        "lines":[{"start":0.40,"end":2.60,"text":"Got a CV in\nfor the driver job."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"CV lures","company":"Tarrowby Logistics","stripe":S},"duration":bt(9)})
    # define: the list, nothing selected
    if narrow:
        df={"16:9":fr(800,360,2),"9:16":fr(790,420,1.6875),"1:1":fr(880,374,2)}
        gp("define",11,T10,6.50,"CV LURES","full",df,"t10n list section: seven unread applications, nothing selected, no tally (take 5.43 to 16.03)")
    else:
        df={"16:9":fr(960,360,2),"9:16":fr(820,480,1.125),"1:1":fr(730,374,2)}
        gp("define",11,T10,6.50,"CV LURES","full",df,"t10 list section: seven unread applications, nothing selected, no tally (take 5.30 to 15.77)")
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":bt(5),"join":{"type":"seam"},"text":["You play the attacker"],"spoiler":sp("Attack chapter card, title only")})
    rs=12.01 if narrow else 11.82
    rf={"16:9":fr(850,420,2),"9:16":fr(960,558,1.125),"1:1":fr(960,400,2)}
    gp("research",7,T2,rs,"THEIR CAREERS PAGE","attack",rf,"t02 careers page, vacancy noted about 2.85 s in (take mark 14.663)")
    # build
    bf_a={"16:9":fr(960,374,2),"9:16":fr(960,480,1.125),"1:1":fr(960,416,2)}
    bf_b={"16:9":fr(960,521,2),"9:16":fr(960,480,1.125),"1:1":fr(960,589,2)}
    PB="#161c2f"; FF="#151c35"  # FF: frame fill beside the panel, sampled from the takes
    if narrow:
        bm=[mr(722,98,1196,162,PB),mr(725,328,795,346,PB),mr(716,716,1204,880,PB),mr(1204,58,1232,112,PB)]
        ba,bb=27.00,33.59
    else:
        bm=[mr(528,96,1396,120,PB),mr(525,262,600,281,PB)]
        ba,bb=27.03,33.62
    s=gp("build_a",10,T2,ba,"YOUR JOB APPLICATION","attack",bf_a,"t02 application being written; To Fatima Begum on screen; role fills about 0.4 s in, manager about 4.0 s")
    s["masks"]=bm
    s=gp("build_b",4,T2,bb,"THE ATTACHMENT","attack",bf_b,"t02 lower framing of the same form: Attach field takes CV (Word document)")
    s["masks"]=bm
    # lands
    lf={"16:9":fr(960,330,2),"9:16":fr(960,480,1.125),"1:1":fr(954,330,2)}
    if narrow:
        lm=[mr(724,66,1194,88,PB),mr(726,104,746,182,PB),mr(724,218,1194,256,PB),mr(728,266,816,324,PB),
            mk(696,64,16,26,FF,aspects=["1:1"]),mk(1208,60,18,56,FF,aspects=["1:1"])]
        la=37.33
    else:
        lm=[mr(524,66,1396,88,PB),mr(524,104,546,180,PB),mr(524,192,1396,214,PB),mr(526,224,614,282,PB),
            mk(496,64,16,26,FF,aspects=["16:9"]),mk(1408,64,16,26,FF,aspects=["16:9"])]
        la=37.43
    s=gp("lands",6,T2,la,"ONE MORE STEP, FROM HER","attack",lf,"t02 result panel up 0.10 s in, 3.86 s visible; header, reply line, Done and ticks masked")
    s["masks"]=lm
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":bt(5),"join":{"type":"seam"},"text":["Now you're the recruiter"],"spoiler":sp("Defend chapter card, title only")})
    # inbox shots. Panel colour #242c48, button colour #556b8b
    PC="#242c48"; BC="#556b8b"
    if narrow:
        x0,x1=862,1300
        hm=[mr(x0,220,x1,284,PC),mr(x0,351,x1,397,PC),mr(x0,471,x1,522,PC)]
        hint=[mr(876,597,997,682,BC),mr(1022,597,1143,682,BC),mr(1168,597,1289,682,BC)]
        it_in,ch_in,la_in,lb_in=16.90,24.10,34.85,40.20
        itf={"16:9":fr(1116,442,3),"9:16":fr(1100,600,1.125),"1:1":fr(1100,516,2)}
        chf={"16:9":fr(1116,522,3),"9:16":fr(1100,600,1.125),"1:1":fr(1100,636,2)}
        laf={"16:9":fr(1116,325,3),"9:16":fr(1100,600,1.125),"1:1":fr(1085,400,2)}
    else:
        x0,x1=830,1398
        hm=[mr(x0,220,x1,284,PC),mr(x0,351,x1,397,PC),mr(x0,471,x1,522,PC)]
        hint=[mr(845,597,1008,662,BC),mr(1035,597,1198,662,BC),mr(1225,597,1388,662,BC)]
        it_in,ch_in,la_in,lb_in=16.60,23.90,34.55,39.90
        itf={"16:9":fr(1116,442,3),"9:16":fr(1100,600,1.125),"1:1":fr(1100,516,2)}
        chf={"16:9":fr(1116,522,3),"9:16":fr(1100,600,1.125),"1:1":fr(1100,636,2)}
        laf={"16:9":fr(1116,325,3),"9:16":fr(1100,600,1.125),"1:1":fr(1085,400,2)}
    s=gp("item",9,T10,it_in,"A JOB APPLICATION ARRIVES","defend",itf,"t10 Jordan Kerr's Job application: label and the two-sentence ask; header lines, greeting and sign-off masked; verdict row hidden"); s["masks"]=hm
    s=gp("choice",5,T10,ch_in,"WHAT WOULD YOU DO?","defend",chf,"t10 choice section: same ask with Trust, Report, Delete; hint text under the buttons masked; nothing pressed; no caption"); s["masks"]=hm+hint
    gp("chidi_end",10,"t07r_chidi_prompt.trimmed.mkv",11.594,"TARROWBY LOGISTICS","full",room,"t07r Chidi seated at his PC, bubble hidden, second bark audio-start 11.724",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":nocap,
        "lines":[{"start":0.10,"end":1.95,"text":"Microsoft's blocked it."},{"start":2.10,"end":4.80,"text":"He's sent steps\nto get round it."},{"start":4.90,"end":6.25,"text":"Do I?"}]})
    gp("lesson_a",5,T10,la_in,"A REAL CV","defend",laf,"t10 Darius Petrauskas's genuine Word CV, an ordinary application with no ask (real_word section)")
    s=gp("lesson_b",8,T10,lb_in,"THE EXTRA STEP","defend",itf,"t10 trap section: Jordan Kerr's email again, frames the item shot did not use"); s["masks"]=hm
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"CV lures","wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],
      "alsoInside":["Password-protected zips","Fake sign-in links","Researching the recruiter"],
      "stages":{"split":6.10},"tagline":"Play the attack\nLearn to stop it","cta":"Learn on Hacktivity.co.uk","hacktivity":"Hacktivity",
      "timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0},
      "layout":{"1:1":{"mark_y":0.08}}},"duration":bt(14)})
    D={"v1":5.112,"v20":4.608,"v2":2.400,"v3":4.056,"v23":1.416,"v22":4.320,"v5":2.928,"v24":2.160,"v25":3.480,"v26a":2.328,"v26b":2.928,"v30":4.416,"v31":2.832}
    def v(id,start,text,cap,f=None,**k):
        d={"id":id,"start":start,"end":round(start+D[id],3),"text":text,"caption":cap,"file":V+(f or id+".mp3")}; d.update(k); return d
    vo=[v("v1",3.40,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.","v1_ca16.mp3"),
        v("v20",9.43,"CV lures: a job application built to break into your firm.","CV lures: a job application\nbuilt to break into\nyour firm."),
        v("v2",16.68,"First, you play the attacker.","First, you play\nthe attacker."),
        v("v3",19.98,"Their careers page names the job and the manager.","Their careers page names\nthe job and the manager."),
        v("v23",24.59,"Apply for that job.","Apply for that job."),
        v("v22",27.37,"Attach a CV. One step from her runs hidden code.","Attach a CV. One step\nfrom her runs hidden code."),
        v("v5",33.82,"Email it to Fatima, the recruiter.","Email it to Fatima,\nthe recruiter."),
        v("v24",37.77,"Now you're the recruiter.","Now you're the recruiter."),
        v("v25",41.07,"Locked for privacy, it says. One more step.","Locked for privacy, it says.\nOne more step."),
        v("v26a",56.79,"A real CV just opens.","A real CV just opens."),
        v("v26b",60.09,"An extra step is the trap. Report it.","An extra step is the trap.\nReport it."),
        v("v30",66.26,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",onCard="hide"),
        v("v31",71.36,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",onCard="hide")]
    base=json.load(open(R+'ca02_trailer_r1.json'))
    L=round(sum(s['duration'] for s in shots),4)
    m=dict(base['music']); m.update({"length":L,"alternatives":[]})
    return {"mission":"ca02","id":"ca02_trailer_r4b"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca02 trailer, round 4b ("+("narrow take files for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca02_trailer_r4b_narrow.json)"),
       "script":{"heading":"ca02 trailer script r4 (CV lures)","owner_card":"none yet","brief":"See docs/video/scripts/ca02_trailer_script_r4.md and tmp/handover/ca0/ca02_r4_HANDOVER.md. Takes t02/t02n (retaken), t07r, t10/t10n; Sulafat_v2 VO; 113 beats x 0.6592 s. Close split 6.10 and v31 at 71.36 (v31 measured 2.832 s over its 2.73 gate; CA0 ruling)."},
       "fps":30,"length":L,"music":m,"beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],e['length'])
