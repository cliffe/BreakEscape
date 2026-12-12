import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca18/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 28 Nov (stills, owner: CA spoilers fine)"}
def build(narrow):
    shots=[]; t=[0.0]
    def add(s):
        s['start_plan']=round(t[0],3); t[0]+=s['duration']; shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":tin,"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    top={"16:9":"top","9:16":"top","1:1":"top"}
    # hook
    hf={"16:9":fr(.5,.5,1),"9:16":fr(1270/1920,.444444,1.125),"1:1":fr(1000/1920,.5,1)}
    m16=[{"x":1378,"y":972,"w":186,"h":68,"color":"#161614","aspects":["16:9"]},{"x":1868,"y":12,"w":44,"h":8,"color":"#000000","aspects":["16:9"]},{"x":1868,"y":20,"w":44,"h":34,"color":"#a89d8c","aspects":["16:9"]}]
    gp("hook",3.60,"t01_ama_hook.trimmed.mkv",9.995,"THE TRAINING ROOM","full",hf,"t01 Ama hook line, bar masked in 9:16, burned caption in 9:16","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":False},
        "masks":m16+[{"x":1000,"y":944,"w":540,"h":20,"color":"#1a1612","aspects":["9:16"]}],
        "lines":[{"start":0.15,"end":2.92,"text":"Attackers rarely pick one\nperson and crack them."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Password guessing at scale","company":"Merrin & Sallow Architects","stripe":S},"duration":5.70})
    sq={"16:9":fr(.5,(186+180)/1080,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)}
    gp("topic",5.70,"t02b_attack_run_narrow.trimmed.mkv",33.00,"THE GUESS LIST","full",sq,"t02b guess list topic frame, list at foot, nothing pressed")
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.0,"join":{"type":"seam"},"text":["You play the attacker"],"spoiler":sp("Attack chapter card, title only")})
    gp("research",4.50,"t02b_attack_run_narrow.trimmed.mkv",13.70,"THE PUBLIC WEBSITE","attack",{"16:9":fr(.5,.481481,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)},"t02b People and Contact pages noted")
    gp("build",3.70,"t02c_roster_narrow.trimmed.mkv",26.10,"THE GUESS LIST","attack",{"16:9":fr(.5,.388889,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)},"t02c staff addresses and website words collected")
    sprayins=[{"src":{"x":692,"y":549,"w":536,"h":90},"from":6.03,"to":7.78,"at":{"1:1":{"x":4,"y":690,"scale":2}}}]
    s=gp("spray",7.78,"t02b_attack_run_narrow.trimmed.mkv",44.27,"THE GUESS LIST","attack",{"16:9":fr(.5,.5,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)},"t02b spray passes, 3 of 5 accounts opened")
    s["insets"]=sprayins
    gp("ama_flip",6.20,"t03_ama_flip.trimmed.mkv",24.76,"YOUR INBOX","full",hf,"t03 Ama turns the story to the defender seat, bar masked in 9:16","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":False},
        "masks":m16+[{"x":1000,"y":896,"w":540,"h":68,"color":"#20201c","aspects":["9:16"]}],
        "lines":[{"start":0.15,"end":2.78,"text":"Now it's your seat, and the\nalerts are arriving,"},{"start":3.0,"end":5.57,"text":"some real, some fakes meant\nto finish the job."}]})
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":2.8,"join":{"type":"seam"},"text":["You defend the firm"],"spoiler":sp("Defend chapter card, title only")})
    if narrow:
        s=gp("alerts",8.0,"t04b_defend_list_narrow.trimmed.mkv",5.83,"YOUR INBOX","defend",{"16:9":fr(.494792,.333333,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)},"t04b alerts list, verdict buttons patched",extra={"masks":[{"x":862,"y":300,"w":445,"h":260,"from":4.57,"color":"#242c48"}]})
        s["insets"]=[{"src":{"x":620,"y":112,"w":230,"h":112},"from":0.2,"to":8.0,"at":{"9:16":{"x":195,"y":70,"scale":3}}},
                     {"src":{"x":622,"y":112,"w":218,"h":112},"from":0.2,"to":8.0,"at":{"1:1":{"x":440,"y":620,"scale":2}}}]
    else:
        gp("alerts",8.0,"t04_defend_list.trimmed.mkv",5.60,"YOUR INBOX","defend",{"16:9":fr(.494792,.333333,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)},"t04 alerts list, verdict buttons patched",extra={"masks":[{"x":832,"y":268,"w":575,"h":205,"from":4.57,"color":"#242c48"}]})
    lf,lin=("t05rb_lorna_question_narrow.trimmed.mkv",10.934) if narrow else ("t05r_lorna_question.trimmed.mkv",11.267)
    gp("lorna",6.60,lf,lin,"THE OFFICE","full",{"16:9":fr(.401042,.555556,2),"9:16":fr(.3125,.527778,1.125),"1:1":fr(.3125,.527778,2)},"Lorna at her desk, bubble on with her question","cut",0,
       {"audio":dlg,"dialogue":True,"caption":{"16:9":False,"9:16":False,"1:1":False},"voPos":top,
        "lines":[{"start":0.15,"end":5.14,"speaker":"Lorna","text":"Kept my old one, changed the season. One less thing to remember. That'll do, won't it?"}]})
    s=gp("lesson",5.40,"t02b_attack_run_narrow.trimmed.mkv",54.00,"THE GUESS LIST","full",{"16:9":fr(.5,.618519,3),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)},"t02b reused-password rows, scroll at the end",extra={"voPos":top})
    s["insets"]=[{"src":{"x":692,"y":716,"w":536,"h":130},"label":"REUSED AT WORK","from":0.33,"to":2.97,"at":{"1:1":{"x":4,"y":240,"scale":2}}},
                 {"src":{"x":692,"y":716,"w":536,"h":130},"label":"USED NOWHERE ELSE","from":2.97,"to":4.20,"at":{"1:1":{"x":4,"y":240,"scale":2}}}]
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Password guessing at scale","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","only_pos":"top","layout":{"1:1":{"mark_y":0.14},"16:9":{"mark_y":0.12}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Free breach checkers","'New sign-in' alerts","Prompts you didn't start"],
      "stages":{"split":6.40},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":10.45})
    for s in shots: s.pop('start_plan',None)
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+dur,3),"text":text,"caption":cap}
        if f: d["file"]=f
        d.update(k); return d
    vo=[v("v1",3.80,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("v12r",9.50,3.504,"Attackers try one password firm-wide.","Attackers try one password\nfirm-wide.",VO+"v12r.mp3"),
        v("v2",15.20,2.400,"First, you play the attacker.","First, you play\nthe attacker.",VO+"v2.mp3"),
        v("v3",18.20,3.792,"Their website gives the staff and the address pattern.","Their website gives the\nstaff and the address\npattern.",VO+"v3.mp3"),
        v("v4",22.70,3.144,"Turn them into a staff list and a word list.","Turn them into a staff list\nand a word list.",VO+"v4.mp3"),
        v("v5",26.40,4.272,"Try one password on every account, so nothing locks.","Try one password on every\naccount, so nothing locks.",VO+"v5.mp3"),
        v("v6",32.45,1.152,"Some of them open.","Some of them open.",VO+"v6.mp3"),
        v("v15",40.38,1.920,"Now defend the firm.","Now defend the firm.",VO+"v15.mp3"),
        v("v16",43.18,3.744,"IT spots it. Then come the lockout alerts.","IT spots it. Then come\nthe lockout alerts.",VO+"v16.mp3"),
        v("v8b",48.05,1.248,"Is this one real?","Is this one real?",VO+"v8b.mp3"),
        v("v17",56.98,4.368,"A different password for every account. None off the website.",False,VO+"v17.mp3",caption=False),
        v("v17a",56.98,2.62,"A different password for every account.","A different password\nfor every account.",None),
        v("v17b",59.78,1.67,"None off the website.","None off the website.",None),
        v("only",63.98,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",69.58,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    for c in vo:
        if c["id"] in("v17",): c["caption"]=False; c["srt"]=False
    base=json.load(open(R+'ca18_trailer_r1.json'))
    mus=dict(base["music"]); mus["length"]=73.43; mus["alternatives"]=[]
    e={"mission":"ca18","id":"ca18_trailer_r2"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca18 trailer, round 2 ("+("narrow file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca18_trailer_r2_narrow.json)"),
       "script":{"heading":"ca18 trailer script r2 (password guessing at scale)","owner_card":"none yet","brief":"See docs/video/scripts/ca18_trailer_script_r2.md and tmp/handover/ca0/ca18_r2_build_HANDOVER.md. Takes t01, t02b, t02c, t03, t04/t04b, t05r/t05rb; Sulafat_v2 VO. Total 73.43 s, no topic trim (CA0)."},
       "fps":30,"length":73.43,"music":mus,"beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
