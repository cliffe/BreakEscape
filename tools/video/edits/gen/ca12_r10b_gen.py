import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca12/vo/Sulafat_v2/trim/'
VO3='/home/cliffe/video-takes-local/ca12/vo/Sulafat_r3_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
B=60/88.04
def bt(n): return round(n*B,3)
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def F(a,b,c): return {"16:9":a,"9:16":b,"1:1":c}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner)"}
X={"x":1873,"y":17,"w":34,"h":31,"color":"#aea596","aspects":["16:9"]}  # r10b: close-X button only, sampled beige (was a 46x60 black square)
TGM={"x":400,"y":790,"w":1120,"h":290,"color":"#1c1a18","aspects":["9:16"],"from":3.7}  # r10b: hides the clipped game subtitle bars under the burned 9:16 caption
def pan(y0,y1,a,b,xs):  # vertical pan at constant zoom (16:9 and 1:1 only); xs = {aspect: x}
    return {"start":a,"end":b,"from_zoom":1,"to_zoom":1,"focus_by_aspect":{k:{"x":v,"y":round(y1/1080,6)} for k,v in xs.items()}}
BAR={"x":700,"y":925,"w":1220,"h":155,"color":"#1c1a18","aspects":["9:16","1:1"]}
def build(narrow):
    shots=[]; t=[0.0]
    def add(s):
        s['start_plan']=round(t[0],3); t[0]+=s['duration']; shots.append(s)
    def gp(id,beats,file,tin,chip,seat,framing,note,join='cut',gain=-6,extra=None,chips=None):
        dur=bt(beats)
        st={"seat":seat,"stripe":S}
        if chip: st["chip"]=chip
        if chips: st["chips"]=chips
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":join},"source":{"file":file,"in":tin,"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":st,"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    T23="t23_tailgate.trimmed.mkv"
    # source 1920x1080; t23 world top wall at y~400 (22-26s) and the map right edge at x~1200 (18-21s); 9:16 zoom 1.6875 (n*0.5625) so the black out-of-map band is not shown
    hk=F(fr(.5,.63,2),fr(.495,.667,1.6875),fr(.5,.66,2))
    wt=F(fr(.37,555/1080,2),fr(.5,.56,1.6875),fr(.48,555/1080,2))
    tg=F(fr(.5,.59,2),fr(.5,.667,1.6875),fr(.5,.62,2))
    gp("hook",5,T23,22.96,"THE BADGE DOOR","full",hk,"t23 hook: Jun through the open badge door, courier at it","cut",-6)
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Visitors and tailgating","company":"Merrin & Sallow Architects","stripe":S},"duration":bt(9)})
    gp("topic",8,"t22_door_holds.trimmed.mkv",1.32,"THE BADGE DOOR","full",F(fr(.3125,.37,2),fr(.14,.45,1.125),fr(.3125,.5,1)),"t22 door holds open with nobody near it, then swings shut","cut",-6)
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":bt(5),"join":{"type":"seam"},"text":["Get in without a badge"],"spoiler":sp("Attack chapter card, title only")})
    gp("kit_a",5,"t17r_kit_bag_v3.trimmed.mkv",8.907-bt(5),None,"attack",F(fr(.5,.5,2),fr(.5,.5,.5625),fr(.5,.5,1)),"t17r kit dialog offering the hi-vis","cut",-6)
    gp("kit_b",3,"t17r_kit_bag_v3.trimmed.mkv",8.92,"COURIER'S HI-VIS","attack",F(fr(.5,.63,2),fr(.51,.667,1.6875),fr(.5,.66,2)),"t17r the figure changes to a courier in yellow","cut",-6)
    gp("watch",5,T23,21.809-bt(5),"THE BADGE DOOR","attack",wt,"t23 courier waits at the desk end while Jun heads for the door","cut",-6,
       {"pushin":pan(555,700,.42,.8,{"16:9":.37,"1:1":.48})})
    gp("tailgate",9,T23,22.904,"THE BADGE DOOR","attack",tg,"t23 Jun goes through, the courier follows while the door holds; Yusuf lets him pass","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":False},"masks":[TGM],"lines":[{"start":3.6,"end":5.87,"speaker":"Yusuf","text":"Delivery?\nStudio's straight through."}]})
    gp("flip",5,"t21r_flip_tailgated.trimmed.mkv",3.670+0.15,None,"full",F(fr(.5,.549,2),fr(.5,.5,.5625),fr(.5,.5,1)),"t21r panel heading In behind a member of staff","cut",-6)
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":bt(4),"join":{"type":"seam"},"text":["You run the front desk"],"spoiler":sp("Defend chapter card, title only")})
    gp("same_trick",7,"t12r_tailgater_card.trimmed.mkv",6.087+0.3,"THE SAME TRICK, YOUR DESK","defend",F(fr(.5,.4,2),fr(.5,.4,1.125),fr(.5,.4,2)),"t12r tailgater card, verdict buttons hidden","cut",-6)
    gp("choice",5,"t11r_colleague_card.trimmed.mkv",6.063+0.3,"NO BADGE. LET THEM IN?","defend",F(fr(.583,.335,2),fr(.5,.5,.5625),fr(.583,.335,1)),"t11r colleague card, pointer hovers the three answers","cut",-6)
    gp("door_ask",5,"t24b_studio_door.trimmed.mkv",0.2,"A VISITOR YOU DON'T KNOW","defend",F(fr(1100/1920,340/1080,2),fr(.5,.5,.5625),fr(.5,.5,1)),"t24b visitor on the studio floor, learner nearby","cut",-6,
       extra={"pushin":pan(340,590,.235,.645,{"16:9":round(1100/1920,6)})},chips=[{"from":0,"to":1.0,"text":"LATER, ON THE STUDIO FLOOR"},{"from":1.0,"to":bt(5),"text":"A VISITOR YOU DON'T KNOW"}])
    cf=F(fr(.5,.5,1),fr(.692708,.555556,1.125),fr(.692708,.5,1))
    gp("door_reply",3,"t24b_studio_door.trimmed.mkv",11.70,"YOU POINT HER TO RECEPTION","defend",cf,"t24b Camila: Oh, of course","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},"masks":[X,BAR],
        "lines":[{"start":0.07,"end":2.02,"speaker":"Camila","text":"Oh, of course.\nI'll do that."}]})
    gp("door_walk",7,"t24b_studio_door.trimmed.mkv",14.133,"SHE SIGNS IN","defend",F(fr(1000/1920,600/1080,2),fr(.5,.5,.5625),fr(1140/1920,600/1080,2)),"t24b the chat closes and the learner walks to the badge door, Delphine's bark muted","cut",-6)
    gp("lorna",6,"t14_lorna_noblame.trimmed.mkv",17.700,None,"full",cf,"t14 Lorna: Nobody's in trouble for slowing a pushy visitor down","cut",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},"masks":[X,BAR],
        "lines":[{"start":0.33,"end":3.58,"speaker":"Lorna","text":"Nobody's in trouble\nfor slowing a pushy\nvisitor down."}]})
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Visitors and tailgating","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Fake fire inspectors","A cover story at the desk"],
      "stages":{"split_frames":224},"timing":{"slide_end":0.6,"shrink_end":1.0,"text":1.1,"url":1.2,"tag":1.4}},"duration":bt(17)})
    for s in shots: s.pop('start_plan',None)
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+dur,3),"text":text,"caption":cap}
        if f: d["file"]=f
        d.update(k); return d
    c=lambda n:round(bt(n),3)
    vo=[v("v19",0.2,2.088,"He badged in. You didn't.","He badged in.\nYou didn't.",VO+"v19.mp3"),
        v("v1",3.608,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness\ntraining you can play.",VO+"v1.mp3"),
        v("v20",9.741,4.080,"Tailgating: a stranger follows staff through the door.","Tailgating: a stranger\nfollows staff\nthrough the door.",VO+"v20.mp3"),
        v("v2",15.193,2.400,"First, you play the attacker.","First, you play\nthe attacker.",VO+"v2.mp3",onCard="hide"),
        v("v21",18.601,2.304,"Pull on a courier's hi-vis.","Pull on a courier's hi-vis.",VO+"v21.mp3"),
        v("v22",24.053,2.088,"Wait for someone with a badge.","Wait for someone\nwith a badge.",VO+"v22.mp3"),
        v("v23",27.460,1.848,"Then walk in behind him.","Then walk in behind him.",VO+"v23.mp3"),
        v("v24",33.594,2.208,"You're in, among the client plans.","You're in, among\nthe client plans.",VO+"v24.mp3"),
        v("v7",37.001,1.632,"Now swap seats.","Now swap seats.",VO3+"v7.mp3",onCard="hide"),
        v("v25",41.009,2.040,"Watch someone try it on you.","Watch someone\ntry it on you.",VO+"v25.mp3"),
        v("v26a",47.906,2.184,"Ask: can I help you find someone?","Ask: can I help you\nfind someone?",VO+"v26a.mp3"),
        v("v26b",55.402,1.536,"Walk them to reception.","Walk them to reception.",VO+"v26b.mp3"),
        v("only",63.417,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",69.714,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca18_trailer_r2.json'))
    mus=dict(base["music"]); mus.update({"track":"PeaceFolk/Gently Decaying.mp3","analysis":"gently_decaying_75.json","start":88.123,"length":73.603,"gain_db":-5,"fade_out":2.5,"alternatives":[]})
    L=round(sum(s['duration'] for s in shots),3)
    e={"mission":"ca12","id":"ca12_trailer_r10b"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca12 trailer, round 10b ("+("narrow file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca12_trailer_r10b_narrow.json)"),
       "script":{"heading":"ca12 trailer script r10 (visitors and tailgating)","owner_card":"none yet","brief":"See docs/video/scripts/ca12_trailer_script_r10.md and tmp/handover/ca0/ca12_r10_HANDOVER.md. t24b retake (muted Delphine bark, learner walks to the door). door_ask 5 beats, door_reply 3, door_walk 7 (t24b timings differ from the script)."},
       "fps":30,"length":L,"music":mus,"beat":{"bpm":88.04,"period":0.6815,"offset":0},"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
    return e
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],e['length'])
