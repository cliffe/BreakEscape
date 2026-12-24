#!/usr/bin/env python3
"""P7-Y1: build the E3 (helpdesk) and E5 (general staff) defend-only shells and their
pre and post check missions (AB and BA), from P7-S's and P7-V's defend fragments.

Adapted from gen_e1_shells.py (P7-J). Two differences from that script, both matching the
committed E1 shells rather than the script that made them:
  - the post check does not redeclare the names it imports (the validator rejects the collision);
  - the host's one-line ink is written here too, so a re-run rebuilds the whole folder.

Usage: gen_e3_e5_shells.py [--repo <checkout>] <out_dir>   (the output folder is required)
Ledger: this script calls apply_kit with no ledger, so do not copy its output over a shipped shell; use apply_training_room.py --kit (it checks the shell against office_kits/ledger).
"""
import copy
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from title_art import with_title_art  # noqa: E402
import training_room  # noqa: E402
import awareness_deploy  # noqa: E402
import office_kit  # noqa: E402

REPO = awareness_deploy.repo_root()
AW = f'{REPO}/planning_notes/phishing_and_social_engineering/awareness'

PLAYER = {
    'id': 'player',
    'displayName': 'Learner',
    'spriteSheet': 'female_office_worker_v2',
    'spriteTalk': 'assets/characters/female_office_worker_talk.png',
    'spriteConfig': {'idleFrameRate': 6, 'walkFrameRate': 12},
}

# Hosts: Quayholt Insurance people from BRAND_SET.md section 3 and its E5 additions. Sprite keys
# are existing placeholders (no image generation) until P7-Z3.
HOSTS = {
    'darren': {
        'id': 'darren_price', 'displayName': 'Darren Price', 'sprite': 'male_telecom',
        'about': "Quayholt's service desk team lead and owner of the verification script, 40s, white, from Bristol (BRAND_SET.md). Steady, a bit dry. Placeholder sprite until P7-Z3.",
    },
    'niamh': {
        'id': 'niamh_doherty', 'displayName': 'Niamh Doherty', 'sprite': 'female_telecom',
        'about': "Quayholt's internal communications officer, mid 20s, Northern Irish (BRAND_SET.md, E5 additions). Quick and friendly. Placeholder sprite until P7-Z3.",
    },
    'anjali': {
        'id': 'anjali_rao', 'displayName': 'Anjali Rao', 'sprite': 'female_scientist',
        'about': "Quayholt's information security analyst, 30s, Indian, moved from Bengaluru; she receives the reports (BRAND_SET.md). Runs the before-and-after checks. Placeholder sprite until P7-Z3.",
    },
    'sofia': {
        'id': 'sofia_marchetti', 'displayName': 'Sofia Marchetti', 'sprite': 'female_blowse',
        'about': "Quayholt's HR adviser, 30s, Italian-British, second generation (BRAND_SET.md, E5 additions). Runs the before-and-after checks for HR. Placeholder sprite until P7-Z3.",
    },
    'owen': {
        'id': 'owen_treharne', 'displayName': 'Owen Treharne', 'sprite': 'male_office_worker',
        'about': "Quayholt's facilities manager, 50s, Welsh, from the Rhondda (BRAND_SET.md, E5 additions). Hosting the check for his floor. Placeholder sprite until P7-Z3.",
    },
    'pauline': {
        'id': 'pauline_hendry', 'displayName': 'Pauline Hendry', 'sprite': 'female_blowse',
        'about': "Quayholt's payroll officer, 60s, Jamaican-British, thirty years at Quayholt (BRAND_SET.md, E5 additions). Hosting the check for her floor. Placeholder sprite until P7-Z3.",
    },
}

# Defend-host lines: (before, after, choice, reply). One welcome line; the kiosk does the rest.
LINES = {
    ('e3', 'defend'): (
        "You're in Leila's seat this morning. Three calls are queued on the kiosk, and there's a sign-in prompt from overnight on her phone. Take your time with each one.",
        {'catch': ("You turned down that overnight sign-in prompt Leila hadn't started, so no stranger got into her account.",
                   'A prompt you didn\'t start is one to deny and report, whatever the hour.'),
         'miss': ("That sign-in prompt at two in the morning, the one Leila hadn't started, was the one to turn down.",
                  "One tap on Approve and a stranger could be in Leila's account, from a PC outside the UK.")},
        'Thanks, Darren.', 'Shout if you need me.'),
    ('e5', 'defend'): (
        "Hiya. There are five pages open on the kiosk, some from links in this morning's emails, others from a bookmark or the intranet.\n"
        "        Niamh Doherty: Have a look at each and decide whether you'd sign in.",
        {'catch': ('You read the address before signing in, so that lookalike page never got your password.',
                   "The look and the padlock both copy fine. The address bar is the one bit they can't fake."),
         'miss': ('That page copying our sign-on, on an address that was almost right, was the one to stop.',
                  "Whoever runs that lookalike address would get your email and password, then sign in as you and read your mail.")},
        'Thanks, Niamh.', 'No bother.'),
}

# Check-host lines, varied per host (C2-m18: the post hosts no longer share one script).
# Keyed by host id, then stage. (before, after, choice, reply).
CHECK_LINES = {
    'anjali_rao': {
        'pre': (
            "I'm Anjali, I look after security here. There's a short check on the kiosk first: ten items from the service desk queue. Do what you'd normally do on a shift.",
            "That's your first check saved. We'll do another after the training and see how the two compare.",
            'Thanks, Anjali.', 'Any time.'),
        'post': (
            "Welcome back. Ten fresh items on the kiosk, same idea as before. If you did the first check, the end screen shows how they compare.",
            "Check saved. Thanks for doing it.",
            'Thanks, Anjali.', 'Any time.'),
    },
    'sofia_marchetti': {
        'pre': (
            "Hiya, I'm Sofia from HR. There's a short check on the kiosk first: ten items from the service desk queue. Just handle them the way you usually would.",
            "First check saved. There's a matching one after the training, and you'll see how they compare.",
            'Thanks, Sofia.', 'No trouble.'),
        'post': (
            "Good to see you back. Ten new items on the kiosk, same as before. If you did the first check, the end screen compares the two.",
            "That's saved. Thanks for sitting it.",
            'Thanks, Sofia.', 'No trouble.'),
    },
    'owen_treharne': {
        'pre': (
            "Owen here, Facilities. Short one on the kiosk before the training: ten emails and pages from a Quayholt inbox. Just do what you'd normally do.",
            "First check's saved. You'll do another afterwards and see how the two line up.",
            'Thanks, Owen.', 'No bother at all.'),
        'post': (
            "Back again, good. Ten new emails and pages on the kiosk, same idea as last time. If you did the first, the end screen shows how they compare.",
            "Check saved. Thanks for doing it.",
            'Thanks, Owen.', 'No bother at all.'),
    },
    'pauline_hendry': {
        'pre': (
            "I'm Pauline from Payroll, looking after this check. There's a short one on the kiosk first: ten emails and pages from a Quayholt inbox. Just do what you'd normally do.",
            "First check saved. There's another after the training, and you'll see how they compare.",
            'Thanks, Pauline.', "You're welcome."),
        'post': (
            "Welcome back. Ten new emails and pages waiting on the kiosk, same idea as before. If you did the first check, the end screen compares them.",
            "Check saved. Thank you for doing it.",
            'Thanks, Pauline.', "You're welcome."),
    },
}

EPISODES = {
    'e3': {
        'frag': f'{AW}/e3/defend.json',
        'full_id': 'e3_helpdesk_reset',
        'role_word': 'helpdesk',
        'role_label': 'IT service desk staff',
        'defend_set': 'e3_service_desk_queue',
        'forms': ('helpdesk_form_a', 'helpdesk_form_b'),
        'defend_host': 'darren',
        'check_hosts': {'ab': 'anjali', 'ba': 'sofia'},
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Social engineering', 'Vishing', 'MFA fatigue', 'Security awareness']}],
        'defend': {
            'name': 'Helpdesk reset: the service desk queue',
            'brief': "Service desk only. You're in Leila Nassar's seat on the IT service desk at Quayholt Insurance. Three calls are waiting and a sign-in prompt from overnight is still on your phone: help the real callers, and ring back or escalate anything that doesn't sit right.",
            'endGoal': 'Take the three calls and the sign-in prompt at the training kiosk.',
            'aim': ('service_desk_aim', 'Cover the service desk', 'Work through the service desk queue at the training kiosk.'),
            'task': ('work_service_desk_queue', 'Work through the service desk queue'),
            'kiosk': ("A touch-screen kiosk showing the Quayholt service desk queue. Three calls are waiting, and a phone beside it shows a sign-in prompt.",
             'A touch-screen kiosk showing the Quayholt service desk queue. Episode finished.'),
            'display': 'Help desk password resets: spot it',
            'desc': "An awareness episode of about 9 minutes for anyone who answers a phone at work, on the defending side only. Sit in the service desk seat at Quayholt Insurance: callers want a password reset or remote access, and a sign-in prompt turns up on your own phone. Each answer is explained, and ringing back when you're unsure is always fine.",
            'minutes': 9,
            # caepfix ca03: hidden voice records for the ring-back answers (e3/defend_ring_npcs.json,
            # m09 hax_voice pattern; their lines are speaker-prefixed lines in Darren's ink) and the
            # one boolean the ink reads when the caller's own number was rung first.
            'ring_npcs': f'{AW}/e3/defend_ring_npcs.json',
            'extra_globals': {'ca03_rang_caller_number': False},
            'ring': {
                'var': 'ca03_rang_caller_number',
                'line': 'On that first call you rang the number the caller gave you, and of course he vouched for himself. Ring the number we hold on file.',
                'lines': [
                    ('ring_gordon', "Gordon McLeish. No, I haven't rung the service desk, I'm at the conference. Whoever that was, you were right to ring me."),
                    ('ring_gordon', "Yes, that's me. A bit of a faff, ringing me back, but I'd rather you checked than didn't. Go on, then."),
                    ('ring_caller', "Gordon McLeish, yes, that's me. Everything I told you is right. Can we get on with the reset now? The board meets at ten."),
                    ('ring_supplier', "Vanteq Systems, good morning. No, nobody here has rung Quayholt, and we've no work booked with you today."),
                    ('ring_marcus', 'Marcus Hale, yes. Did you get the support tool installed? The window closes at ten.'),
                ],
            },
            'ending': ('Service desk queue done', "That's the three calls and the sign-in prompt finished. The debrief goes through each one."),
        },
        'check': {
            'items_pre': 'Ten items from the IT service desk queue: calls, a voicemail, emails and a sign-in prompt.',
            'items_post': 'Ten new items from the IT service desk queue, the same kinds as before.',
            'scope': 'Training day at Quayholt Insurance. In scope: ten items from the Quayholt IT service desk queue.',
            'kiosk': 'A touch-screen kiosk with ten items from the service desk queue, ready for the {nth} check.',
            'aim_desc': 'Work through ten items at the training kiosk.',
            'end': 'Work through the ten items at the training kiosk.',
            'name': 'Service desk check',
            'minutes': 9,
        },
    },
    'e5': {
        'frag': f'{AW}/e5/defend.json',
        'full_id': 'e5_signin_pages',
        'role_word': 'general',
        'role_label': 'all staff',
        'defend_set': 'e5_links_inbox',
        'forms': ('general_form_a', 'general_form_b'),
        'defend_host': 'niamh',
        'check_hosts': {'ab': 'owen', 'ba': 'pauline'},
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Phishing', 'Credential harvesting', 'Security awareness', 'Usable security']}],
        'defend': {
            'name': 'Sign-in pages: check before you type',
            'brief': "Pages only. Five web pages are open at Quayholt Insurance: some reached from links in an inbox, others from a bookmark or the intranet. Some are real and some were built to collect your password: decide whether you'd sign in, and report anything that doesn't sit right.",
            'endGoal': 'Check the five pages at the training kiosk.',
            'aim': ('signin_pages_aim', 'Check the sign-in pages', 'Check the five pages at the training kiosk.'),
            'task': ('check_signin_pages', 'Check the sign-in pages'),
            'kiosk': ('A touch-screen kiosk with five web pages open, some reached from links in a Quayholt inbox, others from a bookmark or the intranet.',
             'A touch-screen kiosk with five web pages open, some reached from links in a Quayholt inbox, others from a bookmark or the intranet. You have checked them all.'),
            'display': 'Fake sign-in pages: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Check web pages opened from an inbox, a bookmark and the intranet at Quayholt Insurance, with genuine sign-in pages mixed in. Each answer is explained, and reporting when you're unsure is always fine.",
            'minutes': 8,
            'ending': ('Sign-in pages checked', "That's all five pages finished. The debrief goes through each one."),
        },
        'check': {
            'items_pre': 'Ten items from a Quayholt inbox, emails and pages opened from links.',
            'items_post': 'Ten new items from a Quayholt inbox, the same kinds as before.',
            'scope': 'Training day at Quayholt Insurance. In scope: ten items from a Quayholt inbox, emails and pages opened from links.',
            'kiosk': 'A touch-screen kiosk with ten emails and pages from a Quayholt inbox, ready for the {nth} check.',
            'aim_desc': 'Sort ten items at the training kiosk.',
            'end': 'Sort the ten items at the training kiosk.',
            'name': 'Inbox and sign-in check',
            'minutes': 9,
        },
    },
}


def strip_private(obj):
    """Drop authoring notes (keys starting with '_') at every level."""
    if isinstance(obj, dict):
        return {k: strip_private(v) for k, v in obj.items() if not k.startswith('_')}
    if isinstance(obj, list):
        return [strip_private(v) for v in obj]
    return obj


def load(ekey):
    frag = json.load(open(EPISODES[ekey]['frag']))
    return {s['id']: s for s in frag['triageSets']}, frag['awarenessEpisode']


# B1 / N7 (CHECK_PARITY_AUDIT, playtest P2): explicit, stable reorder of each form's canonical
# `messages` (new[i] = old[order[i]]), so forms A and B no longer share one per-slot pattern. The
# permutations put the phish in DISJOINT ordinal slots across A and B: no slot is a phish in both forms
# of a pair (the earlier reorder left slot 3 a phish in both the helpdesk pre and post — playtest N7).
# Scoring is per item, so a pure reorder changes no counts, no flag multiset.
PERMUTE = {
    'helpdesk_form_a': [4, 0, 5, 6, 7, 3, 2, 8, 1, 9],
    'helpdesk_form_b': [8, 3, 6, 5, 7, 2, 1, 9, 0, 4],
    'general_form_a': [5, 0, 1, 3, 6, 2, 8, 4, 7, 9],
    'general_form_b': [4, 7, 3, 9, 1, 8, 5, 6, 0, 2],
}


def clean_set(sets, set_id, stage=None, comparison=None):
    s = strip_private(copy.deepcopy(sets[set_id]))
    s.pop('pairedWith', None)
    if set_id in PERMUTE and isinstance(s.get('messages'), list):
        s['messages'] = [s['messages'][i] for i in PERMUTE[set_id]]
    if stage:
        s['stage'] = stage
    if comparison:
        s['comparison'] = comparison
    return s


# Hosts that now have their own committed sprite art (v2 pipeline, 2026-11-01);
# these emit their own key, others keep the shared generic placeholder sprite.
OWN_ART_HOSTS = {
    'anjali_rao', 'niamh_doherty', 'darren_price', 'julian_sallow', 'jun_watanabe',
    'graham_whitfield', 'adaeze_okafor', 'fatima_begum', 'thandiwe_moyo', 'chidi_okeke',
    'agnieszka_duda', 'yasmin_chaudhry', 'joanne_pell', 'sofia_marchetti',
    'ibrahim_diallo', 'lerato_dlamini',

    # 2026-11-03: second host-art batch (v2 pipeline walk sprites + talk/visemes)
    'gwen_pritchard', 'nilesh_solanki', 'tomasz_wisniewski', 'zainab_hussain', 'ama_owusu',
    'lorna_easton', 'yusuf_demir',
}


VOICES = {
    "adaeze_okafor": {
        "name": "Gacrux",
        "style": "Brightwell's finance manager, in her 40s, who came up through accounts payable, warm and direct. Speak with a consistent British accent with a light Nigerian inflection throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "gwen_pritchard": {
        "name": "Sulafat",
        "style": "Brightwell's IT service desk lead, in her late 30s, friendly and practical. Speak with a consistent South Wales accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "agnieszka_duda": {
        "name": "Callirrhoe",
        "style": "Brightwell's part-time payroll officer, in her 30s, calm and matter-of-fact. Speak with a consistent, lightly Polish-accented English throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "graham_whitfield": {
        "name": "Umbriel",
        "style": "Brightwell's finance training lead, in his early 60s, unhurried and kind; a neutral proctor for the year-end edition. Speak with a consistent West Yorkshire accent from Halifax throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "joanne_pell": {
        "name": "Zephyr",
        "style": "Brightwell's learning and development coordinator, in her late 40s, brisk and friendly. Speak with a consistent East Midlands accent from Leicester throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "nilesh_solanki": {
        "name": "Iapetus",
        "style": "Tarrowby's IT service desk analyst, in his 30s, patient and helpful with an \"ask first\" manner. Speak with a consistent East Midlands accent from Leicester throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "fatima_begum": {
        "name": "Vindemiatrix",
        "style": "Tarrowby's recruitment lead and owner of the recruitment inbox, in her 30s, friendly and organised. Speak with a consistent Yorkshire accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "chidi_okeke": {
        "name": "Zubenelgenubi",
        "style": "Tarrowby's fleet coordinator at the Shipley depot, in his 40s, easy-going and knows every driver. Speak with a consistent West Yorkshire accent with a light Nigerian inflection throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "zainab_hussain": {
        "name": "Achernar",
        "style": "Tarrowby's field service engineer, in her 30s, steady and down-to-earth; eight years working from vans and trains. Speak with a consistent northern English accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "jun_watanabe": {
        "name": "Puck",
        "style": "Tarrowby's HR assistant, in his early 20s, in his first job, eager and polite. Speak with a consistent southern English accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "lerato_dlamini": {
        "name": "Gacrux",
        "style": "Tarrowby's health and safety adviser, in her 30s, confident and direct; runs the depot toolbox talks. Speak with a consistent South African accent from Durban throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "ibrahim_diallo": {
        "name": "Sadaltager",
        "style": "Tarrowby's IT support lead, in his 40s, patient and unhurried; fifteen years in Leeds. Speak with a consistent English accent with a light French-West African inflection, now settled in Leeds, throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "anjali_rao": {
        "name": "Kore",
        "style": "Quayholt's information security analyst, about 35, who moved to the UK from Bengaluru; calm and attentive. Speak with a consistent educated Indian English accent, softened by years in the UK, throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "niamh_doherty": {
        "name": "Leda",
        "style": "Quayholt's internal communications officer and IT trainer, in her mid 20s, bright, quick and a little wry. Speak with a consistent Northern Irish accent from Belfast throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "darren_price": {
        "name": "Orus",
        "style": "Quayholt's security awareness lead, in his 50s, measured and dry. Speak with a consistent Bristol and West Country accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "sofia_marchetti": {
        "name": "Despina",
        "style": "Quayholt's HR adviser, in her 30s, warm and approachable; second-generation Italian-British. Speak with a consistent southern English accent with a light Italian-British lilt throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "julian_sallow": {
        "name": "Rasalgethi",
        "style": "Merrin & Sallow's co-founding partner, in his mid 60s, calm, measured and a little wry; sits on planning panels. Speak with a consistent southern English accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "yasmin_chaudhry": {
        "name": "Laomedeia",
        "style": "Merrin & Sallow's finance controller, in her 40s, measured and precise; the person a PA should ring about money. Speak with a consistent southern English accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "thandiwe_moyo": {
        "name": "Pulcherrima",
        "style": "Merrin & Sallow's studio manager, in her 30s, calm and capable. Speak with a consistent southern English accent with a light Zimbabwean inflection throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "delphine_reception": {
        "name": "Despina",
        "style": "Merrin & Sallow's front-of-house coordinator, in her 30s, poised and polite under a little pressure at the desk. Speak with a consistent southern English accent with a light Mediterranean lilt throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "lorna_easton": {
        "name": "Erinome",
        "style": "Merrin & Sallow's reception and facilities lead, in her 40s, warm and reassuring. Speak with a consistent north-west England accent from Lancashire throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "ama_owusu": {
        "name": "Autonoe",
        "style": "Security lead on Merrin & Sallow's outsourced IT provider (Fenlow Managed IT), in her 40s, warm and practical. Speak with a consistent London and southern English accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "tomasz_wisniewski": {
        "name": "Algieba",
        "style": "Carrholme's Data Protection Officer, in his 50s, careful and reassuring; in the UK 25 years. Speak with a consistent, lightly Polish-accented English, softened by long years in the UK, throughout — do not shift to any other accent.",
        "language": "en-GB"
    },
    "yusuf_demir": {
        "name": "Alnilam",
        "style": "Carrholme's information security lead, in his 40s, steady and practical. Speak with a consistent British accent throughout — do not shift to any other accent.",
        "language": "en-GB"
    }
}


def host_npc(host, done_global, task_id, ink_path):
    key = host['id'] if host['id'] in OWN_ART_HOSTS else host['sprite']
    sheet = host['id'] if host['id'] in OWN_ART_HOSTS else f"{host['sprite']}_v2"
    return {
        'id': host['id'],
        'voice': VOICES[host['id']],
        'displayName': host['displayName'],
        'npcType': 'person',
        'position': copy.deepcopy(training_room.HOST_POSITION),
        'spriteSheet': sheet,
        'spriteTalk': f'assets/characters/{key}_talk.png',
        'spriteVisemes': f'assets/characters/{key}_visemes.png',
        'storyPath': ink_path,
        'currentKnot': 'start',
        'eventMappings': [{
            'eventPattern': f'global_variable_changed:{done_global}',
            'condition': 'value === true',
            'onceOnly': True,
            'completeTask': task_id,
        }],
    }


def kiosk(ep_id, observations):
    """observations: a string, or (before, after) where `after` shows once the round is done
    (observationVariants on episode_<id>_defend_complete, so the kiosk stops saying items are waiting)."""
    done_obs = None
    if isinstance(observations, tuple):
        observations, done_obs = observations
    obj = {
        'type': 'kiosk',
        'id': 'training_kiosk',
        'name': 'Training kiosk',
        'takeable': False,
        'interactable': True,
        'active': True,
        'locked': False,
        'observations': observations,
    }
    if done_obs:
        obj['observationVariants'] = [
            {'condition': f'globalVars.episode_{ep_id}_defend_complete', 'value': done_obs}]
    obj['minigameData'] = {'episodeId': ep_id}
    return obj


def success_screen(title, body):
    """The ending for a short training episode (README_scenario_design.md, "The ending convention")."""
    return {'type': 'success', 'title': title, 'body': body}


def scenario(mission, name, brief, end_goal, aim, task, done, globals_, social, host, ink_name,
             kiosk_obs, ending, extra=None, tier='none', kit_row=None):
    """tier is the office-kit tier (LIVING_OFFICE_PLAN.md 4.4): 'none' adds nothing and leaves the
    output byte-identical; any other tier needs kit_row, the episodes.json row, which must carry that tier."""
    ink_path = f'scenarios/{mission}/ink/{ink_name}.json'
    ep_id = social['awarenessEpisode']['id']
    sc = {
        'scenario_id': mission,
        'scenario_name': name,
        'scenario_brief': brief,
        'endGoal': end_goal,
        'version': '1.0',
        'disableAttacks': True,
        'startRoom': 'training_room',
        'startPosition': copy.deepcopy(training_room.START_POSITION),
        'player': PLAYER,
        'objectives': [{
            'aimId': aim[0],
            'title': aim[1],
            'description': aim[2],
            'status': 'active',
            'order': 0,
            'missionConclusion': True,
            'concludeRequires': {'globals': [done]},
            'conclusionScreen': ending,
            'tasks': [{'taskId': task[0], 'title': task[1], 'type': 'custom', 'status': 'active'}],
        }],
        'globalVariables': globals_,
    }
    if extra:
        sc.update(extra)
    sc['social'] = social
    # aw4: the deployment-wide rule of thumb, identical in every awareness shell.
    sc['social']['awareness'] = awareness_deploy.shell_awareness_block(mission)
    company = social['awarenessEpisode']['company']
    sc['music'] = awareness_deploy.music_block()
    sc['lighting'] = training_room.scenario_lighting(company)
    rf = training_room.room_fields(company)
    tr = {'type': rf['type'], 'door_sign': 'Training Room'}
    if 'chatBackground' in rf:
        tr['chatBackground'] = rf['chatBackground']
    tr['lighting'] = rf['lighting']
    tr['connections'] = {}
    tr['npcs'] = [host_npc(host, done, task[0], ink_path)]
    tr['objects'] = [kiosk(ep_id, kiosk_obs)]
    sc['rooms'] = {'training_room': tr}
    if tier != 'none':
        assert kit_row and office_kit.tier_of(kit_row) == tier, f'{mission}: tier {tier!r} needs its episodes.json row'
        office_kit.refuse_hand_authored_row(kit_row)   # hand-authored shells are touched only by apply_training_room.py --kit
        office_kit.refuse_check_row(kit_row)
        sc = office_kit.apply_kit(sc, office_kit.load_kit(kit_row['company']), kit_row, host_id=host['id'])
        sc = office_kit.patch_kiosk(sc, kit_row)
    return sc


def ink_source(header, host, done, lines, ring=None):
    before, after, choice, reply = lines
    n = host['displayName']
    # `after` is normally one line. When it is a {'catch': (c1, c2), 'miss': (m1, m2)} dict
    # (a twin with a host line, mirroring the ca01 and ca12 twins), the done-branch splits on
    # kit_key_caught into a two-clip catch and a two-clip miss. kit_key_caught comes from the
    # defend set's keyMessage (office_kit), so the ink declares it and only reads it.
    if isinstance(after, dict):
        extra_var = 'VAR kit_key_caught = false\n'
        after_block = (
            '{ kit_key_caught:\n'
            f"            {n}: {after['catch'][0]}\n"
            f"            {n}: {after['catch'][1]}\n"
            '        - else:\n'
            f"            {n}: {after['miss'][0]}\n"
            f"            {n}: {after['miss'][1]}\n"
            '        }'
        )
    else:
        extra_var = ''
        after_block = f'{n}: {after}'
    # caepfix ca03: one boolean the ink reads, one extra line after the done lines, and a knot of
    # speaker-prefixed ring-back lines that nothing diverts to (voiced for the hidden ring_* records).
    ring_var = ring_knot = ''
    if ring:
        ring_var = f"VAR {ring['var']} = false\n"
        after_block += (f"\n        {{ {ring['var']}:\n"
                        f"            {n}: {ring['line']}\n"
                        '        }')
        ring_knot = (
            '\n// Ring-back answers, voiced from this story. Nothing diverts here: the lines are only\n'
            '// here so the server can voice them for the hidden voice records (ring_*). Each line must\n'
            '// equal the matching callback.options[].answer.text in the scenario word for word.\n'
            '=== ring_lines ===\n'
            + ''.join(f'{spk}: {txt}\n' for spk, txt in ring['lines'])
            + '-> END\n')
    return f"""// ================================================
// {header}: {n} (person, Training Room)
// {host['about']}
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when {done} changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e3_e5_shells.py.
// ================================================

VAR {done} = false
{extra_var}VAR hub_quiet = false
{ring_var}
=== start ===
-> hub

=== hub ===
{{ hub_quiet:
    ~ hub_quiet = false
- else:
    {{ {done}:
        {after_block}
    - else:
        {n}: {before}
    }}
}}
+ [{choice}]
    {n}: {reply}
    ~ hub_quiet = true
    #exit_conversation
    -> hub
{ring_knot}"""


def defend_only(ekey):
    cfg = EPISODES[ekey]
    d = cfg['defend']
    sets, EP = load(ekey)
    ep_id = f"{cfg['full_id']}_defend"
    mission = awareness_deploy.mission_name(ep_id)
    prefix = f'episode_{ep_id}_defend_'          # doubled `_defend_defend_`, as defendPrefix() gives
    done = f'{prefix}complete'
    s = clean_set(sets, cfg['defend_set'])
    s['outcome']['setGlobalPrefix'] = prefix
    strings = copy.deepcopy(EP['strings'])
    strings['brief'] = EP['_defendOnly']['brief']
    # m27: the defend-only runner never shows the flip, so drop the flip-only strings
    # (a later author could otherwise wire dead copy back in). Keep noBlameLine, mondayCard,
    # defendOnly, brief and defendIntro.
    for _k in ('flipHeading', 'flipIntro', 'flipDefenderLine', 'flipNoSend',
               'flipMissed', 'flipPageIntro', 'flipCallIntro', 'flipRepeated'):
        strings.pop(_k, None)
    defend = strip_private(copy.deepcopy(EP['defend']))   # keeps E3's calls and callsFrom
    defend['stage'] = None
    ep = {
        'id': ep_id,
        'role': EP['role'], 'company': EP['company'], 'brand': copy.deepcopy(EP['brand']),
        'variant': 'defendOnly',
        'durationTargetMin': d['minutes'],
        'scopeNote': EP['_defendOnly']['scopeNote'],
        'stages': ['brief', 'defend', 'debrief'],
        'conclusionTaskId': d['task'][0],
        'defend': {'setId': defend.pop('setId'), 'stage': defend.pop('stage'),
                   'reportAlwaysVisible': defend.pop('reportAlwaysVisible', True), **defend},
        'strings': strings,
        'debrief': copy.deepcopy(EP['debrief']),
    }
    globals_ = {
        f'episode_{ep_id}_state': {},
        'se_awareness_records': [],
        f'{prefix}percent': 0,
        f'{prefix}reportRate': 0,
        done: False,
    }
    host = HOSTS[cfg['defend_host']]
    ink_name = host['id']
    row = office_kit.row_for(mission)   # None: tier 'none', no kit
    if row and row.get('handAuthored'):
        row = None   # only apply_training_room.py --kit touches a hand-authored shell
    sc = scenario(mission, d['name'], d['brief'], d['endGoal'], d['aim'], d['task'], done, globals_,
                  {'triageSets': [s], 'awarenessEpisode': ep}, host, ink_name, d['kiosk'],
                  success_screen(*d['ending']), tier=office_kit.tier_of(row), kit_row=row)
    # caepfix ca03: ring-back voice records and their boolean come after the kit's NPCs and globals.
    if d.get('ring_npcs'):
        with open(d['ring_npcs']) as fh:
            sc['rooms']['training_room']['npcs'] += json.load(fh)
    sc['globalVariables'].update(d.get('extra_globals', {}))
    meta = {
        'display_name': d['display'],
        'playtest': 'draft',  # owner-set level (AGENTS.md); only the owner sets ready
        'description': d['desc'],
        'difficulty_level': 1,
        'scoring': 'completion',
        'secgen_scenario': None,
        'collection': 'training',
        'ui_theme': 'general',
        'estimated_duration_minutes': d['minutes'],
        'cybok': cfg['cybok'],
    }
    header = f"Awareness {ekey.upper()}, defend only"
    ink = ink_source(header, host, done, LINES[(ekey, 'defend')], d.get('ring'))
    return mission, sc, meta, ink_name, ink


def check(ekey, pair, stage):
    cfg = EPISODES[ekey]
    c = cfg['check']
    sets, EP = load(ekey)
    word = cfg['role_word']
    mission = f'ca_{stage}_{word}_{pair}'
    ep_id = f'{stage}_{word}_{pair}'
    fa, fb = cfg['forms']
    form = {('ab', 'pre'): fa, ('ab', 'post'): fb, ('ba', 'pre'): fb, ('ba', 'post'): fa}[(pair, stage)]
    comparison = {'requireGlobal': 'pre_check_completed'} if stage == 'post' else None
    s = clean_set(sets, form, stage=stage, comparison=comparison)
    prefix = f'triage_{stage}_'
    done = f'{prefix}complete'
    ep = {
        'id': ep_id,
        'role': EP['role'], 'company': EP['company'], 'brand': copy.deepcopy(EP['brand']),
        'variant': 'full',
        'durationTargetMin': c['minutes'],
        'scopeNote': c['scope'],
        'stages': ['check'],
        'conclusionTaskId': 'finish_check',
        'defend': {'setId': form, 'stage': stage, 'reportAlwaysVisible': True},
    }
    globals_ = {
        f'episode_{ep_id}_state': {},
        'se_awareness_records': [],
        f'{prefix}percent': 0,
        f'{prefix}reportRate': 0,
        done: False,
    }
    extra = {}
    pre_mission = f'ca_pre_{word}_{pair}'
    if stage == 'pre':
        extra['exportGlobals'] = ['triage_pre_percent', 'triage_pre_reportRate', 'triage_pre_complete']
    else:
        # Imported names are not redeclared (as the committed E1 post shells).
        extra['importGlobals'] = [
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_percent', 'as': 'triage_pre_percent', 'default': 0},
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_reportRate', 'as': 'triage_pre_reportRate', 'default': 0},
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_complete', 'as': 'triage_pre_complete', 'default': False},
            {'from': pre_mission, 'prefer': 'earliest', 'completed': 'pre_check_completed'},
        ]
    host = HOSTS[cfg['check_hosts'][pair]]
    letters = pair.upper()
    first, second = letters[0], letters[1]
    company = 'Quayholt Insurance'
    if stage == 'pre':
        name = f"{c['name']}: before ({letters})"
        brief = (f"The first of two short checks for {cfg['role_label']} at {company}. "
                 f"{c['items_pre']} Decide what to do with each one. Your result is saved so the second check can compare with it.")
        aim = ('first_check_aim', 'Do the first check', c['aim_desc'])
        task = ('finish_check', 'Finish the first check')
        display = awareness_deploy.check_title('pre', word)
        desc = (f"A short check for {cfg['role_label']} at {company}, taken before the awareness episodes. "
                f"{c['items_pre']} The result is kept so the matching final check can show how the two compare.")
        obs = c['kiosk'].format(nth='first')
        ending = success_screen('First check done', 'Your result is saved, ready for the second check to compare with.')
    else:
        name = f"{c['name']}: after ({letters})"
        brief = (f"The second of two short checks for {cfg['role_label']} at {company}. "
                 f"{c['items_post']} If you took the first check, the end screen shows how the two compare.")
        aim = ('second_check_aim', 'Do the second check', c['aim_desc'])
        task = ('finish_check', 'Finish the second check')
        display = awareness_deploy.check_title('post', word)
        desc = (f"A short check for {cfg['role_label']} at {company}, taken after the awareness episodes. "
                f"{c['items_post']} It is matched to your starting check, and the end screen compares the two results once you have done it.")
        obs = c['kiosk'].format(nth='second')
        ending = success_screen('Second check done', 'Thanks for taking the time with it. If you also sat the earlier check, the results are shown side by side.')
    ink_name = f"{host['id'].split('_')[0]}_{stage}"
    sc = scenario(mission, name, brief, c['end'], aim, task, done, globals_,
                  {'triageSets': [s], 'awarenessEpisode': ep}, host, ink_name, obs, ending, extra,
                  tier='none')   # checks never carry the kit (plan 4.4)
    meta = {
        'display_name': display,
        'playtest': 'draft',  # owner-set level (AGENTS.md); only the owner sets ready
        'description': desc,
        'organiser_note': awareness_deploy.CHECK_ORGANISER_NOTE,
        'difficulty_level': 1,
        'scoring': 'completion',
        'secgen_scenario': None,
        'collection': 'training',
        'ui_theme': 'general',
        'estimated_duration_minutes': c['minutes'],
        'cybok': cfg['cybok'],
    }
    when = 'before' if stage == 'pre' else 'after'
    header = f"Awareness check, {word}, {when} ({letters})"
    ink = ink_source(header, host, done, CHECK_LINES[host['id']][stage])
    return mission, sc, meta, ink_name, ink


# Top-level titleScreenName (engine batch 14), placed right after scenario_name. Values match the committed
# shells (owner decision 2026-10-30): checks say Starting check / Final check, defend shells use the episode name.
TITLE_NAMES = {'ca03_helpdesk_reset_defend': 'Help desk password resets', 'ca05_signin_pages_defend': 'Fake sign-in pages'}


def with_title_screen_name(sc, mission):
    if '_pre_' in mission:
        title = 'Starting check'
    elif '_post_' in mission:
        title = 'Final check'
    else:
        title = TITLE_NAMES.get(mission)
    if title is None:
        return sc
    return {k2: v2 for k, v in sc.items() for k2, v2 in
            (((k, v), ('titleScreenName', title)) if k == 'scenario_name' else ((k, v),))}


def main():
    out = awareness_deploy.required_out_dir('gen_e3_e5_shells.py')
    built = []
    for ekey in ('e3', 'e5'):
        built.append(defend_only(ekey))
    # The original E5 'general' check pair was retired 2026-10-31 (the general_v2 pair under
    # gen_checks_v2_shells.py is the 'All staff' check now). Only E3 keeps its role checks here.
    built += [check('e3', p, st) for p in ('ab', 'ba') for st in ('pre', 'post')]
    for mission, sc, meta, ink_name, ink in built:
        sc = with_title_screen_name(sc, mission)
        d = os.path.join(out, mission)
        os.makedirs(os.path.join(d, 'ink'), exist_ok=True)
        with open(os.path.join(d, 'scenario.json.erb'), 'w') as f:
            json.dump(sc, f, indent=2, ensure_ascii=False)
            f.write('\n')
        meta = with_title_art(meta, mission)
        meta = awareness_deploy.with_result_fields(meta, sc)
        meta = awareness_deploy.with_lab_sheet_url(meta, mission)
        with open(os.path.join(d, 'mission.json'), 'w') as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
            f.write('\n')
        with open(os.path.join(d, 'ink', f'{ink_name}.ink'), 'w') as f:
            f.write(ink)
        print('wrote', d)


if __name__ == '__main__':
    main()
