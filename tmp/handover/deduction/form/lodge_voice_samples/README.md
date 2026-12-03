# eh_lodge voice samples (for the owner form; not mission audio)

Model gemini-3.8-flash-tts, Interactions API, style in a speech_metadata annotation (as TtsService does). Styles are the proposal's voice blocks (lodge_voice_cast.md); every option for a speaker uses the same style text and the same line. Dagon uses the "waking" stage ending. Lines are from the lodge ink.

## Lines
- U1 Dagon (ded_l_foes.ink, waking): "...who calls me up..."
- U2 Narrator (ded_l_wrona.ink): "He leans in and tells you, low. It goes in your notes."
- U3 Handler (ded_l_handler.ink, trimmed to two marks): "Three marks on your gauge. The wave: Dagon wakes stronger. The eye: robes on the stair."
- U4 Robed figure (ded_l_foes.ink, figure): "Hush. We are counting."
- U5 Oduya (ded_l_oduya.ink opener): "Delphine Oduya. Oduya Books, on the harbour front. If it's old, odd or damp, I've probably sold it."
- U6 Quayle and Hargreaves (ded_l_quayle.ink): "Drowned reefs. Forty slides of coral and one of the speaker's boat. The boat got the applause."

## Files (voice, style, language)
- U1_dagon_charon.mp3, U1_dagon_orus.mp3, U1_dagon_rasalgethi.mp3, U1_dagon_algenib.mp3: Dagon style (ancient sea god heard through water, very low, very slow), en-GB
- U1_dagon_charon_fx.mp3: the Charon clip through ffmpeg: `asetrate=24000*0.8,aresample=24000,atempo=1.0,aecho=0.8:0.88:60|120|240:0.45|0.35|0.25,lowpass=f=3500` (pitch and speed down 20 percent via asetrate, three-tap echo as wet reverb, lowpass 3.5 kHz). It is longer (4.7 s) because asetrate slows it.
- U2_narrator_vindemiatrix.mp3, U2_narrator_schedar.mp3, U2_narrator_algenib.mp3: narrator style (dry seaside ghost story, soft, RP), en-GB
- U3_handler_alnilam_enUS.mp3 (en-US), U3_handler_alnilam_enGB.mp3 (en-GB), U3_handler_rasalgethi.mp3 (en-US): handler style (deep, deadpan, standard American). The en-GB clip runs 11.3 s, a little over 10.
- U4_robed_iapetus.mp3: Iapetus, robed-member style (hushed recital), en-GB
- U4_robed_enceladus.mp3: Enceladus, doorman style (soft, breathy funeral usher), en-GB
- U5_oduya_autonoe.mp3, U5_oduya_despina.mp3, U5_oduya_zephyr.mp3: Oduya style (British Nigerian book dealer, bright, quick), en-GB
- U6_quayle_gacrux.mp3, U6_quayle_achernar.mp3, U6_quayle_erinome.mp3: Quayle style (retired professor, brisk, precise, dry), en-GB
- U6_hargreaves_leda.mp3: Leda, Hargreaves style (24, bright, eager, nervous), en-GB; same line as Quayle, for back-to-back listening
