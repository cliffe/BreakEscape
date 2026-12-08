import os,sys,json,base64,subprocess,urllib.request
D=sys.argv[1]
STYLE="Storybook narrator. Deep, low-octave, deadpan delivery: dry and gloomy, wry, unhurried, with a flat, understated affect, like a doom-laden storybook narrator. Speak with a consistent American accent throughout; do not shift to any other accent."
L={"handler":"The tide bell rang at nine-thirteen. The same minute, my sensor saw the vestry door open.",
"narrator":"Delphine Oduya is not one of the circle. The water draws back a little."}
for v in ["Algenib","Charon","Orus"]:
  for k,t in L.items():
    body={"model":"gemini-3.8-flash-tts","input":[{"type":"user_input","content":[{"type":"text","text":t,"annotations":[{"type":"speech_metadata","style":STYLE}]}]}],
     "response_format":{"type":"audio","mime_type":"audio/l16","sample_rate":24000},
     "generation_config":{"speech_config":[{"voice":v,"language":"en-US"}]}}
    r=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/interactions",json.dumps(body).encode(),{"Content-Type":"application/json","x-goog-api-key":os.environ["GEMINI_API_KEY"]})
    try: p=json.load(urllib.request.urlopen(r,timeout=90))
    except Exception as e: print(v,k,"FAIL",e); continue
    a=[c for s in p.get("steps",[]) for c in s.get("content",[]) if c.get("type")=="audio"]
    if not a: print(v,k,"noaudio"); continue
    pcm=f"{D}/{v}_{k}.pcm"; open(pcm,"wb").write(base64.b64decode(a[0]["data"]))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-f","s16le","-ar","24000","-ac","1","-i",pcm,"-b:a","64k","-ac","1",f"{D}/{v}_{k}.mp3"])
    os.remove(pcm); print(v,k,"ok")
