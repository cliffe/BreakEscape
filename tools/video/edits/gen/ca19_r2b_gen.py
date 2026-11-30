"""ca19 trailer r2 generator (Malware, ransomware and updates: the restart put off).
Run: python3 tools/video/edits/gen/ca19_r2b_gen.py
Spec: docs/video/scripts/ca19_trailer_script_r2.md and its review R4 (ca19_trailer_script_r2_review_R4.md); handover tmp/handover/ca0/ca19_r2_build_HANDOVER.md.
Outputs ca19_trailer_r2b.json (16:9: t03, t07, t08, t08b for the list) and ca19_trailer_r2b_narrow.json (9:16 and 1:1: t03c, t03b, t07, t08b). Total 71.32 s."""
import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca19/vo/Sulafat_v2/trim/'
V16='/home/cliffe/video-takes-local/ca16/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
OUT={"16:9":(1920,1080),"9:16":(1080,1920),"1:1":(1080,1080)}
def win(a,x0,y0,s):
    W,H=OUT[a]; w,h=W/s,H/s
    z=s if a!="9:16" else s*0.5625
    return {"cx":round((x0+w/2)/1920,6),"cy":round((y0+h/2)/1080,6),"zoom":round(z,6)}
def F(d): return {a:win(a,*v) for a,v in d.items()}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | reviewed CA0 30 Nov (stills, owner: CA spoilers fine)"}
MODAL='#171d30'   # sampled modal background (t03c)
def xmask(y,frm=None,to=None):
    """cover the close x clipped by the 520 px modal (9:16 only; the 1:1 windows start below it)"""
    m={"x":1184,"y":y,"w":20,"h":30,"color":MODAL,"aspects":["9:16"]}
    if frm is not None: m["from"]=frm
    if to is not None: m["to"]=to
    return m
def build(narrow):
    shots=[]; t=[0.0]
    def add(s):
        s['start_plan']=round(t[0],3); t[0]+=s['duration']; shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":tin,"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    TOPALL={"16:9":"top","9:16":"top","1:1":"top"}
    # hook: beat 1 unpicked, frozen
    if narrow:
        gp("hook",3.70,"t03c_choices_narrow.trimmed.mkv",6.2,"YOUR LAPTOP","full",F({"9:16":(690,100,2),"1:1":(690,350,2),"16:9":(640,405,3)}),"t03c beat 1 unpicked, frozen at 6.2, intro hidden","cut",-60,{"freezeAt":6.2,"masks":[xmask(323)]})
    else:
        gp("hook",3.70,"t03_choices_reveal.trimmed.mkv",5.6,"YOUR LAPTOP","full",F({"16:9":(640,405,3)}),"t03 beat 1 unpicked, frozen at 5.60 (frame:c1-unpicked 5.582); intro ends y419, above the window","cut",-60,{"freezeAt":5.6})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Malware, ransomware and updates","company":"Quayholt Insurance","stripe":S},"duration":5.70})
    # topic: beat 3, options hidden or out of frame, frozen
    if narrow:
        gp("topic",6.20,"t03c_choices_narrow.trimmed.mkv",13.2,"YOUR LAPTOP","full",F({"9:16":(690,100,2),"1:1":(690,365,2),"16:9":(640,165,3)}),"t03c beat 3 frozen at 13.2: options, Next choice and hint hidden, legend 'What do you do?' kept","cut",-60,{"freezeAt":13.2,"voPos":{"16:9":"top","9:16":"top"},"voY":{"1:1":965},"masks":[xmask(311)]})
    else:
        gp("topic",6.20,"t03_choices_reveal.trimmed.mkv",12.8,"YOUR LAPTOP","full",F({"16:9":(640,165,3)}),"t03 beat 3 unpicked, frozen at 12.80; option box 1 (y531) out of the window","cut",-60,{"freezeAt":12.8,"voPos":TOPALL})
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":4.00,"join":{"type":"cut"},"text":["Your afternoon, their way in"],"spoiler":sp("Attack chapter card, title only")})
    # pick 1
    if narrow:
        gp("pick_restart",4.40,"t03c_choices_narrow.trimmed.mkv",5.733,"YOUR LAPTOP","attack",F({"9:16":(690,100,2),"1:1":(690,355,2),"16:9":(480,437,2)}),"t03c beat 1, 'Remind me tomorrow' lands at shot 1.50 (c1 pick 7.233), modal drops 16 px; Next choice not pressed (10.667)","cut",-6,{"masks":[xmask(323,0,1.5),xmask(339,1.5,None)]})
    else:
        gp("pick_restart",4.40,"t03_choices_reveal.trimmed.mkv",4.90,"YOUR LAPTOP","attack",F({"16:9":(480,417,2)}),"t03 beat 1, pick lands 6.400, Next choice 9.800 (out 9.30 clean); window y437 keeps 'Choice 1 of 4' (first ink y440) clear of the edge and the intro (ends y435) out (R4 m2)")
    # consequence 1
    if narrow:
        gp("led_restart",4.50,"t03b_choices_reveal_narrow.trimmed.mkv",21.90,"LATER THAT AFTERNOON","attack",F({"9:16":(690,120,2),"1:1":(690,150,2),"16:9":(480,40,2)}),"t03b montage: heading and card 1; page-colour patch hides card 2 and Continue in 9:16; 1:1 window ends above card 2","cut",-6,
           {"voPos":{"16:9":"top"},"voY":{"1:1":960,"9:16":1300},"masks":[{"x":708,"y":618,"w":504,"h":312,"color":"#f4f6f5","aspects":["9:16"]}]})
    else:
        gp("led_restart",4.50,"t03_choices_reveal.trimmed.mkv",20.90,"LATER THAT AFTERNOON","attack",F({"16:9":(480,40,2)}),"t03 montage page, heading and card 1 only (card 2 out of frame)","cut",-6,{"voPos":{"16:9":"top","9:16":"top"}})
    # pick 2
    if narrow:
        gp("pick_save",4.40,"t03c_choices_narrow.trimmed.mkv",15.97,"YOUR LAPTOP","attack",F({"9:16":(690,100,2),"1:1":(690,355,2),"16:9":(480,250,2)}),"t03c beat 4, 'Leave it on the desktop' lands at shot 1.43 (c4 pick 17.400); 'See where they led' pressed after 20.8 (out 20.37)","cut",-6,{"masks":[xmask(323,0,1.43),xmask(339,1.43,None)]})
    else:
        gp("pick_save",4.40,"t03_choices_reveal.trimmed.mkv",15.00,"YOUR LAPTOP","attack",F({"16:9":(480,250,2)}),"t03 beat 4, pick lands 16.433, 'See where they led' pressed 19.867 (out 19.40 clean)")
    # consequence 2
    if narrow:
        gp("led_save",4.20,"t03b_choices_reveal_narrow.trimmed.mkv",27.0,"LATER THAT AFTERNOON","attack",F({"9:16":(690,120,2),"1:1":(690,390,2),"16:9":(480,520,2)}),"t03b montage, card 2 and Continue (never pressed)","cut",-6,{"voPos":{"9:16":"top"},"voY":{"1:1":1005}})
    else:
        gp("led_save",4.20,"t03_choices_reveal.trimmed.mkv",26.0,"LATER THAT AFTERNOON","attack",F({"16:9":(480,520,2)}),"t03 montage, card 2 and Continue (never pressed)","cut",-6,{"voPos":{"9:16":"top"}})
    # niamh
    nm=gp("niamh",6.22,"t07_niamh_end.trimmed.mkv",5.26,"NIAMH'S DESK","full",F({"16:9":(288,400,2),"9:16":(340,75,2),"1:1":(340,400,2)}),"t07 Niamh beside Darren's desk, her PC isolated by IT; bubble hidden in the take, burned caption","cut",0,
       {"audio":{"gain_db":0,"dialogue":True,"duck_music":True},"dialogue":True,"caption_breaks":True,"caption":{"16:9":True,"9:16":True,"1:1":True},
        "lines":[{"start":1.28,"end":3.615,"text":"IT have taken mine offline\nwhile they rebuild it,"},{"start":3.716,"end":5.985,"text":"so I'm on pen and paper\nfor the afternoon."}]})
    nm["insets"]=[{"src":{"x":676,"y":746,"w":57,"h":44},"label":"ISOLATED BY IT","from":3.716,"to":5.985,"at":{"9:16":{"x":500,"y":600,"scale":4}}}]
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":2.80,"join":{"type":"seam"},"text":["Now it's your inbox"],"spoiler":sp("Defend chapter card, title only; joined by seam (the lint forbids a flip into a card, R4 n1)")})
    # inbox
    L="t08b_restart_notice_narrow.trimmed.mkv"
    gp("list",4.05,L,6.733,"INBOX","defend",F({"16:9":(480,120,2),"9:16":(690,120,2),"1:1":(690,120,2)}),"t08b list, six rows, pointer parked, nothing opened (clear 6.733-10.783)")
    if narrow:
        gp("card",4.50,L,12.267,"INBOX","defend",F({"16:9":(480,125,2),"9:16":(690,120,2),"1:1":(690,470,2)}),"t08b the 15:30 card opened (row_open 11.660), From name and address, Time 15:30")
        gp("lesson",6.20,L,16.767,"INBOX","defend",F({"16:9":(800,200,3),"9:16":(690,120,2),"1:1":(690,510,2)}),"t08b the body of the genuine notice (9:16 shares the card's frame, R4 n3)")
    else:
        gp("card",4.50,"t08_restart_notice.trimmed.mkv",12.60,"INBOX","defend",F({"16:9":(480,125,2)}),"t08 the 15:30 card opened (row_open 12.004), From name and address, Time 15:30")
        gp("lesson",6.20,"t08_restart_notice.trimmed.mkv",17.10,"INBOX","defend",F({"16:9":(800,200,3)}),"t08 the body of the genuine notice, 3x window on the body")
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Malware, ransomware and updates","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","only_pos":"top",
      "layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Macros in documents","Allowing what was blocked","Apps asking for access"],
      "stages":{"split":6.40},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":10.45})
    for s in shots: s.pop('start_plan',None)
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":round(start,3),"end":round(start+dur,3),"text":text,"caption":cap}
        if f: d["file"]=f
        d.update(k); return d
    vo=[v("v3",0.20,2.616,"A restart, put off three times.","A restart, put off\nthree times.",VO+"v3.mp3"),
        v("v1",3.90,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V16+"v1.mp3"),
        v("v14",9.60,4.752,"Malware runs as you. Ransomware locks what you can reach.",False,VO+"v14.mp3",srt=False),
        v("v14a",9.60,1.80,"Malware runs as you.","Malware runs as you.",None),
        v("v14b",9.60+2.35,4.752-2.35,"Ransomware locks what you can reach.","Ransomware locks what\nyou can reach.",None),
        v("v15",15.80,2.016,"Here's what the attacker counts on.","Here's what the attacker\ncounts on.",VO+"v15.mp3"),
        v("v16",19.80,2.976,"Find a laptop that never restarted.","Find a laptop that\nnever restarted.",VO+"v16.mp3"),
        v("v5b",24.20,3.480,"Ransomware locked the machines that never restarted.","Ransomware locked the\nmachines that never\nrestarted.",VO+"v5b.mp3"),
        v("v17",28.70,2.856,"Lock the files nobody backed up.","Lock the files\nnobody backed up.",VO+"v17.mp3"),
        v("v12",33.10,3.168,"The desktop file was locked, with no backup.","The desktop file was locked,\nwith no backup.",VO+"v12.mp3"),
        v("v18",43.52,1.632,"Now it's your inbox.","Now it's your inbox.",VO+"v18.mp3",onCard="hide"),
        v("v19",46.32,2.496,"Then the same restart comes back.","Then the same restart\ncomes back.",VO+"v19.mp3"),
        v("v20",50.37,3.120,"From IT's own address. This one's real.",False,VO+"v20.mp3",srt=False),
        v("v20a",50.37,1.744,"From IT's own address.","From IT's own address.",None),
        v("v20b",50.37+2.286,3.120-2.286+0.5,"This one's real.","This one's real.",None),
        v("v21",54.87,4.800,"Updates close known holes. Restart the same day.",False,VO+"v21.mp3",srt=False),
        v("v21a",54.87,2.50,"Updates close known holes.","Updates close known holes.",None),
        v("v21b",54.87+3.144,4.800-3.144+0.4,"Restart the same day.","Restart the same day.",None),
        v("only",61.87,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",67.47,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca19_trailer_r1.json'))
    e={"mission":"ca19","id":"ca19_trailer_r2b"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca19 trailer, round 2b ("+("narrow file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca19_trailer_r2b_narrow.json)"),
       "script":{"heading":"ca19 trailer script r2b (Malware, ransomware and updates)","owner_card":"none yet","brief":"See docs/video/scripts/ca19_trailer_script_r2.md, its review R4, docs/video/takes_ca19.md and tmp/handover/ca0/ca19_r2_build_HANDOVER.md. Takes t03, t03b, t03c, t07, t08, t08b; Sulafat_v2 VO (v1 shared from ca16). Total 71.32 s."},
       "fps":30,"length":71.32,
       "music":{"track":"PeaceFolk/Guitar Motif.mp3","analysis":"guitar_motif_75.json","start":75.35,"length":71.32,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":["PeaceFolk/Quietly Cinematic.mp3 @79.918"]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"YOUR CHOICES","defend":"YOUR INBOX"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
