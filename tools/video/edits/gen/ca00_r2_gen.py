"""ca00 trailer r2 edit lists (script docs/video/scripts/ca00_trailer_script_r2.md, R3 clean). Writes ca00_trailer_r2.json (16:9) and
ca00_trailer_r2_narrow.json (9:16 and 1:1; differs only in the t03b take for the four card shots)."""
import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
V='/home/cliffe/video-takes-local/ca00/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
B=0.6592
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r2 (R3 clean), built r2"}
def mk(x,y,w,h,frm=None,to=None,aspects=None,color="#000000"):
    m={"x":x,"y":y,"w":w,"h":h,"color":color}
    if frm is not None: m["from"]=frm
    if to is not None: m["to"]=to
    if aspects: m["aspects"]=aspects
    return m
def build(narrow):
    shots=[]
    def gp(id,beats,file,tin,chip,seat,framing,note,gain=-6,extra=None,dur=None):
        d=dur if dur is not None else round(beats*B,3)
        s={"id":id,"type":"gameplay","duration":d,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+d,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        shots.append(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    nocap={"16:9":False,"9:16":False,"1:1":False}
    # chat shots: full frame in 16:9; window x 340-1420 (bar text starts x 360) in 9:16 (scale 0.5625) and 1:1 (scale 1)
    chat={"16:9":fr(.5,.5,1),"9:16":fr(.458333,.5,.5625),"1:1":fr(.458333,.5,1)}
    hud=mk(0,0,1200,20); skip=mk(1377,972,185,68); xbtn=mk(1874,0,46,60)
    def chatmasks(*more): return [hud,skip,xbtn]+list(more)
    infl=mk(355,700,350,190)
    T3="t03b_brief_cards_narrow.trimmed.mkv" if narrow else "t03_brief_cards.trimmed.mkv"
    cardf={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,2)}
    # hook: Darren, whole bar line, out 6.705 (script: full-decode check)
    HOOK_IN=3.067; HOOK_D=round(6.705-HOOK_IN,3); LOST=round(6*B-HOOK_D,3)  # in 3.067 (Darren from 3.033; 0.28 s of map cut), out 6.705 unchanged; the lost time goes to the open card, which starts earlier
    gp("hook",6,"t02_darren_hello.trimmed.mkv",HOOK_IN,"THE TEAM","full",chat,"t02 Darren Price: 'Welcome aboard. Good to have you on the floor with us.' game bar is the caption in every aspect",0,
       {"audio":dlg,"dialogue":True,"caption":nocap,"masks":chatmasks(),"lines":[{"start":0.125,"end":3.10,"speaker":"Darren","text":"Welcome aboard. Good to have you on the floor with us."}]},HOOK_D)
    shots.append({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"How it works","company":"Quayholt Insurance","stripe":S},"duration":round(9*B+LOST,3)})
    gp("how",9,T3,10.44,"THE BRIEF","full",cardf,"t03/t03b card 2 How it works, 'In most episodes you play the attacker'",-60)
    # research
    rf={"16:9":fr(860/1920,570/1080,2),"9:16":fr(958/1920,.5,.5625),"1:1":fr(958/1920,.5,1)}
    gp("research",6,"t04_osint_note.trimmed.mkv",4.95,"FROM A LATER EPISODE","attack",rf,"ca12 t04 Friendface profile, post pinned and Noted (green Noted box from 6.80); action shot, no inset",-6)
    # pretext
    pf={"16:9":fr(.5,315/1080,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
    d=round(4*B,3)
    s=gp("pretext",4,"t05_pretext_card.trimmed.mkv",5.30,"FROM A LATER EPISODE","attack",pf,"ca12 t05 pretext card: aim, found detail, three cover-story lines, recipient picked; 9:16 and 1:1 inset of cover-story line 2",-6)
    s["insets"]=[{"src":{"x":686,"y":375,"w":512,"h":25},"from":0,"to":d,"label":"COVER STORY","at":{"9:16":{"x":28,"y":290,"scale":2},"1:1":{"x":28,"y":700,"scale":2}}}]
    # call + door: one stretch of t06r
    s=gp("call",4,"t06r_the_call.trimmed.mkv",15.30,"FROM A LATER EPISODE","attack",chat,"ca12 t06r menu 2, second pick option 4 clicked at 16.633, then the player's own line in the bar (silent); masks: playtest name, Influence, HUD, Skip, X",-60,
       {"masks":chatmasks(infl,mk(355,955,185,40,frm=1.37)),"voPos":{"16:9":"top","9:16":"top","1:1":"top"}})
    gp("door",6,"t06r_the_call.trimmed.mkv",17.937,"FROM A LATER EPISODE","attack",chat,"ca12 t06r Delphine's portrait returns at 18.10, bar shows her whole line, toast Door unlocked: Studio (18.25-20.55)",0,
       {"audio":dlg,"dialogue":True,"caption":nocap,"masks":chatmasks(infl,mk(355,955,185,40,to=0.163)),"lines":[{"start":0.306,"end":3.194,"speaker":"Delphine","text":"Go on then. Studio's through the side door on your left."}]})
    # flip
    ff={"16:9":fr(.5,470/1080,2),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
    d=round(6*B,3); fin=19.705
    s=gp("flip",6,"t07_flip.trimmed.mkv",fin,"FROM A LATER EPISODE","defend",ff,"ca12 t07 'Now you're the one on the desk' card to 21.867 then the Defend panel; out 23.66 before the panel closes at 23.70; 9:16 and 1:1 inset of body line 1",-60)
    s["insets"]=[{"src":{"x":600,"y":548,"w":370,"h":26},"from":round(21.90-fin,3),"to":d,"label":"DEFEND","at":{"9:16":{"x":150,"y":290,"scale":2},"1:1":{"x":150,"y":200,"scale":2}}}]
    gp("real",9,T3,19.49,"THE BRIEF","full",cardf,"t03/t03b card 3 Nothing real is asked for",-60)
    gp("record",10,T3,26.97,"THE BRIEF","full",cardf,"t03/t03b card 4 What we record, and who sees it",-60)
    rmf={"16:9":fr(.45,.5,1),"9:16":fr(.45,.5,.5625),"1:1":fr(.45,.5,1)}
    gp("room",6,"t01_room_wide.trimmed.mkv",0.90,"THE TRAINING ROOM","full",rmf,"t01 Quayholt training room, Anjali, Darren and Niamh; Niamh rises at 4.25",-6)
    gp("habit",8,T3,36.40,"THE BRIEF","full",cardf,"t03/t03b card 6 The habit to keep",-60)
    gp("anjali_end",10,"t05_anjali_end.trimmed.mkv",3.45,"THE TEAM","full",chat,"t05 Anjali Rao: 'That's you set...' whole line in the bar in every aspect",0,
       {"audio":dlg,"dialogue":True,"caption":nocap,"masks":chatmasks(),"lines":[{"start":0.26,"end":6.27,"speaker":"Anjali","text":"That's you set. Start your first episode whenever you're ready, and report anything that doesn't sit right."}]})
    shots.append({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"How it works","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","wordmark":["HACKTIVITY","CYBER AWARE"],
        "layout":{"1:1":{"mark_y":0.08}},"only":["The only security awareness","training where you play","the attacker first."],"only_pos":"top",
        "alsoInside":["Why anyone targets you","Report when unsure"],"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0},"stages":{"split":6.15}},"duration":9.75})
    # cue times from the cumulative shot starts
    st={}; t=0.0
    for s in shots: st[s["id"]]=round(t,3); t+=s["duration"]
    def dur(f):
        import subprocess
        return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f]).decode())
    def v(id,shot,off,text,cap,f,**k):
        a=round(st[shot]+off,3); e={"id":id,"start":a,"end":round(a+dur(f),3),"text":text,"caption":cap,"file":f}; e.update(k); return e
    vo=[v("v1","open",round(0.2+LOST,3),"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V+"v1.mp3"),
        v("v2","how",0.2,"Most episodes start with you playing the attacker.","Most episodes start with\nyou playing the attacker.",V+"v2.mp3"),
        v("v4","research",0.2,"Research the company and its people.","Research the company\nand its people.",V+"v4.mp3"),
        v("v5","pretext",0.2,"Write the cover story.","Write the cover story.",V+"v5.mp3"),
        v("v6","call",0.2,"Make your approach.","Make your approach.",V+"v6.mp3"),
        v("v3","flip",0.2,"Then you take the other seat and defend.","Then you take the other\nseat and defend.",V+"v3.mp3"),
        v("n1","real",0.2,"The course never asks for your real password.","The course never asks for\nyour real password.",V+"n1.mp3"),
        v("n2","record",0.2,"Your organiser sees your name, email, progress and results.","Your organiser sees your\nname, email, progress\nand results.",V+"n2.mp3"),
        v("v10","room",0.2,"Every episode is set in a working office.","Every episode is set\nin a working office.",V+"v10.mp3"),
        v("v12","habit",0.2,"One habit: check it yourself, by a route you trust.","One habit: check it yourself\nby a route you trust.",V+"v12.mp3"),
        v("only","close",1.0,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta","close",6.35,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    L=round(sum(s["duration"] for s in shots),3)
    return {"mission":"ca00","id":"ca00_trailer_r2"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca00 trailer, round 2 ("+("narrow take file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca00_trailer_r2_narrow.json)"),
       "script":{"heading":"ca00 trailer script r2 (How it works)","owner_card":"none yet","brief":"See docs/video/scripts/ca00_trailer_script_r2.md and tmp/handover/ca0/ca00_r2_build_HANDOVER.md. Takes t01, t02, t03/t03b, t05_anjali_end, ca12 t04, t05, t06r, t07; Sulafat_v2 VO (v6, n1, n2 new)."},
       "fps":30,"length":L,
       "music":{"track":"PeaceFolk/Quietly Cinematic.mp3","analysis":"quietly_cinematic_75.json","start":25.864,"length":L,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":{"bpm":91.02,"period":B,"offset":0},"duck":{"db":-10,"attack":0.12,"release":0.3},"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=2,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
