import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca15/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
BP=60/95  # one beat in seconds (95 bpm)
def B(n): return round(n*BP,6)
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r11, built r6"}
def inset(src,frm,to,label,w1,y11,y916,scale=2):
    """centred scale-2 inset for 1:1 and 9:16 (1080 wide); none in 16:9 (zoom 2 text is already 32 px)"""
    bw=round(src["w"]*scale); x=round((1080-bw)/2)
    return {"src":src,"from":frm,"to":to,"label":label,"at":{"1:1":{"x":x,"y":y11,"scale":scale},"9:16":{"x":x,"y":y916,"scale":scale}}}
shots=[]
def add(s): shots.append(s)
def gp(id,beats,file,tin,chip,seat,framing,note,gain=-6,extra=None,dur=None):
    d=dur if dur is not None else B(beats)
    s={"id":id,"type":"gameplay","duration":d,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+d+0.0005,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
    if extra: s.update(extra)
    add(s); return s
# r6b: the game's speech bubble follows Joanne and is wider than the 540 px 9:16/1:1 window at zoom 2, so it is masked there (floor colour) and the burned caption carries the line.
# [x, y, w, h], from, to (shot-local s): bubble bbox measured per 0.1 s on t11b 46.688 to 49.9 (+8 px border, +22 px tail), union with the next sample.
PLUG_BUBBLE=[[[199, 277, 411, 110], 0.0, 0.2], [[199, 277, 429, 116], 0.2, 0.3], [[217, 283, 450, 125], 0.3, 0.4], [[256, 298, 435, 119], 0.4, 0.5], [[280, 295, 429, 122], 0.5, 0.6], [[298, 271, 429, 134], 0.6, 0.7], [[316, 271, 441, 119], 0.7, 0.8], [[346, 280, 423, 125], 0.8, 0.9], [[358, 295, 411, 110], 0.9, 1.0], [[343, 277, 426, 128], 1.0, 1.1], [[325, 259, 429, 128], 1.1, 1.2], [[307, 244, 429, 125], 1.2, 1.3], [[286, 244, 432, 125], 1.3, 1.4], [[280, 259, 417, 116], 1.4, 1.5], [[271, 262, 420, 113], 1.5, 1.6], [[247, 262, 434, 110], 1.6, 1.7], [[220, 262, 438, 110], 1.7, 1.8], [[199, 262, 432, 110], 1.8, 1.9], [[184, 262, 426, 110], 1.9, 2.0], [[184, 262, 411, 110], 2.0, 2.5], [[184, 256, 411, 116], 2.5, 2.6], [[184, 241, 411, 125], 2.6, 2.7], [[181, 241, 414, 125], 2.7, 2.8], [[181, 256, 411, 110], 2.8, 3.2]]
PLUG_MASKS=[{"x":r[0],"y":r[1],"w":r[2],"h":r[3],"from":a,"to":b,"color":"#8792a2","aspects":["9:16","1:1"]} for r,a,b in PLUG_BUBBLE]
dlg={"gain_db":0,"dialogue":True,"duck_music":True}
if True:
    # ---- beats 1-2: t19 kettle hook (Joanne's own take audio at beat 1, muted at beat 2) ----
    T19="t19_kettle_hook.trimmed.mkv"; OFF="THE OFFICE"
    close19={"16:9":fr(1395/1920,.55,2),"9:16":fr(1395/1920,.55,1.125),"1:1":fr(1395/1920,.55,2)}
    wide19={"16:9":fr(.5,.5,1),"9:16":fr(1420/1920,.4444,1.125),"1:1":fr(1380/1920,.5,1)}  # r6b: 9:16 at 1.125 on the kettle pair (window 540x960 source px = frame top to bottom of the room)
    gp("hook",6,T19,9.263,OFF,"full",close19,"t19 Joanne's kettle line (Joanne's audio onset 10.263 minus 1.0, full-decode measure on the 29 Nov re-take with female_office_worker_v2; bubble on 9.733 to 13.6), take audio; bubble is the subtitle in 16:9 and 1:1, burned caption in 9:16 only",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":False},
        "lines":[{"start":1.0,"end":2.63,"text":"The file share's\ncrawling again."}]})
    gp("office_a",8,T19,13.70,OFF,"full",close19,"t19 running on after the bubble has gone (last bubble frame 13.6, full decode), the pair at the kettle, take audio muted; 0.65 s source jump from the hook (out 13.053)",-60)
    gp("office_b",2,T19,round(13.70+B(8),3),OFF,"full",wide19,"t19 wide tail from b14, same take, the room with the pair at the kettle",-60)
    add({"id":"title","type":"card","style":"ca","duration":B(12),"join":{"type":"seam"},"text":["Shadow IT"],"body":["The shortcuts staff take","that IT doesn't know about"],"spoiler":sp("Title card: Shadow IT and its definition, spoken across the card")})
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":B(5),"join":{"type":"seam"},"text":["Staff take the shortcut"],"seat_labels":{"attack":"STAFF"},"spoiler":sp("Red chapter card, tab reads STAFF")})
    # ---- beats 5-8: t16 panels ----
    T16="t16_shortcuts.trimmed.mkv"
    pf={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
    gp("email",8,T16,6.417,"PERSONAL EMAIL","full",pf,"t16 card 1, personal-email option picked (click 2.6 s in), inset on the picked option",-60,
       {"insets":[inset({"x":708,"y":661,"w":461,"h":24},2.6,B(8),"THE SHORTCUT",None,104,160)]})
    gp("emailcost",10,T16,28.736,"SIX MONTHS LATER","full",pf,"t16 card 1 consequence only (reveal_email), inset on 'IT had never known the copy was there'",-60,
       {"insets":[inset({"x":704,"y":614,"w":303,"h":18},0.4,B(10),"SIX MONTHS LATER",None,104,160)]})
    gp("device",10,T16,18.098,"A VISITOR'S USB STICK","full",pf,"t16 card 3, visitor's USB stick option picked (click 2.936 s in, 0.3 s after 'Like'), inset on the picked option",-60,
       {"insets":[inset({"x":708,"y":544,"w":367,"h":24},2.936,B(10),"THE SHORTCUT",None,104,160)]})
    gp("devicecost",8,T16,36.222,"SIX MONTHS LATER","full",pf,"t16 card 3 consequence only (reveal_stick), inset on 'copied the folders it could reach'",-60,
       {"insets":[inset({"x":865,"y":602,"w":255,"h":18},0.4,B(8),"SIX MONTHS LATER",None,104,160)]})
    # ---- 9a, 9b: t11b (29 Nov re-take) ----
    T11="t11b_drop.trimmed.mkv"
    f9a={"16:9":fr(1080/1920,.54,2),"9:16":fr(1080/1920,585/1080,1.125),"1:1":fr(1080/1920,.54,2)}  # r6b 9:16: window top = room frame top, which scrolls from y 105 (take 0 s) to 30 (take 1.6 s); pan in "drop" below
    gp("drop",7,T11,33.691,"NO LABEL, NO NOTE","attack",f9a,"t11b learner walks to the kettle and drops the unlabelled USB stick (drop_land 36.721), no bubble; 9:16 pans cy .5417 to .4722 over the room scroll (take 0 to 1.6 s) so no black void above the wall",-6,
       {"pushin":{"start":0,"end":round(1.6/B(7),4),"from_zoom":1,"to_zoom":1,"focus_by_aspect":{"9:16":{"x":1080/1920,"y":510/1080}}}})
    f9b={"16:9":fr(480/1920,420/1080,2),"9:16":fr(480/1920,480/1080,1.125),"1:1":fr(480/1920,420/1080,2)}
    gp("plug",5,T11,46.688,"TO FIND ITS OWNER","attack",f9b,"t11b Joanne with the stick in hand at her PC: 'I'll just plug it in and see whose it is.' (pc_line 46.738), take audio",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},
        "masks":PLUG_MASKS,
        "lines":[{"start":0.05,"end":2.33,"text":"I'll just plug it in\nand see whose it is."}]})
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":B(5),"join":{"type":"seam"},"text":["Now you defend"],"spoiler":sp("Blue chapter card")})
    # ---- 11: inbox (half a beat borrowed by Nilesh) ----
    inb={"16:9":fr(.5,.5,1),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
    gp("inbox",6.5,"t06b_inbox_list.trimmed.mkv",3.139,"PLUG IT IN, OR HAND IT IN?","defend",inb,"t06b inbox list held, padded-envelope row highlighted, nothing opened; ends 0.316 s early (half beat lent to Nilesh)",-60)
    # ---- 12: Nilesh ----
    nf={"16:9":fr(.5,.5,1),"9:16":fr(1228/1920,.5,1.125),"1:1":fr(1238/1920,.5,1)}
    gp("nilesh",12.5,"t09c_nilesh_tell_it.trimmed.mkv",8.925,"HAND IT TO THE SERVICE DESK","defend",nf,"t09c Nilesh: 'That's shadow IT for you. If the official way's slow, tell us rather than building your own way round.' (ink :65); game subtitle in 16:9, burned cues and bar mask in 9:16 and 1:1",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},
        "masks":[{"x":1860,"y":0,"w":60,"h":60,"color":"#3c444b","aspects":["16:9"]},{"x":0,"y":850,"w":1920,"h":230,"color":"#14161c","aspects":["9:16","1:1"]}],
        "lines":[{"start":0.2,"end":2.202,"text":"That's shadow IT for you."},{"start":2.596,"end":6.967,"text":"If the official way's slow,\ntell us rather than\nbuilding your own way round."}]})
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"duration":B(13),"ca":{"name":"Shadow IT","tagline":"Staff take the shortcut · You play both sides","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["Play the attacker,","then the defender."],"alsoInside":["PERSONAL GROUP CHATS","FREE APPS","APPROVED ALTERNATIVES"],
      "stages":{"split":4.0},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":0.9}}})
for s in shots:
    if s.get("insets") is None: s.pop("insets",None)
def v(id,start,dur,text,cap,f=None,**k):
    d={"id":id,"start":round(start,3),"end":round(start+dur,3),"text":text,"caption":cap}
    if f: d["file"]=f
    d.update(k); return d
vo=[v("onlya",4.000,2.470,"The only security awareness training","The only\nsecurity awareness training",VOB+"only.mp3"),
    v("onlyb",6.470,2.282,"where you play the attacker first.","where you play\nthe attacker first."),
    v("v30",10.300,5.472,"Shadow IT: the shortcuts staff take that IT doesn't know about.","Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about.",VO+"v30.mp3",onCard="hide"),
    v("v31",17.900,1.752,"The official way's slow.","The official way's slow.",VO+"v31.mp3"),
    v("v32",21.033,2.928,"Client files go to a personal inbox.","Client files go\nto a personal inbox.",VO+"v32.mp3"),
    v("v41a",26.100,1.434,"An attacker breaks in.","An attacker breaks in.",VO+"v41.mp3"),
    v("v41b",27.534,2.286,"IT never knew the copy existed.","IT never knew\nthe copy existed."),
    v("v34a",32.400,2.285,"Unknown devices get plugged in.","Unknown devices\nget plugged in.",VO+"v34.mp3"),
    v("v34b",34.685,2.227,"Like a visitor's USB stick.","Like a visitor's USB stick."),
    v("v35",38.733,2.928,"Its program copies every folder in reach.","Its program copies\nevery folder in reach.",VO+"v35.mp3"),
    v("v42a",43.767,1.345,"Play the attacker.","Play the attacker.",VO+"v42.mp3"),
    v("v42b",45.112,1.151,"Leave a stick.","Leave a stick."),
    v("v43",51.367,1.608,"Now you defend.","Now you defend.",VO+"v43.mp3",onCard="hide"),
    v("v46",54.500,2.880,"This time, the stick comes to you.","This time, the stick\ncomes to you.",VO+"v46.mp3"),
    v("v44",67.200,2.568,"Play the attacker, then the defender.","Play the attacker,\nthen the defender.",VO+"v44.mp3",onCard="hide"),
    v("cta",70.600,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
base=json.load(open(R+'ca11_trailer_r1.json'))
L=round(118*BP,3)
e={"mission":"ca15","kind":"product","id":"ca15_trailer_r6b","theme":"ca",
   "title":"Cyber Aware ca15 trailer (Shadow IT), round 6b (narrow reframes): attacker then defender, 118 beats, Sulafat VO",
   "script":{"heading":"ca15 trailer script r11 (Shadow IT)","owner_card":"none yet","brief":"docs/video/scripts/ca15_trailer_script_r11.md; takes t19, t16, t11b (29 Nov), t06b, t09c; handover tmp/handover/ca0/ca15_r6_HANDOVER.md. Nilesh borrows half a beat (0.316 s) from the inbox. 118 beats of 0.6316 s, 74.526 s."},
   "fps":30,"length":L,
   "music":{"track":"PeaceFolk/Guitar Motif.mp3","analysis":"guitar_motif_75.json","start":37.442,"length":L,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
   "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
   "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
print(e['id'],round(sum(s['duration'] for s in shots),3),L)
