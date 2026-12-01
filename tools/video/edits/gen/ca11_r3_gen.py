import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca11/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r5, built r3"}
CAP3={"16:9":True,"9:16":True,"1:1":True}
TOP={"16:9":"top","9:16":"top","1:1":"top"}
def ins(src,frm,to,at,label=None,scale=2):
    d={"src":src,"from":frm,"to":to,"at":{k:{"x":v[0],"y":v[1],"scale":(v[2] if len(v)>2 else scale)} for k,v in at.items()}}
    if label: d["label"]=label
    return d
def build(narrow):
    shots=[]
    def add(s): shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,gain=-6,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    # room framing (Yusuf at about (684,520))
    rf={"16:9":fr((385+480)/1920,.5,2),"9:16":fr((414+270)/1920,480/1080,1.125),"1:1":fr((414+270)/1920,520/1080,2)}
    gp("hook",2.30,"t01b_yusuf_monday_bark.trimmed.mkv",2.136,"CARRHOLME SERVICES","full",rf,"t01b Yusuf's Monday bark sentence 1, cut on audio onset 2.336, bubble hidden, burned caption",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":CAP3,"lines":[{"start":0.20,"end":2.10,"text":"That Monday email\nwas mine."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Misdirected data","company":"Carrholme Services","stripe":S},"duration":5.80})
    # notepad take t03n: 9:16 and 1:1 crop window x420-1500, re-keyed to the 29 Nov UI take
    wx=0.5
    nf={"16:9":fr(.5,.5,1),"9:16":fr(wx,.5,.5625),"1:1":fr(wx,.5,1)}
    N="t03n_notepad_run.trimmed.mkv"; HB="HOLLINSBROOK HOUSE"
    gp("topic",5.933,N,4.418,HB,"full",nf,"t03n first screen (first_screen+0.087), email card and three steps, nothing picked",-60)
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":3.296,"join":{"type":"seam"},"text":["An email that isn't yours"],"spoiler":sp("Attack chapter card, title only")})
    gp("goal",4.615,N,10.351,HB,"attack",nf,"t03n goal line (first_screen+6.02), inset on the goal text",-60,
       {"insets":[ins({"x":410,"y":104,"w":540,"h":26},0.3,4.615,{"16:9":(700,690,1.5),"9:16":(0,180),"1:1":(0,540)})]})
    gp("pad",3.955,N,15.048,HB,"attack",nf,"t03n Priya row picked at 0.3 s, four cells jotted, inset on the pad",-60,
       {"insets":[ins({"x":422,"y":632,"w":440,"h":160},0.9,3.955,{"16:9":(880,640,1.5),"9:16":(0,60),"1:1":(0,530)})]})
    gp("call",3.955,N,19.128,HB,"attack",nf,"t03n Ring Payroll, call 1 reveals line by line to the stall at Home postcode, inset on the two stall lines",-60,
       {"voPos":TOP,"insets":[ins({"x":862,"y":948,"w":540,"h":70},2.6,3.955,{"16:9":(420,450),"9:16":(0,1560),"1:1":(0,300)})]})
    gp("land",5.274,N,23.55,HB,"attack",nf,"t03n swap Rate for postcode (in at 23.55 so the landed panel holds about 1 s), second call, landed block, inset keyed to the landed mark",-60,
       {"voPos":{"16:9":"bottom","9:16":"top","1:1":"top"},"insets":[ins({"x":860,"y":800,"w":620,"h":158},4.35,5.274,{"16:9":(420,90,1.5),"9:16":(13,1560,1.7),"1:1":(13,300,1.7)})]})
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":3.955,"join":{"type":"seam"},"text":["Wednesday: the sender's desk"],"spoiler":sp("Defend chapter card, title only")})
    CL="CARE LAUNDRY DESK"
    if narrow:
        T="t06b_inbox_list_narrow.trimmed.mkv"
        f={"16:9":fr(.5,.5,1),"9:16":fr(.5,.5,.5625),"1:1":fr(.5,.5,1)}
        rowsrc={"x":540,"y":178,"w":276,"h":56}
        rowat={"9:16":(250,240),"1:1":(440,300)}
        tell=[ins({"x":841,"y":341,"w":520,"h":42},0.6,5.274,{"9:16":(20,200),"1:1":(20,80)})]
        fake=[ins({"x":841,"y":317,"w":525,"h":42},0.4,1.7,{"9:16":(15,200),"1:1":(15,80)}),
              ins({"x":880,"y":214,"w":440,"h":30},1.7,3.955,{"9:16":(100,200),"1:1":(100,80)})]
        kf=f
    else:
        T="t06_inbox_list.trimmed.mkv"
        f={"16:9":fr(.5,.5,1),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)}
        rowsrc={"x":520,"y":178,"w":290,"h":56}
        rowat={"16:9":(835,300)}
        tell=None; fake=None
        kf={"16:9":fr(.5,(170+270)/1080,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,1)}
    gp("list",4.614,T,0.805,CL,"defend",f,"t06 inbox list, six rows, nothing selected, inset on the 08:52 row",-60,
       {"insets":[ins(rowsrc,0.3,4.614,rowat)]})
    e1={"insets":tell} if tell else None
    gp("key",5.274,T,5.419,CL,"defend",kf,"t06 08:52 card from Yusuf: 'Since it's gone, do we still need to tell anyone?'",-60,e1)
    gp("fake",3.955,T,10.732,CL,"defend",kf,"t06 09:35 look-alike quoting Priya's row, From address",-60,{"insets":fake} if fake else None)
    gp("end",10.547,"t09_yusuf_finished.trimmed.mkv",3.452,"CARRHOLME SERVICES","full",rf,"t09 Yusuf seated: 'Sam said he'd deleted it, so it felt finished. It isn't.' then principle; bubble hidden, burned captions",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":CAP3,"lines":[{"start":0.20,"end":4.10,"text":"Sam said he'd deleted it,\nso it felt finished."},{"start":4.10,"end":5.25,"text":"It isn't."}]})
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Misdirected data","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","layout":{"1:1":{"mark_y":0.04}},"wordmark":["HACKTIVITY","CYBER AWARE"],
      "only":["The only security awareness","training where you play","the attacker first."],"alsoInside":["Send only what's needed","Same name, wrong address","Bank-change notices"],
      "stages":{"split":6.59},"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0}},"duration":10.64})
    def v(id,start,dur,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+dur,3),"text":text,"caption":cap,"file":f}; d.update(k); return d
    vo=[v("v1",2.50,5.112,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",VO+"v1.mp3"),
        v("v1b",8.30,3.672,"Misdirected data: details sent to the wrong person.","Misdirected data: details\nsent to the wrong person.",VO+"v1b.mp3"),
        v("v2",14.23,1.680,"First, you're the stranger.","First, you're the stranger.",VO+"v2.mp3"),
        v("v3",17.53,2.832,"Get someone's Friday pay sent to you.","Get someone's\nFriday pay sent to you.",VO+"v3.mp3"),
        v("v4",22.14,2.976,"Pick four details. Then ring Payroll.","Pick four details.\nThen ring Payroll.",VO+"v4.mp3"),
        v("v5",26.10,1.968,"Miss one, they tell you which.","Miss one,\nthey tell you which.",VO+"v5.mp3"),
        v("v6",30.85,3.264,"Three details. Friday's pay comes to you.","Three details.\nFriday's pay comes to you.",VO+"v6.mp3"),
        v("v7",35.73,2.040,"Then work the desk that sent it.","Then work the desk\nthat sent it.",VO+"v7.mp3"),
        v("v8",39.28,2.088,"Now you know what that file's worth.","Now you know\nwhat that file's worth.",VO+"v8.mp3"),
        v("v9",44.20,3.144,"Sam says he's deleted it. Still tell anyone?","Sam says he's deleted it.\nStill tell anyone?",VO+"v9.mp3"),
        v("v10",49.27,3.072,"Her real details. A fake sender.","Her real details.\nA fake sender.",VO+"v10.mp3"),
        v("v11",58.50,2.808,"Tell your data protection officer the same day.","Tell your\ndata protection officer\nthe same day.",VO+"v11.mp3"),
        v("only",64.47,4.752,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",70.26,3.048,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    for s in shots:
        if s.get("insets") is None: s.pop("insets",None)
    base=json.load(open(R+'ca11_trailer_r1.json'))
    L=74.113
    return {"mission":"ca11","id":"ca11_trailer_r3"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca11 trailer, round 3 ("+("narrow take file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca11_trailer_r3_narrow.json)"),
       "script":{"heading":"ca11 trailer script r5 (Misdirected data)","owner_card":"none yet","brief":"See docs/video/scripts/ca11_trailer_script_r5.md, docs/video/takes_ca11.md (28 Nov captures, r2 departures) and tmp/handover/ca0/ca11_edit_HANDOVER.md. Takes t01b, t03n, t06/t06b, t09; Sulafat_v2 VO. Total 74.113 s."},
       "fps":30,"length":L,
       "music":{"track":"PeaceFolk/Quietly Cinematic.mp3","analysis":"quietly_cinematic_75.json","start":26.992,"length":L,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
