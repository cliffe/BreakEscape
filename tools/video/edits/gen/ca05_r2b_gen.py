import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
V5='/home/cliffe/video-takes-local/ca05/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r2, built r2, cuts re-pinned from full-res decodes (30 Nov)"}
def mk(x,y,w,h,color,**k):
    m={"x":x,"y":y,"w":w,"h":h,"color":color}; m.update(k); return m
def ins(src,fr_,to,at,label="ADDRESS BAR"):
    return {"src":src,"from":fr_,"to":to,"label":label,"at":at}
def build(narrow):
    shots=[]
    def add(s): shots.append(s)
    def gp(id,dur,file,tin,chip,seat,framing,note,gain=-60,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    # hook: Darren, bubble up
    room={"16:9":fr(730/1920,555/1080,2),"9:16":fr(600/1920,570/1080,1.125),"1:1":fr(600/1920,650/1080,2)}
    gp("hook",4.40,"t07_darren_prompt.trimmed.mkv",5.72,"OFFICE","full",room,"t07 Darren at his desk, bubble whole and up for the shot (take 5.533 to 11.133)",0,
       {"audio":dlg,"dialogue":True,"caption_breaks":True,"caption":{"16:9":False,"9:16":False,"1:1":False},
        "lines":[{"start":0.30,"end":4.10,"text":"Voicemail's come through\nby email. Signing in\nto hear it."}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Fake sign-in pages","company":"Quayholt Insurance","stripe":S},"duration":6.0})
    # topic: the finished copy
    if narrow:
        tf={"16:9":fr(674/1920,470/1080,2),"9:16":fr(.5,570/1080,1.125),"1:1":fr(.5,380/1080,2)}
        gp("topic",5.10,"t03b_page_builder_narrow_v3.trimmed.mkv",8.80,"PAGE BUILDER","full",tf,"t03b v3 finished copy: Quayholt logo, Session expired, fields, padlock, quayholt-sso.example (padlock from take 8.733); step row hidden by CSS")
    else:
        tf={"16:9":fr(674/1920,470/1080,2),"9:16":fr(.5,570/1080,1.125),"1:1":fr(674/1920,470/1080,2)}
        gp("topic",5.10,"t03_page_builder_v3.trimmed.mkv",9.10,"PAGE BUILDER","full",tf,"t03 v3 finished copy, padlock up from take 9.000; step row out of the window")
    add({"id":"red_card","type":"card","style":"ca","chapter":"attack","duration":2.958,"join":{"type":"seam"},"text":["You build the fake page"],"spoiler":sp("Attack chapter card, title only")})
    # research
    rf={"16:9":fr(.5,480/1080,3),"9:16":fr(.5,0.48,1.125),"1:1":fr(.5,0.50,2)}
    gp("research",3.955,"t02b_research_narrow.trimmed.mkv",3.467,"RESEARCH","attack",rf,"t02b Quayholt Company news in a narrow column, highlighted and Noted (take 5.900); first frame is the news page (take 3.467)")
    # build
    if narrow:
        # address pick 6.700 and padlock 8.733 in the take: padlock lands at shot 5.2 (trailer 27.61)
        bf={"16:9":fr(.5,.5,1),"9:16":fr(.5,0.50,1.125),"1:1":fr(.5,0.54,1)}
        s=gp("build",7.387,"t03b_page_builder_narrow_v3.trimmed.mkv",3.533,"PAGE BUILDER","attack",bf,"t03b v3 builder: Quayholt (take 5.967), quayholt-sso.example (6.700), secure padlock (8.733); step row hidden by CSS")
        s["insets"]=[ins({"x":716,"y":234,"w":480,"h":36},3.0,7.387,{"1:1":{"x":60,"y":120,"scale":2}})]
    else:
        bf={"16:9":fr(.5,.5,1),"9:16":fr(.5,570/1080,1.125),"1:1":fr(.5,.5,1)}
        s=gp("build",7.387,"t03_page_builder_v3.trimmed.mkv",3.80,"PAGE BUILDER","attack",bf,"t03 v3 builder: Quayholt (take 5.100), quayholt-sso.example (6.800), secure padlock (9.000); step row masked at 16:9")
        s["masks"]=[mk(398,164,488,37,"#171d30",aspects=["16:9"])]
        s["insets"]=[ins({"x":404,"y":228,"w":270,"h":58},2.8,7.387,{"16:9":{"x":404,"y":720,"scale":2}})]
    # send, reply
    sf={"16:9":fr(966/1920,792/1080,2),"9:16":fr(770/1920,596/1080,1.125),"1:1":fr(770/1920,792/1080,2)}
    gp("send",3.16,"t02_attack_run.trimmed.mkv",43.24,"THE EMAIL","attack",sf,"t02 compose lower half: sign-on chip, ask line, Link attached (take 44.667), Send; result panel (46.500) not in the cut")
    pf={"16:9":fr(1146/1920,350/1080,3),"9:16":fr(0.55,490/1080,1.6875),"1:1":fr(0.55,350/1080,3)}
    gp("reply",3.955,"t02_attack_run.trimmed.mkv",53.40,"THE EMAIL","attack",pf,"t02 reader pane: Select a message, then Hana's reply (take 54.233); flip panel (57.467) not in the cut")
    # niamh
    nf={"16:9":fr(.5,.5,1),"9:16":fr(.708333,.472222,1.125),"1:1":fr(.692708,.5,1)}
    if narrow: nm=[mk(790,892,1130,168,"#171919")]
    else: nm=[mk(0,892,1920,168,"#171919"),mk(1871,13,40,7,"#000000"),mk(1871,20,40,30,"#434d54")]
    gp("niamh",4.885,"t04_niamh_flip.trimmed.mkv",11.60,"TRAINING ROOM","full",nf,"t04 Niamh person-chat, game bar masked, sentence 2 only, burned caption (take 11.904 to 16.107)",0,
       {"audio":dlg,"masks":nm,"dialogue":True,"caption_breaks":True,"caption":{"16:9":True,"9:16":True,"1:1":True},
        "lines":[{"start":0.30,"end":2.40,"text":"Now take the other seat\nand check the pages"},{"start":2.40,"end":4.51,"text":"that land behind links\nlike yours."}]})
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":3.30,"join":{"type":"seam"},"text":["Now it lands on you"],"spoiler":sp("Defend chapter card, title only (a flip into a card is lint-forbidden, so seam)")})
    # sign-in pages
    if narrow:
        T="t05d_pages_sso_narrow.trimmed.mkv"; o1,o2,r1_,re_=12.567,18.867,24.133,24.133
        lf={"16:9":fr(980/1920,0.30,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,380/1080,2)}
        pg={"16:9":fr(980/1920,380/1080,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,700/1080,2)}
        isrc={"x":731,"y":524,"w":340,"h":40}; iat={"9:16":{"x":30,"y":930,"scale":3},"1:1":{"x":30,"y":190,"scale":3}}
    else:
        T="t05c_pages_sso.trimmed.mkv"; o1,o2,r1_,re_=12.500,18.733,23.967,23.967
        lf={"16:9":fr(980/1920,0.30,2),"9:16":fr(.5,.5,1.125),"1:1":fr(980/1920,380/1080,2)}
        pg=dict(lf); pg["16:9"]=fr(980/1920,380/1080,2)
        isrc={"x":844,"y":192,"w":340,"h":40}; iat={"16:9":{"x":688,"y":170,"scale":3}}
    CH="SIGN-IN PAGES"
    gp("list",4.60,T,o1-4.60,CH,"defend",lf,"t05c/t05d five rows, quayholt-sso.example at the top with the focus outline; tally and verdicts hidden by CSS")
    s=gp("fake",4.20,T,o1,CH,"defend",pg,"row 1 opened (first frame at the screen change): Quayholt Single Sign-On, Padlock, Certificate, address on one line")
    s["insets"]=[ins(isrc,0.3,4.20,iat)]
    gp("real",3.95,T,o2,CH,"defend",pg,"row 2 opened: the real sign-in, address https://sso.quayholt.example/login, Try your password manager in frame, never pressed")
    s=gp("lesson",6.00,T,r1_,CH,"defend",pg,"row 1 reopened: the address line magnified, no verdict row, no tally")
    s["insets"]=[ins(isrc,0.0,6.00,iat)]
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Fake sign-in pages","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","wordmark":["HACKTIVITY","CYBER AWARE"],
      "layout":{"1:1":{"mark_y":0.08}},"only":["The only security awareness","training where you play","the attacker first."],"only_pos":"top",
      "alsoInside":["Approving phone prompts","Hover before you click","What your company publishes"],
      "timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0},"stages":{"split":6.025}},"duration":9.65})
    D={"v1":5.112,"t1":3.384,"v2":2.400,"v3":2.544,"v4":2.328,"v4b":1.968,"n2":1.152,"v5":2.016,"n1":1.920,"v8a":2.760,"n4":2.544,"v8b":1.728,"n5":1.752,"n3":3.456,"only":4.752,"cta":3.048}
    def v(id,start,text,cap,f,**k):
        d={"id":id,"start":start,"end":round(start+D[id],3),"text":text,"caption":cap,"file":f}; d.update(k); return d
    vo=[v("v1",4.60,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V5+"v1.mp3"),
        v("t1",10.60,"A copied sign-in page catches your password.","A copied sign-in page\ncatches your password.",V5+"t1.mp3"),
        v("v2",15.70,"First, you play the attacker.","First, you play\nthe attacker.",V5+"v2.mp3"),
        v("v3",18.658,"The company's own news gives you a reason.","The company's own news\ngives you a reason.",V5+"v3.mp3"),
        v("v4",22.613,"Build the page from ready-made parts.","Build the page from\nready-made parts.",V5+"v4.mp3"),
        v("v4b",25.33,"Choose the address it would live at.","Choose the address\nit would live at.",V5+"v4b.mp3"),
        v("n2",27.61,"Add a padlock.","Add a padlock.",V5+"n2.mp3"),
        v("v5",30.00,"Email the link to Hana.","Email the link to Hana.",V5+"v5.mp3"),
        v("n1",34.06,"Her password is yours.","Her password is yours.",V5+"n1.mp3"),
        v("v8a",42.00,"Five pages, each behind a link.","Five pages,\neach behind a link.",V5+"v8a.mp3"),
        v("n4",45.30,"One sits at the address you chose.","One sits at the address\nyou chose.",V5+"n4.mp3"),
        v("v8b",49.90,"Every one has a padlock.","Every one has a padlock.",V5+"v8b.mp3"),
        v("n5",54.10,"The real one looks the same.","The real one looks the same.",V5+"n5.mp3"),
        v("n3",58.05,"Before you type a password, read the address bar.","Before you type a password,\nread the address bar.",V5+"n3.mp3"),
        v("only",64.75,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",70.075,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    base=json.load(open(R+'ca11_trailer_r3.json'))
    L=73.5
    return {"mission":"ca05","id":"ca05_trailer_r2b"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca05 trailer, round 2b ("+("narrow take files for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca05_trailer_r2b_narrow.json)"),
       "script":{"heading":"ca05 trailer script r2 (Fake sign-in pages)","owner_card":"none yet","brief":"See docs/video/scripts/ca05_trailer_script_r2.md and tmp/handover/ca0/ca05_r2_build_HANDOVER.md. Takes t07, t03/t03b v3, t02b, t02, t04, t05c/t05d; Sulafat_v2 VO. Total 73.50 s."},
       "fps":30,"length":L,
       "music":{"track":"PeaceFolk/Quietly Cinematic.mp3","analysis":"quietly_cinematic_75.json","start":27.183,"length":L,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":base["beat"],"duck":base["duck"],"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"ATTACKER","defend":"DEFENDER"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
