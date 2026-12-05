# CA0 artifact record (27 Nov, before the account switch)

These are the pages CA0 published. Each folder holds the page HTML as last published, plus its builder and its URL/asset map where those exist. Pages on the old account are gone once the account switches. To bring one back, republish its HTML as a new artifact, re-upload the media, and rewrite the asset URLs (the `*_urls.json` / `*_map.json` files list the old asset URL for each file).

Media was too large to copy here. Review copies came from `S/review/bNN/` (b45–b49) and `S/review/new/up_b1`, `up_pilots`. Full renders are in `~/video-takes-local/<ep>/renders/`; the review copies can be re-encoded from them (video-review skill, Step 2).
S = /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad (this may be cleared).

## Old current account (GONE after the 27 Nov switch)

All four pages below are gone. Sources stay in the folders listed. The two awaited answers moved to the new page (next section).

| Title | URL | Source here | What it is for | Answer awaited? |
|---|---|---|---|---|
| CA trailers B4/B5 + ca13 r1.2 + ca15 r1 | https://claude.ai/artifact/Gj2yarDpPTDAUqevZKE6LJ (GONE) | Gj2y_b45_ca13_ca15/ca_b49_review.html (v4; builders build_b45/b48/b49.py) | B4 (ca11 ca16 ca17 ca18) and B5 (ca19 ca20) round 1; ca15 r1 tab; ca13 r1.2 tab | feedback/ca_b45_trailers_v1: notes received via AC0. feedback/ca15_r1: answered (REVISE). **feedback/ca13_r1_2: awaited** |
| CA trailers B3 | https://claude.ai/artifact/MYVv6TAE2X7rMKWu8Wsm9G (GONE) | MYVv_b3/ca_b3_trailers_review.html (builder build_b3.py, add_round_b3r11.py) | B3 (ca02 ca06 ca10 ca13) r1, r1.1, ca02 r1.2 tab | r1.1 answered (ca06/ca10 shipped). **feedback/ca_b3_trailers_v1_2 (ca02 r1.2): awaited** |
| CA pilot trailers | https://claude.ai/artifact/8J95Bktzth7kGD9Z2HLcxw (GONE) | 8J95_pilots/ca_pilot_trailers_review.html (map pilots_map.json) | ca01, ca12, ca15 pilots r1/r2 | answered (ca01 shipped; ca12/ca15 rethought) |
| CA trailers B1 | https://claude.ai/artifact/PC55R2deMpFdpCLGxVFNCS (GONE) | PC55_b1/ca_b1_trailers_review.html (map b1_map.json) | B1 trailers round 4 (republished copy from the older account) | answered as far as logged; check with AC0 |

## Older account (already unreadable; sources kept in older_account/)

| URL | Source | What |
|---|---|---|
| https://claude.ai/artifact/X3ShiM5RNJaA2zgP48EwGb | ca_b1_trailers_review.html is in PC55_b1/ | B1 r1–r4 (replaced by PC55) |
| https://claude.ai/artifact/291bbSCjfZmmLN3jQtzKyu | older_account/ca_b2_trailers_review.html | B2 r1–r3.2 |
| https://claude.ai/artifact/DGNRvynfjWBdLuHJnQKB22 | see 8J95_pilots | pilots (replaced by 8J95) |
| https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf | older_account/ca12_trailer_review.html | ca12 pilot v1–v3 |
| https://claude.ai/artifact/S7wgkgS4U3buBbqBcc48xT | older_account/ca15_trailer_review.html | ca15 pilot v1 |
| https://claude.ai/artifact/1GwVPKZfbqjShJM5upeBsN | older_account/ca01_trailer_review.html | ca01 v1 |
| https://claude.ai/artifact/Ed4XvU6kBsSX6sBZjBcbMh | older_account/cc_theme_pick.html | CC theme pick (answered) |
| https://claude.ai/artifact/LFgH2yQZfMGZcJLvFuTdcZ | older_account/ca_logo_pick.html | CA logo pick (answered) |
| https://claude.ai/artifact/QhesEHvYZq2DAnAqnZrW3V | older_account/ca_endcard_logo_pick.html | end-card logo (answered: nav purple) |
| https://claude.ai/artifact/4UyuDXfVjMTJrxZMcSLRdf | older_account/anjali_visemes.html | Anjali visemes (answered, 8916008ba) |

The only answers still awaited are ca13_r1_2 and ca_b3_trailers_v1_2 (ca02). Before the switch, ask AC0 to move them to its form, or republish those two tabs on the new account.

## New account (from 27 Nov late)

| Title | URL | Source here | What it is for | Answer awaited? |
|---|---|---|---|---|
| CA trailers open reviews | https://claude.ai/artifact/YUuy6dCMgGSXWEmWttxHgb | open_reviews/ca_open_reviews.html (builder build_open_reviews.py, asset map urls.json) | Two tabs copied from the old pages: r1.2 ca13 (from Gj2y) and r1.2 ca02 (from MYVv). Capabilities assets + db. | **feedback/ca13_r1_2** and **feedback/ca_b3_trailers_v1_2**: both awaited. localStorage keys ca13_r1_2 and ca_b3_trailers_v1_2. |

Videos on the new page are the existing review copies (ca13 from S/review/b49, ca02 from S/review/b47), uploaded as assets; nothing was re-encoded. The only text change from the sources: the ca13 header now says "The ca02 trailer is on the next tab" (it said ca15). To rebuild after an account switch: re-upload the files, put the new ids in the map, and run `python3 -I build_open_reviews.py <old_to_new.json>`.

## Correction (27 Nov late, CA0)
The account after the switch is the OLDER account, not a new one. `list` shows 291bbSCj (B2), DGNRvynf (pilots), X3ShiM5R (B1), QhesEHvY (end-card logo), 4UyuDXfV (Anjali visemes) again, so the "Older account" table above is readable again. Today's Gj2y/MYVv/8J95/PC55 are the ones gone. New page on this account: https://claude.ai/artifact/YUuy6dCMgGSXWEmWttxHgb (CA trailers open reviews: ca13 r1.2 + ca02 r1.2).
- 28 Nov 2026: CA trailers r2 review page (ca03, ca07, ca08, ca11, ca17): https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK  (source: ca_trailers_r2_review.html)
| 29 Nov | r3 tab (ca03, ca07, ca11, ca17), db feedback/ca_trailers_r3 | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK | ca_trailers_review.html (build3.py + tmpl3.html) |
| Adaeze viseme picks | https://claude.ai/artifact/XNWbAuV6gC8ab81kXdUKHv | artifacts/adaeze/build.py (sources in b-ca0-adaeze/tmp/adaeze_visemes) | db feedback/adaeze_visemes_r1, localStorage adz_visemes_r1 | 29 Nov |
- 2026-11-29 Adaeze picks page v2 (same URL XNWbAuV6gC8ab81kXdUKHv): step 1 clearer-lip inits A/E/F; feedback doc feedback/adaeze_visemes_r2 (r1 kept: owner picked teeth_1, small_open_3, medium_open_2 before the init idea)
- 2026-11-29 Adaeze picks page v3 (same URL): step 2, mouths from init F; feedback/adaeze_visemes_r3 (r2 = init pick F)
- 2026-11-29 Adaeze picks page v4 (same URL): step 3 medium/wide + final sheet; feedback/adaeze_visemes_r4
| 30 Nov | r4 tab (ca13 r2, ca16 r3, ca20 r8), db feedback/ca_trailers_r4, localStorage ca_trailers_r4; r3 tab kept (shipped) | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK (v7) | ca_trailers_review.html (build4.py + tmpl4.html) |
| 30 Nov | Design picks tab (ca13/ca16/ca20 6 picks each, ca02 inbox hint, FYI copy), db feedback/ca_design_r1, localStorage ca_design_r1; r4 + r3 tabs kept | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK (v8) | ca_trailers_review.html (build5.py + tmpl5.html, 552390607) |
| 2026-11-30 07:20 | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK | CA trailers review, r5 tab complete (v9): ca00 r2, ca02 r4b + 9:16 r4c, ca05 r2b, ca09 r2, ca12 r10c, ca15 r6c (16:9 r6), ca18 r2, ca19 r2b; feedback/ca_trailers_r5 | ca_trailers_review.html (build6.py + tmpl6.html, r5_assets.json) |
| 1 Dec | Ama talk portrait picks (ca18): current vs A-D mirrored inits | https://claude.ai/artifact/VUhU4DvMMUHacavH6uBmiq (v1) | artifacts/ama/build.py (images in SCR/ama_talk/) | db feedback/ama_talk_r1, localStorage ama_talk_r1 |
| 2026-12-01 | Ama mouth-shape picks (ca18) | https://claude.ai/artifact/2addkubXBXUkz3THgzfczr | ama/build_vis.py → ama/ama_visemes_picks.html | feedback/ama_visemes_r1 |
| 2026-12-01 | Ama mouth shapes round 2 (same link, v2) | https://claude.ai/artifact/2addkubXBXUkz3THgzfczr | ama/build_vis2.py | feedback/ama_visemes_r2 |
| 2026-12-01 | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK | CA trailers review, Round 6 tab (v10): ca12 r10g (9:16, 1:1 r10h), ca15 r7; feedback/ca_trailers_r6 | ca_trailers_review.html (build7.py + tmpl7.html, r6_assets.json) |
| 2026-12-01 | Ama small open round 3 (same link, v3) | https://claude.ai/artifact/2addkubXBXUkz3THgzfczr | ama/build_vis3.py | feedback/ama_visemes_r3 |
| 2026-12-01 | ca_trailers_review.html v11 (Round 7: ca12 r11/r11b, ca18 r3/r3b) | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK | build8.py + tmpl8.html + r7_assets.json + r7_eps.json; feedback/ca_trailers_r7 |
| 2026-12-02 | ca_trailers_review.html v12 (Round 8: ca12 r12, ca18 r4) | https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK | build9.py + tmpl9.html + r8_assets.json + r8_eps.json; feedback/ca_trailers_r8 |
- 2026-12-03 Kiosk Button Wording (Look-up Q2): https://claude.ai/artifact/UryTTJVR2cvhb31htoeyE5 — source lookup_q2/page.src.html + crops; built file lookup_q2/kiosk_button_wording.html. localStorage key ca_lookup_q2_v1. Sent to BE0 form.
| 2026-12-03 | ca13 trailer r3 review (new page, one tab "ca13 r3"): https://claude.ai/artifact/THdRbEjYo1bqFBz9dD3iBZ | ca13_r3/ca13_r3_review.html (tmpl.html + build.py + assets.json + ca13_trailer_r3.srt) | db feedback/ca13_r3, localStorage ca13_r3; assets 16:9 1317634d..., 9:16 fe72d211..., 1:1 08f34598... | awaited |
