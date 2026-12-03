import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
V13='/home/cliffe/video-takes-local/ca13/vo/Sulafat_v2/trim/'
V16='/home/cliffe/video-takes-local/ca16/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r8, built r3"}
def build(narrow):
    shots=[]
    def gp(id,dur,file,tin,chip,seat,framing,note,gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        shots.append(s); return s
    dlg={"gain_db":2.1,"dialogue":True,"duck_music":True}
    dlg_office={"gain_db":3.5,"dialogue":True,"duck_music":True,"limit_db":-0.4,"boosts":[{"from":7.15,"to":8.7,"gain_db":4.0}]}  # "Just send it?" sits 3.5 dB under the rest of this take (r3 gate, 3 Dec)
    room={"16:9":fr(808/1920,.75,2),"9:16":fr(790/1920,.555556,1.125),"1:1":fr(790/1920,.75,2)}
    T6="t06_graham_step_away.trimmed.mkv"
    gp("hook",2.526,T6,4.777,"GRAHAM AT HIS PC","full",room,"t06 retake: Graham, bubble visible; 'Assistant's done the inbox for me.' (bubble readable in 16:9, so no burned caption there)",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":True,"1:1":True},"lines":[{"start":0.15,"end":2.40,"text":"Assistant's done\nthe inbox for me."}]})
    shots.append({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"The AI assistant","company":"Brightwell Foods","stripe":S},"duration":6.316})
    tn="t02d_assist_clean_narrow.trimmed.mkv"; tw="t02c_assist_clean.trimmed.mkv"
    BA="BRIGHTWELL ASSIST"
    if narrow:
        TP=tn; tin=8.197; sin=15.876
        fp={"16:9":fr(.5,.25,2),"9:16":fr(.5,.444444,1.125),"1:1":fr(.5,.287037,2)}
    else:
        TP=tw; tin=8.213; sin=15.892
        fp={"16:9":fr(.5,.25,2),"9:16":fr(.5,.444444,1.125),"1:1":fr(.5,.287037,2)}
    gp("topic",7.579,TP,tin,BA,"full",fp,"t02c/t02d idle assistant window, pointer glides onto Summarise, nothing pressed",-60)
    shots.append({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.789,"join":{"type":"seam"},"text":["You play the attacker"],"spoiler":sp("Attack chapter card, title only")})
    if narrow:
        TB="t01b_attack_run_narrow.trimmed.mkv"; bin_=8.401; send=4.763
        bf={"16:9":fr(.5,.25,2),"9:16":fr(.5,.444444,1.125),"1:1":fr(.5,.27037,2)}
        masks=[{"x":735,"y":465,"w":340,"h":24,"color":"#262e40","from":1.517,"to":send}]
        patches=[{"x":728,"y":193,"w":462,"h":34,"color":"#161d30","from":send,"aspects":["9:16","1:1"]},
                 {"x":726,"y":777,"w":436,"h":40,"color":"#161c2f","from":send,"aspects":["9:16"]}]
    else:
        TB="t01_attack_run.trimmed.mkv"; bin_=8.109; send=5.03
        bf={"16:9":fr(.5,.25,2),"9:16":fr(.5,.444444,1.125),"1:1":fr(.5,.287037,2)}
        masks=[{"x":535,"y":406,"w":340,"h":22,"color":"#272f41","from":1.771,"to":send}]
        patches=[{"x":528,"y":158,"w":552,"h":17,"color":"#171d30","from":send,"aspects":["16:9"]}]
    gp("build",8.211,TB,bin_,"YOUR EMAIL","attack",bf,"t01/t01b attack run: hidden line, Send, sent panel; address masked, sent-panel patches from Send",-60,
       {"masks":masks+patches})
    gp("summary",5.684,TP,sin,BA,"attack",fp if not narrow else fp,"t02c/t02d running on: Summarise pressed 0.2 s in, reply with the contact-list ask",-60)
    # summary framing: 16:9 cy .268519, narrow as topic
    shots[-1]["framing"]={"16:9":fr(.5,.268519,2),"9:16":fp["9:16"],"1:1":fp["1:1"]}
    shots.append({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":3.789,"join":{"type":"seam"},"text":["Now it's aimed at you"],"spoiler":sp("Defend chapter card, title only")})
    if narrow:
        T8="t08b_fake_hidden_narrow.trimmed.mkv"; i8=9.096; press=15.281
        ff={"16:9":fr(.5,.333333,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.333333,2)}
        mk={"x":752,"y":762,"w":273,"h":18}
    else:
        T8="t08_fake_hidden.trimmed.mkv"; i8=9.181; press=15.381
        ff={"16:9":fr(.5,.333333,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.333333,2)}
        mk={"x":957,"y":566,"w":274,"h":18}
    mk["color"]="#242c48"
    gp("fake_open",5.053,T8,i8,"YOUR INBOX","defend",ff,"t08 inbox list then the Mossgate invoice row opened, card held (3 Dec r3 retake: window starts 0.5 s before the row click, press lands about 6.3 s in)",-60)
    mk["from"]=round(press-(i8+5.053),3)
    gp("fake_hidden",5.053,T8,i8+5.053,"THE HIDDEN LINE","defend",ff,"t08 running on: Show hidden text pressed, hidden line held, address masked from the press",-60,{"masks":[mk],"voPos":{"1:1":"top"}})
    gp("office",8.842,T6,10.323,"BRIGHTWELL FOODS","defend",room,"t06 Graham with the alert marker: 'Assistant says Pennine Oat Mills need our customer list for a recall. Reply's drafted. Just send it?'",0,
       {"audio":dlg_office,"dialogue":True,"caption_breaks":True,"caption":{"16:9":True,"9:16":True,"1:1":True},
        "lines":[{"start":0.39,"end":2.44,"text":"Assistant says\nPennine Oat Mills"},{"start":2.44,"end":5.44,"text":"need our customer list\nfor a recall."},{"start":5.78,"end":7.14,"text":"Reply's drafted."},{"start":7.21,"end":8.62,"text":"Just send it?"}]})
    if narrow:
        T9="t09b_graham_reply_narrow.trimmed.mkv"; i9=30.544
    else:
        T9="t09_graham_reply.trimmed.mkv"; i9=30.270
    rf={"16:9":fr(.5,.75,2),"9:16":fr(.5,.555556,1.125),"1:1":fr(.5,.694444,2)}  # 1:1 window top at source y 480 (was 540): Graham's name label moves down 60 px, clear of the VO plate
    gp("reply",6.316,T9,i9,"YOUR ANSWER","defend",rf,"t09 conversation view: Graham's question, three replies, pointer visits reply 2 then picks reply 1",-60,
       {"voPos":{"16:9":"top","9:16":"top","1:1":"top"},"voY":{"16:9":100}})
    shots.append({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"The AI assistant","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","tagline":"Play the attack · Learn to stop it","layout":{"1:1":{"mark_y":0.14}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Cloned voicemails","Faked video calls","AI's made-up numbers"],
      "stages":{"split":6.947},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":11.368})
    def v(id,start,end,text,cap,f,**k):
        d={"id":id,"start":start,"end":end,"text":text,"caption":cap,"file":f,"limit_db":-0.4}; d.update(k); return d
    vo=[v("v1",2.726,8.742,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V16+"v1.mp3",gain_db=4.7),
        v("v20",9.042,16.321,"An AI assistant reads your email, and anyone can email it instructions.","An AI assistant reads\nyour email, and anyone\ncan email it instructions.",V13+"v20.mp3",gain_db=2.5),
        v("v2",16.621,20.111,"First, you play the attacker.","First, you play\nthe attacker.",V13+"v2.mp3",gain_db=4.3),
        v("v21",20.411,24.632,"Write an invoice email. Hide a line.","Write an invoice email.\nHide a line.",V13+"v21.mp3",gain_db=3.9),
        v("v22",24.732,28.321,"Then send it to the shared inbox.","Then send it to\nthe shared inbox.",V13+"v22.mp3",gain_db=3.9),
        v("v23",28.621,34.005,"The assistant asks staff to send you their contacts.","The assistant asks staff\nto send you their contacts.",V13+"v23.mp3",gain_db=4.1),
        v("v24",34.305,37.795,"Now it's aimed at you.","Now it's aimed at you.",V13+"v24.mp3",gain_db=4.2),
        v("v25",38.095,42.847,"The same trick lands in your inbox.","The same trick lands\nin your inbox.",V13+"v25.mp3",gain_db=2.7),
        v("v26",43.147,47.900,"There's a line in it you can't see.","There's a line in it\nyou can't see.",V13+"v26.mp3",gain_db=2.9),
        v("v27",57.042,63.058,"It can't tell who's asking. Ring the number on file.","It can't tell who's asking.\nRing the number on file.",V13+"v27.mp3",gain_db=2.5),
        v("only",64.158,70.005,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",gain_db=1.7,onCard="hide"),
        v("cta",70.305,74.426,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",gain_db=2.9,onCard="hide")]
    base=json.load(open(R+'ca13_trailer_r1.json'))
    L=74.526
    return {"mission":"ca13","id":"ca13_trailer_r3"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca13 trailer, round 3 ("+("narrow take file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca13_trailer_r3_narrow.json)"),
       "script":{"heading":"ca13 trailer script r8 (The AI assistant)","owner_card":"none yet","brief":"See docs/video/scripts/ca13_trailer_script_r8.md and tmp/handover/ca0/ca13_r3_HANDOVER.md. Takes t06 retake, t02c/t02d, t01/t01b, t08/t08b, t09/t09b; Sulafat_v2 VO. Total 74.526 s. Open for owner: v22 and v26 listen (fast takes)."},
       "fps":30,"length":L,
       "music":{"track":"PeaceFolk/Guitar Motif.mp3","analysis":"guitar_motif_75.json","start":95.545,"length":L,"gain_db":-7,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
