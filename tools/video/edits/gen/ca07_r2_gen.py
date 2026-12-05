"""Generates ca07_trailer_r2.json (16:9) and ca07_trailer_r2_narrow.json (9:16 and 1:1) from the r10 script.
Run: python3 tools/video/edits/gen/ca07_r2_gen.py   Times: beats x 0.42135. Cast lines have no burned caption (game bubble/bar)."""
import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca07/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'; P=0.42135
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 28 Nov (stills, owner: CA spoilers fine)"}
BEATS=[("hook",7),("open",15),("topic",14),("red_card",8),("build",11),("lands",12),("blue_card",7),("voicemail",18),("email",9),("office",17),("pick",18),("lesson",14),("close",27)]
cum=0; ST={}; DUR={}
for k,b in BEATS:
    ST[k]=round(cum*P,3); cum+=b; DUR[k]=round(cum*P,3)-ST[k]
DUR={k:round(DUR[k],3) for k in DUR}
TOTAL=round(cum*P,3)   # close covers also (17) + plate (10)
CUT=70.365
def build(narrow):
    shots=[]
    def gp(id,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None,dur=None):
        d=dur or DUR[id]
        s={"id":id,"type":"gameplay","duration":d,"join":{"type":join},"source":{"file":file,"in":round(tin,3),"out":round(tin+d,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        fm=s["framing"]; any_=next(iter(fm.values()))
        zz={"16:9":2,"1:1":2,"9:16":1.125} if any_["zoom"] in (2,1.125) else {"16:9":1,"1:1":1,"9:16":0.5625}
        for a in ("16:9","9:16","1:1"):
            if a not in fm: fm[a]=dict(any_,zoom=zz[a])   # aspects this file does not render
        shots.append(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    # t01r: hook and office (same take, all aspects), game bubble is the caption
    t1={"16:9":fr(.4,.611111,2),"9:16":fr(.30625,.5,1.125),"1:1":fr(.30625,.611111,2)}   # cy 660: bubble top clear of the chip row
    gp("hook","t01r_graham_call.trimmed.mkv",5.250,"THE BOSS IS CALLING","full",t1,"t01r Graham at his desk, call on hold, game bubble G1 is the caption","cut",0,
       {"audio":dlg,"dialogue":True,"lines":[{"start":0.30,"end":2.90,"text":"Ravinder's on the line, from his mobile."}]})
    shots.append({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Cloned voices","company":"Brightwell Foods","stripe":S},"duration":DUR["open"]})
    # topic: t04c narrow serves all three aspects
    tf={"16:9":fr(.5,.26852,2),"9:16":fr(.5,.46296,1.125),"1:1":fr(.5,.26852,2)}
    gp("topic","t04c_finance_line_listonly_narrow.trimmed.mkv",6.757,"FINANCE OFFICE","full",tf,"t04c finance phone list, five rows, cursor rests on the 07700 900771 row, nothing clicked")
    shots.append({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":DUR["red_card"],"join":{"type":"seam"},"text":["You're the scammer"],"spoiler":sp("Attack chapter card, title only")})
    bf={"16:9":fr(.5,.26852,2),"9:16":fr(.5,.46296,1.125),"1:1":fr(.5,.26852,2)}
    f_b,in_b,f_l,in_l=(("t02d_attack_reply_narrow.trimmed.mkv",29.447,"t02d_attack_reply_narrow.trimmed.mkv",52.067) if narrow else ("t02c_attack_reply.trimmed.mkv",29.458,"t02c_attack_reply.trimmed.mkv",51.618))
    gp("build",f_b,in_b,"THE EMAIL","attack",bf,"t02 compose pane, From fills in as the chief executive, Red flags box and Send-as hidden")
    lf={"16:9":fr(.5,.394444,2),"9:16":fr(.5,.46296,1.125),"1:1":fr(.5,.394444,2)}   # window y 156: banner "Your message has gone" out (16:9, 1:1)
    gp("lands",f_l,in_l,"FINANCE REPLIES","attack",lf,"t02 Tom Reilly's reply, one line, To hidden")
    shots.append({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":DUR["blue_card"],"join":{"type":"seam"},"text":["Now it's your phone"],"spoiler":sp("Defend chapter card, title only")})
    # voicemail + email
    if narrow:
        vf={"16:9":None,"9:16":fr(962/1920,550/1080,1.125),"1:1":fr(962/1920,550/1080,2)}
        vfile="t05d_cloned_play_narrow.trimmed.mkv"; vin=9.253; ein=19.901
        ef=vf
    else:
        vf={"16:9":fr(.5,.26852,2),"9:16":None,"1:1":None}
        vfile="t05c_cloned_play.trimmed.mkv"; vin=9.355; ein=19.985
        ef={"16:9":fr(.5,.26852,2)}
    gp("voicemail",vfile,vin,"HIS VOICE, COPIED","defend",{k:v for k,v in vf.items() if v},"t05 voicemail from the unknown number, played, copied voice; transcript line 1 only",
       "cut",0,{"audio":dlg,"dialogue":True,"lines":[{"start":1.26,"end":2.90,"text":"Hi, it's Ravinder."},{"start":3.13,"end":7.48,"text":"I'm on a borrowed phone, mine's died, so don't bother trying my mobile."}]})
    gp("email",vfile,ein-0.3,"THEN AN EMAIL","defend",{k:v for k,v in ef.items() if v},"t05 email 'Need this paid today', subject and From only, body hidden")
    gp("office","t01r_graham_call.trimmed.mkv",10.911,"STILL ON THE LINE","full",t1,"t01r Graham turns with the question, bubble over two pages is the caption","cut",0,
       {"audio":dlg,"dialogue":True,"lines":[{"start":0.30,"end":1.55,"text":"Sounds just like him."},{"start":1.59,"end":4.10,"text":"Ashcarr Haulage have changed bank,"},{"start":4.18,"end":5.85,"text":"and he wants them paid today."},{"start":5.89,"end":7.163,"text":"Go ahead?"}]})
    # pick: in = pick - 1.65 s
    if narrow:
        pf={"16:9":None,"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}   # Graham stands right of the answer column (x 1230-1600), so 9:16 shows 1080 wide + inset in the band below
        pfile="t06b_graham_pick_narrow.trimmed.mkv"; pin=31.129-1.65; rs,re=32.881-pin,36.480-pin
        ins={"src":{"x":700,"y":820,"w":520,"h":150},"label":"YOUR CALL","from":0,"to":1.6,"at":{"1:1":{"x":20,"y":770,"scale":2},"9:16":{"x":20,"y":1560,"scale":2}}}
    else:
        pf={"16:9":fr(.5,.5,1)}
        pfile="t06_graham_pick.trimmed.mkv"; pin=30.679-1.65; rs,re=32.261-pin,35.855-pin
        ins={"src":{"x":984,"y":820,"w":576,"h":150},"label":"YOUR CALL","from":0,"to":1.6,"at":{"16:9":{"x":16,"y":300,"scale":2}}}
    s=gp("pick",pfile,pin,"HIS VOICE. HIS NUMBER.","defend",{k:v for k,v in pf.items() if v},"t06 the two answers, wrong one hovered then the right one picked, game subtitle bar is the caption","cut",0,
       {"audio":dlg,"dialogue":True,"lines":[{"start":round(rs,2),"end":round(re,2),"text":"You're right. I'll hang up and ring them both myself."}]})
    if narrow: s["insets"]=[ins] if False else [ins]
    else: s["insets"]=[ins]
    shots.append({"id":"lesson","type":"card","style":"ca","chapter":"defend","duration":DUR["lesson"],"join":{"type":"seam"},"text":["A voice proves nothing"],"body":["Ring back on a number\nyou already hold"],"reveal":{"at":[2.3]},"lesson":True,"spoiler":sp("Defend lesson card")})
    close_d=round(TOTAL-ST["close"],3)
    shots.append({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Cloned voices","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","wordmark":["HACKTIVITY","CYBER AWARE"],"layout":{"1:1":{"mark_y":0.07}},
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["If you can't reach them","How a voice gets copied","When the call is real"],
      "stages":{"split":7.163},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":close_d})
    def v(id,start,cut,text,cap,f,**k):
        d={"id":id,"start":round(start,3),"end":round(cut-0.1,3),"text":text,"caption":cap,"file":f}; d.update(k); return d
    c=lambda k:ST[k]+DUR[k]
    vo=[v("v1",ST["open"]+0.2,c("open"),"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("v20",ST["topic"]+0.2,c("topic"),"Someone copies your boss's voice and rings finance for a payment.","Someone copies your boss's\nvoice and rings finance\nfor a payment.",VO+"v20.mp3"),
        v("v21",ST["red_card"]+0.2,c("red_card"),"First, you're the scammer.","First, you're the scammer.",VO+"v21.mp3",onCard="hide"),
        v("v4",ST["build"]+0.2,c("build"),"Write a phishing email to back up a cloned call.","Write a phishing email\nto back up a cloned call.",VO+"v4.mp3"),
        v("v23",ST["lands"]+0.2,c("lands"),"Tell finance: pay today, and keep it quiet.","Tell finance: pay today,\nand keep it quiet.",VO+"v23.mp3"),
        v("v24",ST["blue_card"]+0.2,c("blue_card"),"Now it's your phone.","Now it's your phone.",VO+"v24.mp3",onCard="hide"),
        v("v26",ST["email"]+0.2,c("email"),"Then an email backs it up.","Then an email\nbacks it up.",VO+"v26.mp3"),
        v("v27",ST["lesson"]+0.2,c("lesson"),"A voice proves nothing. Ring back on a number you already hold.","A voice proves nothing.\nRing back on a number\nyou already hold.",VO+"v27.mp3",onCard="hide"),
        v("only",ST["close"]+1.0,ST["close"]+7.163,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",ST["close"]+7.163+0.2,TOTAL,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca07_trailer_r1.json'))
    nm="_narrow" if narrow else ""
    return {"mission":"ca07","id":"ca07_trailer_r2"+nm,"theme":"ca",
      "title":"Cyber Aware ca07 trailer, round 2 ("+("9:16 and 1:1; 16:9 renders from ca07_trailer_r2.json" if narrow else "16:9; 9:16 and 1:1 render from ca07_trailer_r2_narrow.json")+")",
      "script":{"heading":"ca07 trailer script r10 (Cloned voices)","owner_card":"none yet","brief":"See docs/video/scripts/ca07_trailer_script_r10.md, docs/video/takes_ca07.md and tmp/handover/ca0/ca07_edit_HANDOVER.md. Takes t01r, t02c/d, t04c, t05c/d, t06/t06b; Sulafat_v2 VO. Total %.3f s."%TOTAL},
      "fps":30,"length":TOTAL,
      "music":{"track":"PeaceFolk/Quiet Reflection.mp3","analysis":"quiet_reflection_75.json","start":91.43,"length":TOTAL,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
      "beat":{"bpm":142.4,"period":P,"offset":0},"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
      "seat_labels":{"attack":"SCAMMER","defend":"FINANCE"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n); json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3),e['length'])
