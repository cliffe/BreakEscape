"""ca03 trailer r3 generator (t02_call re-taken with avatar, no message_sent blip; gp in-points re-keyed). Run: python3 tools/video/edits/gen/ca03_r2_gen.py
Spec: docs/video/scripts/ca03_trailer_script_r7.md; takes: docs/video/takes_ca03.md. Beat 0.6815, hook 4.10, total 74.98 s."""
import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca03/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
OUT={"16:9":(1920,1080),"9:16":(1080,1920),"1:1":(1080,1080)}
def win(a,x0,y0,s):
    """framing for a take window starting x0,y0 at whole output scale s"""
    W,H=OUT[a]; w,h=W/s,H/s
    z=s if a!="9:16" else s*0.5625
    return {"cx":round((x0+w/2)/1920,6),"cy":round((y0+h/2)/1080,6),"zoom":round(z,6)}
def F(d): return {a:win(a,*v) for a,v in d.items()}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 28 Nov (stills, owner: CA spoilers fine)"}
BAR='#18191a'
def build(narrow):
    shots=[]
    def gp(id,dur,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":round(tin,3),"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        shots.append(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    xmask=[{"x":1872,"y":10,"w":38,"h":10,"color":"#000000"},{"x":1872,"y":20,"w":38,"h":26,"color":"#5e646f"}]  # t01/t06 close-X (x1877-1903 y17-43)
    # hook: whole bar masked, sentence 1 burned
    gp("hook",4.10,"t01_niamh_hook.trimmed.mkv",3.10,"OFFICE","full",
       F({"16:9":(0,0,1),"9:16":(1090,0,2),"1:1":(792,0,1)}),"t01 Niamh sentence 1, whole bar and Skip masked, burned caption","cut",0,
       {"audio":dlg,"masks":[{"x":0,"y":895,"w":1920,"h":185,"color":BAR}]+xmask,"dialogue":True,"caption_breaks":True,"caption":{"16:9":True,"9:16":True,"1:1":True},
        "lines":[{"start":0.15,"end":4.05,"text":"Helpdesk's had a run of odd\nreset calls lately."}]})
    shots.append({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Help desk resets","company":"Quayholt Insurance","stripe":S},"duration":6.13})
    # queue shots
    TF="t04b_queue_narrow.trimmed.mkv" if narrow else "t04_service_queue.trimmed.mkv"
    c1=13.26 if narrow else 13.23; c2=21.61 if narrow else 21.55; lst=8.0
    btn=[{"x":870,"y":582,"w":360,"h":258,"color":"#242c48"}]
    if narrow:
        tf=F({"9:16":(870,200,3),"1:1":(870,225,3)}); lsf=F({"9:16":(672,190,3),"1:1":(672,190,2)})
        tm=btn
    else:
        tf=F({"16:9":(811,165,3)}); lsf=F({"16:9":(480,165,2)}); tm=None
    ex=lambda: ({"masks":tm} if tm else {})
    gp("topic",5.46,TF,c1,"SERVICE DESK","defend",tf,"t04 first Gordon card held, no buttons, tally out",'cut',-6,ex())
    shots.append({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.40,"join":{"type":"seam"},"text":["Now you're the stranger"],"spoiler":sp("Attack chapter card, title only")})
    # call: one take, crops
    call=F({"16:9":(480,197,2),"9:16":(690,0,2),"1:1":(690,197,2)})
    holdf=F({"16:9":(480,80,2),"9:16":(690,0,2),"1:1":(690,80,2)})
    resf=F({"16:9":(430,180,2),"9:16":(438,110,2),"1:1":(438,180,2)})
    T="t02_call.trimmed.mkv"
    def L(a,b,sp_,t): return {"start":a,"end":b,"speaker":sp_,"text":t}
    cs={"audio":dlg,"dialogue":True}
    gp("hold",3.41,T,48.563,"THE CALL","attack",holdf,"t02 hold: staff reference question, 'One second...', 'No rush, I'll wait.'","cut",0,dict(cs,lines=[L(2.03,3.17,"Leila","No rush, I'll wait.")]))
    gp("research",3.41,T,51.904,"LOOKING IT UP","attack",resf,"t02 research window on the public events page, click on Gordon's line","cut",-6)
    gp("accept",4.09,T,55.953,"THE CALL","attack",call,"t02 staff reference answer accepted","cut",0,dict(cs,lines=[L(1.47,3.96,"Leila","Got it, that reference matches our record.")]))
    gp("dodge",9.54,T,60.487,"THE CALL","attack",call,"t02 ring-back offer, conference dodge, reply","cut",0,dict(cs,lines=[L(1.43,4.42,"Leila","Last thing, I'll ring you back on your desk line to check it's you."),L(7.68,9.38,"Leila","Oh, the conference, of course.")]))
    gp("lands",8.86,T,72.477,"THE CALL","attack",call,"t02 reset payoff to 'forty-one,', debrief after the cut","cut",0,dict(cs,lines=[L(0.80,8.645,"Leila","All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one,")]))
    shots.append({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":2.72,"join":{"type":"seam"},"text":["You take Leila's seat"],"spoiler":sp("Defend chapter card, title only")})
    gp("list",2.05,TF,lst,"SERVICE DESK","defend",lsf,"t04 list hold, four rows, nothing opened, tally out","cut",-6,{})
    gp("lesson",6.13,TF,c2,"SERVICE DESK","defend",tf,"t04 second Gordon card held, claims box, buttons out","cut",-6,ex())
    # office (t06 re-taken 29 Nov with the office-worker avatar: speech onset 6.23 -> 5.52 by audio cross-correlation, so the in-point moved -0.71 and all else is relative to it)
    OUTT=5.52+3.29; INT=round(OUTT-5.452,3)
    mk=[{"x":1273,"y":955,"w":100,"h":37,"color":BAR,"from":1.5},{"x":352,"y":996,"w":240,"h":42,"color":BAR,"from":1.5}]
    narrowmask=[{"x":0,"y":895,"w":1920,"h":185,"color":BAR,"from":1.5}]
    om={"16:9":mk+xmask}
    off=gp("office",5.45,"t06_anjali_endline.trimmed.mkv",INT,"OFFICE","full",F({"16:9":(0,0,1),"9:16":(1065,0,2),"1:1":(792,0,1)}),"t06 Anjali in the room then chat, bar line 2 and 'Worth' masked (16:9), caption burned (narrow)","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},
        "masks":mk+xmask if not narrow else mk+xmask+narrowmask,
        "lines":[{"start":2.16,"end":5.2,"text":"We've had a few callers\npushing for password\nresets this week."}]})
    shots.append({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Help desk resets","tagline":"","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Sign-in prompt floods","Fake supplier support","Caller ID can be faked"],
      "stages":{"split":6.13},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":10.23})
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":round(start,3),"end":round(start+dur,3),"text":text,"caption":cap,"file":f}; d.update(k); return d
    v16b_start=53.37+2.976+0.25
    vo=[v("v1",4.30,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("v14",10.43,4.152,"A stranger rings IT as you to reset your password.","A stranger rings IT as you\nto reset your password.",VO+"v14.mp3"),
        v("v5",15.89,2.544,"Ring the desk as the locked-out manager.","Ring the desk as\nthe locked-out manager.",VO+"v5.mp3"),
        v("v15",22.70,1.656,"Look it up while she holds.","Look it up while she holds.",VO+"v15.mp3"),
        v("v11a",48.60,2.208,"Two callers claim to be Gordon.","Two callers claim\nto be Gordon.",VO+"v11a.mp3"),
        v("v11b",51.32,1.128,"Is either real?","Is either real?",VO+"v11b.mp3"),
        v("v16a",53.37,2.976,"One is. Anyone could find these online.","One is. Anyone could\nfind these online.",VO+"v16a.mp3"),
        v("v16b",v16b_start,1.368,"Ring the number on file.","Ring the number on file.",VO+"v16b.mp3"),
        v("only",65.75,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",71.09,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca03_trailer_r1.json'))
    e={"mission":"ca03","id":"ca03_trailer_r3"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca03 trailer, round 3 ("+("narrow file for 9:16 and 1:1" if narrow else "16:9; 9:16 and 1:1 render from ca03_trailer_r3_narrow.json")+")",
       "script":{"heading":"ca03 trailer script r7 (Help desk resets)","owner_card":"none yet","brief":"See docs/video/scripts/ca03_trailer_script_r7.md, docs/video/takes_ca03.md and tmp/handover/ca0/ca03_edit_HANDOVER.md. Total 74.98 s."},
       "fps":30,"length":74.98,
       "music":{"track":"PeaceFolk/Gently Decaying.mp3","analysis":"gently_decaying_75.json","start":104.4665,"length":74.98,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":{"bpm":88.04,"period":0.6815,"offset":0.011},"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
