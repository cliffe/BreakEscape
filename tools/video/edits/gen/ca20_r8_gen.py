"""ca20 trailer r8 edit lists (script docs/video/scripts/ca20_trailer_script_r8.md). Writes ca20_trailer_r8.json (16:9) and
ca20_trailer_r8_narrow.json (9:16 and 1:1; differs only in the t08n take for topic, pick_wifi and led)."""
import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
VO='/home/cliffe/video-takes-local/ca20/vo/Sulafat_v2/trim/'
V16='/home/cliffe/video-takes-local/ca16/vo/Sulafat_v2/trim/'
VOB='/home/cliffe/video-takes-local/ca_batch/vo/Sulafat_v2/trim/'
S='#6b4c9a'
B=0.6549
def fr(cx,cy,z): return {"cx":round(cx,6),"cy":round(cy,6),"zoom":z}
def sp(note): return {"reviewed":True,"shows_code":False,"shows_identity":False,"shows_ending":False,"keypad_partial":None,"note":note+" | CA: spoilers not an issue (owner) | script r8, built r8"}
def build(narrow):
    shots=[]
    add=shots.append
    def gp(id,dur,file,tin,chip,seat,framing,note,gain=-6,tab=None,extra=None):
        s={"id":id,"type":"gameplay","duration":dur,"join":{"type":"cut"},"source":{"file":file,"in":round(tin,3),"out":round(tin+dur,3)},"audio":{"gain_db":gain},"spoiler":sp(note),"seat":{"seat":seat,"chip":chip,"stripe":S},"framing":framing}
        if extra: s.update(extra)
        add(s); return s
    dlg={"gain_db":0,"dialogue":True,"duck_music":True}
    dlg0={"gain_db":-60,"dialogue":True,"duck_music":True}
    txt="A password typed into\nthe wrong Wi-Fi page."
    hf={"16:9":fr(.5,.5,1),"9:16":fr(.695833,.514815,1.125),"1:1":fr(.680208,.5,1)}
    cap={"16:9":False,"9:16":True,"1:1":True}
    mask=[{"x":0,"y":890,"w":1920,"h":190,"color":"#000000","aspects":["9:16","1:1"]}]
    T10="t10_zainab_wifi.trimmed.mkv"
    # hook: live to the last line-3 frame (29.667), then the picture is held to the window's end; take audio is gated to silence in the hold
    gp("hook",3.53,T10,26.137,"TARROWBY LOGISTICS","full",hf,"t10 Zainab line 3 clause (clause 26.337-28.944), live to 29.667, the last frame before line 4's subtitle; the game subtitle is the caption in 16:9; 9:16 and 1:1 burn the caption and mask the bar (text not whole in the window)",0,
       extra={"audio":dlg,"dialogue":True,"caption":cap,"masks":mask,"lines":[{"start":0.2,"end":3.53,"speaker":"Zainab","text":txt}]})
    gp("hook_hold",0.399,T10,29.667,"TARROWBY LOGISTICS","full",hf,"t10 picture held at 29.667 (freezeAt) for the rest of the 3.929 s window so line 4's subtitle and voice (29.940) never show; take audio at -60 dB",-60,
       extra={"freezeAt":29.667,"audio":dlg0,"dialogue":True,"caption":cap,"masks":mask,"lines":[{"start":0,"end":0.399,"speaker":"Zainab","text":txt}]})
    add({"preset":"ca-open","id":"open","join":{"type":"seam"},"voPos":{"1:1":"top"},"ca":{"title":"Working away from the office","company":"Tarrowby Logistics","stripe":S},"duration":round(10*B,3)})
    # t08 / t08n
    if narrow:
        T8="t08n_wifi_choice.trimmed.mkv"; ctext=13.301; pick=26.796; led_in=32.65
        pf={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,2)}
        lf={"16:9":fr(.5,.572222,2),"9:16":fr(.5,.555556,1.125),"1:1":fr(.5,.572222,2)}
    else:
        T8="t08_wifi_choice.trimmed.mkv"; ctext=13.787; pick=27.555; led_in=33.7
        pf={"16:9":fr(.5,.5,2),"9:16":fr(.5,.5,1.125),"1:1":fr(.5,.5,2)}
        lf={"16:9":fr(.5,.541667,2),"9:16":fr(.5,.555556,1.125),"1:1":fr(.5,.572222,2)}
    gp("topic",round(15*B,3),T8,ctext+0.1,"THE CAFÉ WI-FI","full",pf,"t08 choice card, situation text alone, option list hidden; hold from c4_text_done to the option appearing (10.6 s)",-60)
    gp("pick_wifi",round(7*B,3),T8,pick-2.62,"THE STRONGER NETWORK","full",pf,"t08 one option under the situation, pick lands 2.62 s after the cut (beat 35, 22.922 s), picked hold 1.96 s",-6)
    gp("led",round(10*B,3),T8,led_in,"WHERE IT LED","attack",lf,"t08 where-it-led page, the café Wi-Fi card alone (solo mark), tab YOUR CHOICES",-60)
    add({"id":"blue_card","type":"card","style":"ca","chapter":"defend","duration":round(5*B,3),"join":{"type":"seam"},"text":["Same trick, new place"],"spoiler":sp("Defend chapter card, title only")})
    # t09 wide card pane windows (same in all three aspects: the narrow aspects need the 540 px pane, 16:9 is offset right to keep the row list's tarrowby address out)
    wf=lambda: {"16:9":fr(1280/1920,.342593,2),"9:16":fr(1098/1920,.537037,1.125),"1:1":fr(1098/1920,.342593,2)}
    T9="t09_wifi_defend.trimmed.mkv"
    gp("list",round(13*B,3),T9,5.4,"THE HOTEL WI-FI","defend",wf(),"t09 hotel Wi-Fi item: Haverbridge Lodge Guest and FREE, note Already selected for you; hold 5.233-14.303",-60,extra={"join":{"type":"seam"}})
    gp("page_fake",round(8*B,3),T9,14.75,"THE PAGE IT OPENS","defend",wf(),"t09 fake sign-in page: Free Wi-Fi sign-in, Work email, Work password; address text transparent in the take; hold 14.655-20.458",-60)
    gp("page_real",round(9*B,3),T9,20.85,"THE CAFÉ'S OWN PAGE","defend",wf(),"t09 café's own page: tick to accept the terms; hold 20.805-27.151",-60)
    add({"id":"lesson","type":"card","style":"ca","seat":"defend","duration":round(7*B,3),"join":{"type":"cut"},"text":["No Wi-Fi page needs","your work password"],"spoiler":sp("Lesson card, defend tint")})
    add({"preset":"ca-close","id":"close","join":{"type":"seam"},"ca":{"name":"Working away from the office","hacktivity":"Hacktivity","cta":"Learn on Hacktivity.co.uk","wordmark":["HACKTIVITY","CYBER AWARE"],
      "layout":{"1:1":{"mark_y":0.14}},"only":["The only security awareness","training where you play","the attacker first."],"only_pos":"top",
      "alsoInside":["Screens read on trains","Calls overheard in queues","Lost work devices"],"timing":{"slide_end":0.4,"shrink_end":0.8,"text":0.8,"url":0.9,"tag":1.0},"stages":{"split":7.859}},"duration":12.749})
    def v(id,start,end,text,cap,f=None,**k):
        d={"id":id,"start":round(start,3),"end":round(end,3),"text":text,"caption":cap}
        if f: d["file"]=f
        d.update(k); return d
    vo=[v("v1",4.129,9.241,"Hacktivity Cyber Aware: Security awareness training you can play.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.",V16+"v1.mp3"),
        v("v21",10.678,12.286,"Here's the scammer's trick.","Here's the scammer's trick.",VO+"v21.mp3"),
        v("v20a",12.786,15.138,"Name a network after the café.","Name a network\nafter the café.",VO+"v20a.mp3"),
        v("v20b",15.638,18.158,"Wait for a work password.","Wait for a work password.",VO+"v20b.mp3"),
        v("v22",20.502,22.786,"The stronger signal wins.","The stronger signal wins.",VO+"v22.mp3"),
        v("v22b",22.786,24.786,"You sign in.","You sign in."),
        v("v23",25.086,27.214,"It was never the café's.","It was never the café's.",VO+"v23.mp3"),
        v("v23b",27.214,31.335,"By mid-afternoon, someone signed in as you.","By mid-afternoon,\nsomeone signed in as you."),
        v("v6n",31.635,33.387,"Next, spot the fake.","Next, spot the fake.",VO+"v6n.mp3"),
        v("v25",34.910,37.690,"Two networks carry the hotel's name.","Two networks carry\nthe hotel's name.",VO+"v25.mp3"),
        v("v25b",37.690,43.123,"One is already selected for you.","One is already\nselected for you."),
        v("v26",43.423,46.610,"This page wants your work password.","This page wants\nyour work password.",VO+"v26.mp3"),
        v("v26b",46.610,48.363,"It's a fake.","It's a fake."),
        v("v27",48.663,52.059,"The café's real page asks for a tick.","The café's real page\nasks for a tick.",VO+"v27.mp3"),
        v("v27b",52.059,54.257,"Nothing else.","Nothing else."),
        v("v28",54.557,57.533,"No Wi-Fi page needs your work password.","No Wi-Fi page needs\nyour work password.",VO+"v28.mp3",onCard="hide"),
        v("only",60.141,64.893,"The only security awareness training where you play the attacker first.","The only security awareness\ntraining where you play\nthe attacker first.",VOB+"only.mp3",onCard="hide"),
        v("cta",67.100,70.148,"Learn on Hacktivity.co.uk.","Learn on Hacktivity.co.uk.",VOB+"cta.mp3",onCard="hide")]
    L=71.690
    return {"mission":"ca20","id":"ca20_trailer_r8"+("_narrow" if narrow else ""),"theme":"ca",
       "title":"Cyber Aware ca20 trailer, round 8 ("+("narrow take file for 9:16 and 1:1)" if narrow else "16:9; 9:16 and 1:1 render from ca20_trailer_r8_narrow.json)"),
       "script":{"heading":"ca20 trailer script r8 (Working away from the office)","owner_card":"none yet","brief":"See docs/video/scripts/ca20_trailer_script_r8.md, docs/video/takes_ca20.md and tmp/handover/ca0/ca20_r8_HANDOVER.md. Takes t10, t08/t08n, t09; Sulafat_v2 VO. Total 71.690 s."},
       "fps":30,"length":L,
       "music":{"track":"PeaceFolk/Gently Decaying Again.mp3","analysis":"gently_decaying_again_75.json","start":35.541,"length":L,"gain_db":-5,"fade_in":0,"fade_out":2.5,"alternatives":[]},
       "beat":{"bpm":91.62,"period":0.6549,"offset":0},"duck":{"db":-10,"attack":0.12,"release":0.3},"audio":{"fade_ms":8,"target_lufs":-14,"true_peak":-1.5},
       "seat_labels":{"attack":"YOUR CHOICES","defend":"SPOT THE FAKE"},"shots":shots,"vo":vo}
for n in (False,True):
    e=build(n)
    json.dump(e,open(R+e['id']+'.json','w'),indent=2,ensure_ascii=False)
    print(e['id'],round(sum(s['duration'] for s in e['shots']),3))
