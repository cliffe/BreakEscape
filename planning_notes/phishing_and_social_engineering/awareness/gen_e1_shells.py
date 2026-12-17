#!/usr/bin/env python3
"""P7-J: build the five E1 shells (defend-only + four check missions) from P7-E's fragment.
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
FRAG = json.load(open(f'{REPO}/planning_notes/phishing_and_social_engineering/awareness/e1/defend.json'))
SETS = {s['id']: s for s in FRAG['triageSets']}
EP = FRAG['awarenessEpisode']

HOSTS = {
    'adaeze': {
        'id': 'adaeze_okafor', 'displayName': 'Adaeze Okafor',
        'sprite': 'female_blowse',
        'about': "Brightwell's finance manager, 40s, Nigerian-British, came up through accounts payable (BRAND_SET.md). Placeholder sprite until P7-Z3.",
    },
    'graham': {
        'id': 'graham_whitfield', 'displayName': 'Graham Whitfield',
        'sprite': 'male_office_worker',
        'about': "Brightwell's finance training lead, early 60s, white, from Halifax; unhurried and kind. New for P7-J (not yet in BRAND_SET.md). Placeholder sprite until P7-Z3.",
    },
    'joanne': {
        'id': 'joanne_pell', 'displayName': 'Joanne Pell',
        'sprite': 'female_scientist',
        'about': "Brightwell's learning and development coordinator, late 40s, white British, from Leicester; brisk and friendly. Renamed from Farah Qureshi on 2026-10-27 (name clash with m10). Placeholder sprite until P7-Z3.",
    },
}

PLAYER = {
    'id': 'player',
    'displayName': 'Learner',
    'spriteSheet': 'female_office_worker_v2',
    'spriteTalk': 'assets/characters/female_office_worker_talk.png',
    'spriteConfig': {'idleFrameRate': 6, 'walkFrameRate': 12},
}

CYBOK = [{'ka': 'HF', 'topic': 'Human Factors',
          'keywords': ['Phishing', 'Security awareness', 'Invoice fraud', 'Usable security']}]


def strip_private(obj):
    return {k: v for k, v in obj.items() if not k.startswith('_')}


# B1 / N7 (CHECK_PARITY_AUDIT, playtest P2): break the fixed per-slot pattern between forms A and B.
# Each list is an explicit, stable reorder of the fragment's canonical `messages` order
# (new[i] = old[order[i]]). The permutations are chosen so the phish land in DISJOINT ordinal slots
# across A and B: no slot is a phish in both forms of a pair (the earlier reorder left one shared phish
# slot per role — playtest N7). A learner who takes one form cannot answer the other from slot position
# or flag shape. Scoring is per item, so a pure reorder changes no counts, no flag multiset.
PERMUTE = {
    'finance_form_a': [3, 6, 1, 5, 4, 2, 0, 8, 7, 9],
    'finance_form_b': [9, 2, 7, 1, 6, 8, 5, 0, 4, 3],
}


def clean_set(set_id, stage=None, comparison=None):
    s = strip_private(copy.deepcopy(SETS[set_id]))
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
    sc['social']['awareness'] = awareness_deploy.awareness_block()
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


def brand_block():
    return {k: copy.deepcopy(EP[k]) for k in ('role', 'company', 'brand')}


def defend_only(bare=False):
    """bare=True builds the shell as if it had no kit row (tests use it as the kit-free input)."""
    mission = 'ca01_invoice_fraud_defend'
    ep_id = 'e1_invoice_fraud_defend'
    prefix = f'episode_{ep_id}_defend_'
    done = f'{prefix}complete'
    row = None if bare else office_kit.row_for(mission)   # None: tier 'none', no kit
    s = clean_set('e1_payments_inbox')
    # C2-m23: the defend-only shell has no write/flip stage, so it never replays a
    # player-sent message; drop the authored sender profile the full set carries.
    s.pop('playerSentAuth', None)
    s['outcome']['setGlobalPrefix'] = prefix
    # (outcome.messageGlobals is written by office_kit from the row's keyMessage, never by the set source)
    strings = copy.deepcopy(EP['strings'])
    strings['brief'] = EP['_defendOnly']['brief']
    # m27: the defend-only runner never shows the flip, so drop its dead strings.
    for k in ('flipHeading', 'flipIntro', 'flipDefenderLine', 'flipNoSend',
              'flipMissed', 'flipPageIntro', 'flipCallIntro'):
        strings.pop(k, None)
    ep = {
        'id': ep_id, **brand_block(),
        'variant': 'defendOnly',
        'durationTargetMin': 8,
        'scopeNote': EP['_defendOnly']['scopeNote'],
        'stages': ['brief', 'defend', 'debrief'],
        'conclusionTaskId': 'sort_payments_inbox',
        'defend': {'setId': 'e1_payments_inbox', 'stage': None, 'reportAlwaysVisible': True},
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
    sc = scenario(
        mission, 'Invoice fraud: the payments inbox',
        "Inbox only. You're covering the payments inbox at Brightwell Foods, before the afternoon payment run. Seven messages are waiting: sort them, and report or check anything that doesn't sit right.",
        'Sort the seven messages in the payments inbox at the training kiosk.',
        ('payments_inbox_aim', 'Cover the payments inbox', 'Sort the payments inbox at the training kiosk.'),
        ('sort_payments_inbox', 'Sort the payments inbox'),
        done, globals_, {'triageSets': [s], 'awarenessEpisode': ep},
        HOSTS['adaeze'], 'adaeze_okafor',
        ("A touch-screen kiosk showing Brightwell's payments inbox. Seven messages are waiting.",
             "A touch-screen kiosk showing Brightwell's payments inbox. That's this one finished."),
        success_screen('Payments inbox done', "That's this episode finished. The debrief goes through each one."),
        tier=office_kit.tier_of(row), kit_row=row)
    meta = {
        'display_name': 'Invoice fraud: spot it',
        'playtest': 'draft',  # owner-set level (AGENTS.md); only the owner sets ready
        'description': "An awareness episode of about 8 minutes for finance staff, on the inbox side only. Cover the payments inbox at Brightwell Foods, before the afternoon payment run: seven messages, some real and some built to trick you. Each answer is explained, and reporting when you're unsure is always fine, but on a routine item a report scores less than answering it or checking first.",
        'difficulty_level': 1,
        'scoring': 'completion',
        'secgen_scenario': None,
        'collection': 'training',
        'ui_theme': 'general',
        'estimated_duration_minutes': 8,
        'cybok': CYBOK,
    }
    return mission, sc, meta


def check(pair, stage):
    mission = f'ca_{stage}_finance_{pair}'
    ep_id = f'{stage}_finance_{pair}'
    form = {('ab', 'pre'): 'finance_form_a', ('ab', 'post'): 'finance_form_b',
            ('ba', 'pre'): 'finance_form_b', ('ba', 'post'): 'finance_form_a'}[(pair, stage)]
    comparison = {'requireGlobal': 'pre_check_completed'} if stage == 'post' else None
    s = clean_set(form, stage=stage, comparison=comparison)
    prefix = f'triage_{stage}_'
    done = f'{prefix}complete'
    ep = {
        'id': ep_id, **brand_block(),
        'variant': 'full',
        'durationTargetMin': 9,
        'scopeNote': 'Training day at Brightwell Foods. In scope: ten messages from the Brightwell payments inbox.',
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
    pre_mission = f'ca_pre_finance_{pair}'
    if stage == 'pre':
        extra['exportGlobals'] = ['triage_pre_percent', 'triage_pre_reportRate', 'triage_pre_complete']
    else:
        # Imported names are not redeclared (the validator rejects the collision).
        extra['importGlobals'] = [
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_percent', 'as': 'triage_pre_percent', 'default': 0},
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_reportRate', 'as': 'triage_pre_reportRate', 'default': 0},
            {'from': pre_mission, 'prefer': 'earliest', 'var': 'triage_pre_complete', 'as': 'triage_pre_complete', 'default': False},
            {'from': pre_mission, 'prefer': 'earliest', 'completed': 'pre_check_completed'},
        ]
    host = HOSTS['graham' if pair == 'ab' else 'joanne']
    letters = pair.upper()
    first, second = (letters[0], letters[1])
    if stage == 'pre':
        name = f'Payments inbox check: before ({letters})'
        brief = ("The first of two short checks for finance staff at Brightwell Foods. "
                 "Ten messages from a payments inbox: decide what to do with each one. Your result is saved so the second check can compare with it.")
        aim = ('first_check_aim', 'Do the first check', 'Sort ten messages at the training kiosk.')
        task = ('finish_check', 'Finish the first check')
        display = awareness_deploy.check_title('pre', 'finance')
        desc = ("A check of about 8 to 10 minutes for finance staff, taken before the awareness episodes. "
                "Ten messages from the payments inbox of Brightwell Foods. The result is kept so the "
                "matching final check can show how the two compare.")
        obs = 'A touch-screen kiosk with ten messages from a payments inbox, ready for the first check.'
        ending = success_screen('First check done', 'Your result is saved, ready for the second check to compare with.')
    else:
        name = f'Payments inbox check: after ({letters})'
        brief = ("The second of two short checks for finance staff at Brightwell Foods. "
                 "Ten new messages from a payments inbox. If you took the first check, the end screen shows how the two compare.")
        aim = ('second_check_aim', 'Do the second check', 'Sort ten messages at the training kiosk.')
        task = ('finish_check', 'Finish the second check')
        display = awareness_deploy.check_title('post', 'finance')
        desc = ("A check of about 8 to 10 minutes for finance staff, taken after the awareness episodes. "
                "Ten new messages from the payments inbox of Brightwell Foods, matched to your "
                "starting check, and the end screen compares the two results once you have done it.")
        obs = 'A touch-screen kiosk with ten messages from a payments inbox, ready for the second check.'
        ending = success_screen('Second check done', 'Thanks for taking the time with it. If you also sat the earlier check, the results are shown side by side.')
    ink_name = f"{host['id'].split('_')[0]}_{stage}"
    sc = scenario(mission, name, brief, 'Sort the ten messages at the training kiosk.', aim, task, done,
                  globals_, {'triageSets': [s], 'awarenessEpisode': ep}, host, ink_name, obs, ending, extra,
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
        'estimated_duration_minutes': 9,
        'cybok': CYBOK,
    }
    return mission, sc, meta


# Top-level titleScreenName (engine batch 14), placed right after scenario_name. Values match the committed
# shells (owner decision 2026-10-30): checks say Starting check / Final check, defend shells use the episode name.
TITLE_NAMES = {'ca01_invoice_fraud_defend': 'Invoice fraud'}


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


# Student walkthrough links, copied from the shipped mission.json files. Emitted straight after 'collection';
# scenarios not listed here carry no lab_sheet_url.
LAB_SHEET_URLS = {
    'ca01_invoice_fraud_defend': 'https://cliffe.github.io/HacktivityLabSheets/labs/cyber_aware/ca01-invoice-fraud/',
}


def with_lab_sheet_url(meta, mission):
    url = LAB_SHEET_URLS.get(mission)
    if url is None:
        return meta
    return {k2: v2 for k, v in meta.items() for k2, v2 in
            (((k, v), ('lab_sheet_url', url)) if k == 'collection' else ((k, v),))}


def main():
    out = awareness_deploy.required_out_dir('gen_e1_shells.py')
    built = [defend_only()] + [check(p, st) for p in ('ab', 'ba') for st in ('pre', 'post')]
    for mission, sc, meta in built:
        sc = with_title_screen_name(sc, mission)
        d = os.path.join(out, mission)
        os.makedirs(os.path.join(d, 'ink'), exist_ok=True)
        with open(os.path.join(d, 'scenario.json.erb'), 'w') as f:
            json.dump(sc, f, indent=2, ensure_ascii=False)
            f.write('\n')
        meta = with_title_art(meta, mission)
        meta = awareness_deploy.with_result_fields(meta, sc)
        meta = with_lab_sheet_url(meta, mission)
        with open(os.path.join(d, 'mission.json'), 'w') as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
            f.write('\n')
        print('wrote', d)


if __name__ == '__main__':
    main()
