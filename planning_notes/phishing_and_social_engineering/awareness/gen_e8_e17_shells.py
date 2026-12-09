#!/usr/bin/env python3
"""Build the defend-only shells for the new awareness episodes (E8, E17 and E19 now; the rest are added to
EPISODES and HOSTS as each is wired), from awareness/eN/defend.json.

New generator for the E8 to E17 wave (implementation/01_PIPELINE.md P4). Its helpers are copied
from gen_e6_e7_shells.py, not imported, so the built generators and the shells they write cannot
be changed by this one. Differences, all to make it safe by construction:
  - the repo comes from --repo <path>, else the checkout this script sits in (no environment variable),
    so no home folder is hard-coded;
  - the output folder is a required argument: there is no default into scenarios/;
  - it builds only the full episodes' defend-only shells. The check shells for the new topics belong
    to gen_checks_v2_shells.py.

Usage: gen_e8_e17_shells.py [--repo <checkout>] <out_dir>
Ledger: this script calls apply_kit with no ledger, so do not copy its output over a shipped shell; use apply_training_room.py --kit (it checks the shell against office_kits/ledger).
"""
import copy
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from title_art import with_title_art  # noqa: E402
import training_room  # noqa: E402
import awareness_deploy  # noqa: E402
import office_kit  # noqa: E402


REPO = awareness_deploy.repo_root()
AW = f'{REPO}/planning_notes/phishing_and_social_engineering/awareness'
GEN = 'planning_notes/phishing_and_social_engineering/awareness/gen_e8_e17_shells.py'

PLAYER = {
    'id': 'player',
    'displayName': 'Learner',
    'spriteSheet': 'female_office_worker_v2',
    'spriteTalk': 'assets/characters/female_office_worker_talk.png',
    'spriteConfig': {'idleFrameRate': 6, 'walkFrameRate': 12},
}


# ---- helpers, as in gen_e3_e5_shells.py (copied, not imported, so a change there can't break this) ----

def strip_private(obj):
    """Drop authoring notes (keys starting with '_') at every level."""
    if isinstance(obj, dict):
        return {k: strip_private(v) for k, v in obj.items() if not k.startswith('_')}
    if isinstance(obj, list):
        return [strip_private(v) for v in obj]
    return obj


def clean_set(sets, set_id, stage=None, comparison=None):
    s = strip_private(copy.deepcopy(sets[set_id]))
    s.pop('pairedWith', None)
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


def scenario(mission, name, brief, end_goal, aim, task, done, globals_, social, host, ink_name,
             kiosk_obs, ending, extra=None, tier='none', kit_row=None):
    """ending: (title, body) of the training success screen (README "The ending convention")."""
    # tier: the office-kit tier (LIVING_OFFICE_PLAN.md 4.4); 'none' leaves the output byte-identical, any other tier needs kit_row.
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
            'conclusionScreen': {'type': 'success', 'title': ending[0], 'body': ending[1]},
            'tasks': [{'taskId': task[0], 'title': task[1], 'type': 'custom', 'status': 'active'}],
        }],
        'globalVariables': globals_,
    }
    if extra:
        sc.update(extra)
    sc['social'] = social
    # aw4: the deployment-wide rule of thumb, identical in every awareness shell.
    sc['social']['awareness'] = awareness_deploy.awareness_block(social['awarenessEpisode'].get('id'))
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


def welcome_text(before, name):
    """`before` is one welcome line, or a tuple of lines (ca15 has two); the ink templates put it
    after '{name}: ' at an 8-space indent, so later lines carry their own speaker prefix."""
    if isinstance(before, str):
        return before
    return ('\n        %s: ' % name).join(before)


def ink_source_ask(header, host, done, lines, ask):
    """caepfix ca17: the hub with one optional question once the episode is done. `ask` holds the global
    that says whether the player got something out of the desk (`landedGlobal`), the two offer lines
    (`offerLanded`, `offerMissed`), `choices` ([(label, [line, line])]) and one `close` line. The welcome
    line (`before`) is untouched. The question is offered until it has been asked; then the plain finished
    line (`after`) returns."""
    before, after, choice, reply = lines
    before = welcome_text(before, host['displayName'])
    n = host['displayName']
    landed = ask['landedGlobal']
    qs = ''.join(f"+ {{{done} and not asked_one}} [{label}]\n    -> answer_{i}\n" for i, (label, _) in enumerate(ask['choices'], 1))
    answers = ''.join(
        f"\n=== answer_{i} ===\n{n}: {ls[0]}\n{n}: {ls[1]}\n{n}: {ask['close']}\n"
        "~ asked_one = true\n~ hub_quiet = true\n#exit_conversation\n-> hub\n"
        for i, (_, ls) in enumerate(ask['choices'], 1))
    return f"""// ================================================
// {header}: {n} (person, Training Room)
// {host['about']}
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when {done} changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// After the kiosk is finished he has time for one question (ca17), offered until it is asked.
// {landed} is the play stage's landed global; it only changes which offer line he says.
// Written by {GEN}.
// ================================================

VAR {done} = false
VAR {landed} = false
VAR asked_one = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{{ hub_quiet:
    ~ hub_quiet = false
- else:
    {{ {done}:
        {{ asked_one:
            {n}: {after}
        - else:
            {{ {landed}:
                {n}: {ask['offerLanded']}
            - else:
                {n}: {ask['offerMissed']}
            }}
        }}
    - else:
        {n}: {before}
    }}
}}
{qs}+ [{choice}]
    {n}: {reply}
    ~ hub_quiet = true
    #exit_conversation
    -> hub
{answers}"""


def ink_source_lever(header, host, done, lines):
    """ca16 twin: the sign-off waits for Niamh's in-room login ask (office_kits ca16_defend_signin) to finish
    and for the kiosk episode to end (kit_quiet), and a lender never hears that they kept their sign-in.
    Mirrors scenarios/ca16_insider_risk/ink/anjali_rao.ink's gate."""
    before, after, choice, reply = lines
    before = welcome_text(before, host['displayName'])
    n = host['displayName']

    def signoff(ind):
        pad = ' ' * ind
        return (
            f"{pad}{{ kit_key_caught:\n"
            f"{pad}    {{ kit_ca16_signin_choice != \"lend\":\n"
            f"{pad}        {n}: {after['catch'][0]}\n"
            f"{pad}        {n}: {after['catch'][1]}\n"
            f"{pad}    - else:\n"
            f"{pad}        {n}: {after['lever']}\n"
            f"{pad}    }}\n"
            f"{pad}- else:\n"
            f"{pad}    {n}: {after['miss'][0]}\n"
            f"{pad}    {n}: {after['miss'][1]}\n"
            f"{pad}}}\n")
    return f"""// ================================================
// {header}: {n} (person, Training Room)
// {host['about']}
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when {done} changes (11 S5.1), so the ink only reads that global.
// The sign-off waits for the kiosk episode to end (kit_quiet false) and for Niamh's in-room
// login ask to finish (kit_ca16_done, or it never started), then plays once (kit_ca16_host_said).
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by {GEN}.
// ================================================

VAR {done} = false
VAR kit_defend_done = false
VAR kit_quiet = false
VAR kit_key_caught = false
VAR kit_ca16_out = false
VAR kit_ca16_done = false
VAR kit_ca16_signin_choice = ""
VAR kit_ca16_host_said = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{{ hub_quiet:
    ~ hub_quiet = false
- else:
    {{ kit_defend_done && not kit_quiet && (kit_ca16_done || not kit_ca16_out) && not kit_ca16_host_said:
{signoff(8)}        ~ kit_ca16_host_said = true
    - else:
    {{ {done}:
        {{ kit_ca16_host_said:
            {n}: That's us done. Any time something gives you pause, bring it to me.
        - else:
            {n}: {lines_wait(n)}
        }}
    - else:
        {n}: {before}
    }}
    }}
}}
+ [{choice}]
    {n}: {reply}
    ~ hub_quiet = true
    #exit_conversation
    -> hub
"""


def lines_wait(n):
    return "That's the kiosk done. Have a look round the room. Something may come up, and the kiosk will pick up where you left it."


def ink_source(header, host, done, lines, ask=None):
    before, after, choice, reply = lines
    before = welcome_text(before, host['displayName'])
    n = host['displayName']
    # `after` is normally one line. When it is a {'catch': (c1, c2), 'miss': (m1, m2)} dict
    # (ca12 only, mirroring the ca01 twin), the done-branch splits on kit_key_caught into a
    # two-clip catch and a two-clip miss. kit_key_caught comes from the defend set's
    # keyMessage (office_kit), so the ink declares it and only reads it.
    if isinstance(after, dict):
        extra_var = 'VAR kit_key_caught = false\n'
        if after.get('miss_alt'):
            # a second miss variant, read from a second kit global (ca11: forward missed, Payroll notice caught)
            alt_var, alt_line = after['miss_alt']
            extra_var += f'VAR {alt_var} = false\n'
            miss_block = (
                f"            {n}: {after['miss'][0]}\n"
                f"            {{ {alt_var}:\n"
                f"                {n}: {alt_line}\n"
                '            - else:\n'
                f"                {n}: {after['miss'][1]}\n"
                '            }\n'
            )
        else:
            miss_block = (f"            {n}: {after['miss'][0]}\n"
                          f"            {n}: {after['miss'][1]}\n")
        after_block = (
            '{ kit_key_caught:\n'
            f"            {n}: {after['catch'][0]}\n"
            f"            {n}: {after['catch'][1]}\n"
            '        - else:\n'
            + miss_block +
            '        }'
        )
    else:
        extra_var = ''
        after_block = f'{n}: {after}'
    # ca11 only (round 4): the sign-off waits for the debrief (kit_quiet false), like ca16; before
    # that the host says one waiting line that carries no outcome and no lesson.
    quiet_wait = after.get('quiet_wait') if isinstance(after, dict) else None
    if quiet_wait:
        extra_var += 'VAR kit_defend_done = false\nVAR kit_quiet = false\n'
        after_block = (
            '{ kit_defend_done && not kit_quiet:\n'
            '            ' + after_block.replace('\n', '\n    ') + '\n'
            '        - else:\n'
            f'            {n}: {quiet_wait}\n'
            '        }'
        )
    if ask:
        return ink_source_ask(header, host, done, lines, ask)
    if isinstance(after, dict) and after.get('lever'):
        return ink_source_lever(header, host, done, lines)
    return f"""// ================================================
// {header}: {n} (person, Training Room)
// {host['about']}
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when {done} changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by {GEN}.
// ================================================

VAR {done} = false
{extra_var}VAR hub_quiet = false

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
"""


# Hosts: built cast from BRAND_SET.md. Sprite keys are existing placeholders (no image generation)
# until the PixelLab reset.
HOSTS = {
    'gwen': {
        'id': 'gwen_pritchard', 'displayName': 'Gwen Pritchard', 'sprite': 'female_telecom',
        'about': "Brightwell Foods' IT service desk lead, late 30s, Welsh (BRAND_SET.md, Brightwell cast). She runs the announced assistant demo and receives the reports. Placeholder sprite until the PixelLab reset.",
    },
    'anjali': {
        'id': 'anjali_rao', 'displayName': 'Anjali Rao', 'sprite': 'female_scientist',
        'about': "Quayholt's information security analyst, 30s, Indian, moved from Bengaluru; she receives the reports (BRAND_SET.md). Placeholder sprite until the PixelLab reset.",
    },
    'lorna': {
        'id': 'lorna_easton', 'displayName': 'Lorna Easton', 'sprite': 'female_office_worker',
        'about': "Merrin & Sallow's reception and facilities lead, 40s, white, north-west England (BRAND_SET.md, E12 additions). The studio kiosk host: she welcomes the learner and receives the reports. Reuses a built sprite (no influence bust needed). Placeholder sprite until the PixelLab reset.",
    },
    'nilesh': {
        'id': 'nilesh_solanki', 'displayName': 'Nilesh Solanki', 'sprite': 'male_telecom',
        'about': "Tarrowby's IT service desk analyst, 30s, Gujarati-British, grew up in Leicester (BRAND_SET.md, E6 additions). The natural 'ask first' voice for acceptable use. Placeholder sprite until the PixelLab reset.",
    },
    'zainab': {
        'id': 'zainab_hussain', 'displayName': 'Zainab Hussain', 'sprite': 'female_blowse',
        'about': "Tarrowby's field service engineer, 30s, British Bangladeshi, wears a hijab; eight years working from vans, cafés and trains (BRAND_SET.md, E20 additions). The on-the-road explainer; welcomes the learner, carries the feedback and debrief, and voices Tarrowby's controls. Placeholder sprite female_blowse until the PixelLab reset.",
    },
    'tomasz': {
        'id': 'tomasz_wisniewski', 'displayName': 'Tomasz Wiśniewski', 'sprite': 'male_office_worker',
        'about': "Carrholme Services' data protection officer, 50s, Polish, in the UK 25 years (BRAND_SET.md, Carrholme section). Precise, kind, dry; he receives the reports. Placeholder sprite until the PixelLab reset.",
    },
    # E14: copied verbatim from gen_e2_e4_shells.py HOSTS['julian'] (built E4 cast; no new host art).
    'julian': {
        'id': 'julian_sallow', 'displayName': 'Julian Sallow', 'sprite': 'male_office_worker',
        'about': "Merrin & Sallow's co-founding partner, 60s, Black British of Jamaican heritage (e4/defend.json _brandAdditions). Hosts the E4 BA check pair, and here welcomes the learner and receives the reports. Placeholder sprite until the PixelLab reset.",
    },
    # E10: copied verbatim from gen_e3_e5_shells.py HOSTS['niamh'] (E5's host; built Quayholt cast, no new host art).
    'niamh': {
        'id': 'niamh_doherty', 'displayName': 'Niamh Doherty', 'sprite': 'female_telecom',
        'about': "Quayholt's internal communications officer, mid 20s, Northern Irish (BRAND_SET.md, E5 additions). Quick and friendly. Placeholder sprite until the PixelLab reset.",
    },
    # E18: new named Merrin & Sallow host (one new art set), from the 03_WORLD_AND_CAST.md no-clash pool.
    'ama': {
        'id': 'ama_owusu', 'displayName': 'Ama Owusu', 'sprite': 'female_scientist',
        'about': "Security lead on Merrin & Sallow's outsourced IT and security contract (Fenlow Managed IT), 40s, Black British of Ghanaian heritage (BRAND_SET.md, E18 additions). Welcomes the learner, carries the feedback and debrief, and voices the organisation's controls as the provider's. Reuses a built sprite (placeholder until the PixelLab reset).",
    },
}

# Host lines: (before, after, choice, reply). One welcome line; the kiosk does the rest.
LINES = {
    # E13: the brief's drafted lines ran over the 30-word dialoguelint cap, so they are trimmed here.
    # Stale and unused: ca13_ai_assistant_defend is hand-authored (office_kits/episodes.json) and
    # skipped by main(); its ink in scenarios/ is authoritative. Kept only for reference.
    ('e13', 'defend'): (
        "Brightwell's switched on its assistant, and the kiosk has the inbox beside it: supplier emails, voicemails and video calls. Some are real, some aren't.",
        "That's them all handled, thanks. A voice or a face can be faked. Check another way, on a number you already hold: that always works.",
        'Thanks, Gwen.', 'Any time.'),
    # ca12 twin: the done-branch mirrors the ca01 twin's catch/miss split (owner pick A), each side
    # two clips, on kit_key_caught (keyMessage e12_call_tailgater). No lobby or visitor here, so the
    # line speaks of the reception call the learner handled and what it meant for the studio.
    ('e12', 'defend'): (
        "You're on reception this morning. Visitors arrive one at a time, some expected and some not. Sign people in, escort them, and report anyone who won't be checked.",
        {'catch': ("You kept that visitor with no badge at the gate, so they never got a quiet walk through the studio.",
                   "That's the one that leans on a busy morning and a friendly face."),
         'miss': ("That visitor with no badge was the one to stop at the gate.",
                  "Slipping in behind a badge, a stranger gets the run of the studio floor, with client plans and screens open. A busy morning helps.")},
        'Thanks, Lorna.', 'Any time.'),
    ('e8', 'defend'): (
        "You're covering Hana's inbox at the kiosk. She clicked a convincing email, so someone else is in her account. Some messages are ordinary. Report the ones that aren't her doing.",
        {'catch': ('You caught that client reply fast, so we locked the account and held the payment before any money moved.',
                   'A reply to an email you never sent is how a takeover shows itself. Speed is what closes the gap.'),
         'miss': ('That client reply, thanking Hana for an email she never sent, was the one to report at once.',
                  "Unreported, the account stays open to them. They could keep writing in Hana's name and send a client's money to the wrong account.")},
        'Thanks, Anjali.', 'Any time.'),
    # E17 and E19: the brief's drafted lines ran over the dialoguelint 30-word cap, so they are trimmed here.
    ('e17', 'defend'): (
        "Nilesh, service desk. Every rule here has a 'because'. First the dispatch desk, as an outsider, then the week, then the 'can I?' cards. If you're not sure, ask.",
        "That's the lot, thanks. When you're not sure, ask first, the service desk usually answers the same day. And if you make a mistake, report it.",
        'Thanks, Nilesh.', 'Any time.'),
    ('e19', 'defend'): (
        "Anjali Rao, information security. I'm the one who gets the call when something looks wrong, and I'd rather hear about nothing than miss something.\n        Anjali Rao: You're covering this desk inbox at the kiosk. Some of it is ordinary, some tries to open a door. If you didn't expect it, report it.",
        {'catch': ('You caught Leo\'s locked screen straight away, so his machine came off the network before it spread.',
                   'A locked screen with a countdown is ransomware. Report it at once, and don\'t pay or try to fix it.'),
         'miss': ('Leo\'s locked screen, with the countdown and the demand to pay, was the one to report at once.',
                  "That countdown keeps running while nobody tells us. Left alone, it keeps spreading, and claims work stops for hours.")},
        'Thanks, Anjali.', 'Any time.'),
    # E11 and E15: the brief's drafted lines ran over the 30-word cap, so they are trimmed here.
    ('e11', 'defend'): (
        "You're covering the Care Laundry desk inbox. Most of it is routine and yours to handle, some needs me, and one is a fake.",
        {'catch': ("You and Yusuf brought me that misdirected file the same day, so Payroll undid the bank change before Friday and the six people were told.",
                   "\"He's deleted it\" doesn't close it. The weak spot was a phone check anyone holding that file could pass, and Payroll now rings back."),
         'miss': ("Yusuf's message asking whether a deleted file still needed telling was the one to bring to me.",
                  "Nobody told me, so a bank change stood until Friday's run and the six people didn't know. \"He's deleted it\" isn't the end of it."),
         # ca11 only: the Payroll notice was reported (kit_ca11_payroll_caught) but Yusuf's forward was not.
         'miss_alt': ('kit_ca11_payroll_caught',
                      "You flagged Payroll's notice, so the bank change was checked before Friday. Nobody told me the file had gone astray, so the six people never heard."),
         'quiet_wait': "There's a little left at the kiosk. Finish that first, then come and find me."},
        'Thanks, Tomasz.', 'Any time.'),
    ('e15', 'defend'): (
        ("Nilesh, service desk. Today's about shadow IT. That's work done on devices, apps or accounts IT doesn't know about, usually as a shortcut.",
         "On the kiosk there are USB sticks that turned up and 'quicker way' messages to sort. Ask us first, we'd rather help than clean up."),
        {'catch': ('You passed that posted stick to us without plugging it in, so nothing on it ran on a work machine.',
                   "A stick in the post is a found stick, whatever the note says. It comes to us, and nobody plugs it in."),
         'miss': ('That stick posted in, marked from the client, was the one to bring to us.',
                  "A stick like that can run code the moment it's plugged in, and from that machine it can reach the share.")},
        'Thanks, Nilesh.', 'Any time.'),
    # E20: the brief's drafted lines ran over the 30-word cap, so they are trimmed here.
    ('e20', 'defend'): (
        "The kiosk has the networks and pages you meet on the road, all made up. Connect, report or ask the venue. A page wanting your work password is a trap.",
        {'catch': ('You treated that Wi-Fi sign-in page as a trap, so your work password never reached a look-alike site.',
                   'A Wi-Fi page has no reason to want your work password. If one asks, close it and use your hotspot.'),
         'miss': ('That look-alike Wi-Fi page asking for your work password was the one to stop.',
                  "That page only wants one thing, your work password. Whoever put it up could sign in as you from anywhere.")},
        'Thanks, Zainab.', 'Any time.'),
    ('e9', 'defend'): (
        "Your own account now: prompts coming in, and a few password choices. Deny anything you didn't start, and pick the stronger option each time. Nothing you type here is real.",
        {'catch': ("You didn't read the number back to that email posing as IT, so the account stayed yours.",
                   'IT never asks you to read back a number or approve a prompt. Whoever asks is holding your password.'),
         'miss': ('That email posing as IT, asking you to read back a number, was the one to stop.',
                  "That number is on the attacker's screen. Read it back, or tap Approve, and the sender walks straight into your account.")},
        'Thanks, Nilesh.', 'Any time.'),
    ('e16', 'defend'): (
        "Anjali Rao, information security. Insider risk is harm from people who already have access. Mostly by accident, sometimes on purpose.\n        Anjali Rao: You're not here to catch anyone. Tell me what you're offered. At the kiosk, raise a concern as facts, then sort the messages.",
        {'catch': ("You kept your sign-in to yourself and sent him to the service desk, so none of his actions landed under your name.",
                   'Lending a login feels kind, but it leaves you answerable for whatever is done with it.'),
         'miss': ('That ask to borrow your sign-in, from a colleague locked out and under pressure, was the one to turn down.',
                  "Even two minutes on your login would sit in the audit under your name, and he might reach data he has no business in."),
         'lever': "Lending a login feels kind, but then an audit shows your name on things you never touched, and there's no untangling it."},
        'Thanks, Anjali.', 'Any time.'),
    # E14: the brief's drafted lines ran over the dialoguelint 30-word cap, so they are trimmed here.
    ('e14', 'defend'): (
        "You're on a training day. Some posts in the feed give too much away, and some messages in the inbox fish for how we work.",
        {'catch': ("You checked that new contact by a known route, so the account wearing a partner's name got nothing out of the studio.",
                   "A senior name on a days-old account is the classic fake. Her real profile is the one you already follow."),
         'miss': ("That second account in a partner's name, new this week with three connections, was the one to doubt.",
                  "Once connected, a fake in a partner's name can approach the rest of us, and any later scam borrows her standing.")},
        'Thanks, Julian.', 'Any time.'),
    # E10: the brief's drafted lines ran over the dialoguelint 30-word cap, so they are trimmed here.
    ('e10', 'defend'): (
        "The kiosk has a morning of web pages, the kind that turn up while you work. For each, decide: carry on, close and report, or go the trusted way.",
        {'catch': ('You didn\'t follow that fake "verify you\'re human" check on the portal, so the command it copied never ran.',
                   'Anything telling you to paste, run or install to carry on is the tell. Real software comes from a route you already trust.'),
         'miss': ('That page dressed as a routine check, asking you to run a step to continue, was the one to stop.',
                  "Three key presses, and a hidden program runs with nothing showing on screen. The page had already copied the command for you.")},
        'Thanks, Niamh.', 'No bother.'),
    # E18: the brief's drafted lines ran over the 30-word dialoguelint cap, so they are trimmed here.
    # P1 C2 MIN-3: "come thick" (clipped from "thick and fast") -> "come fast"; P1 plain-words: "sweep" -> "an attack".
    ('e18', 'defend'): (
        "Your own seat now. After an attack the alerts come fast, some real, some fakes. Report the fakes, and never type a password to unlock or check anything.",
        {'catch': ("You didn't trust that fake lockout alert, so no password went to its look-alike page.",
                   'A unique password per account in a manager, with MFA, is the one habit that beats both spraying and stuffing.'),
         'miss': ('That lockout alert dressed as our own IT, hurrying you to sign in again, was the one to stop.',
                  "Picture that password on the fake page. The account behind it reaches client files and the finance controller's mail.")},
        'Thanks, Ama.', 'Any time.'),
}

# The in-game title screen types this (scenario top-level titleScreenName, engine batch 14); listings keep
# mission.json display_name. Owner decision 2026-10-30. E1 to E7 and the checks are hand-set in their shells.
TITLE_NAMES = {
    'e8': 'After the click', 'e9': 'Passwords and password managers', 'e10': 'Fake downloads and checks',
    'e11': 'Misdirected data', 'e12': 'Visitors and tailgating', 'e13': 'The AI assistant',
    'e14': 'Social media and oversharing', 'e15': 'Shadow IT', 'e16': 'Insider risk', 'e17': 'Acceptable use',
    'e18': 'Password guessing at scale', 'e19': 'Malware, ransomware and updates',
    'e20': 'Working away from the office',
}

EPISODES = {
    'e12': {
        'frag': f'{AW}/e12/defend.json',
        'full_id': 'e12_visitor_tailgater',
        'role_word': 'general',
        'role_label': 'all staff',
        'defend_set': 'e12_reception_desk',
        'defend_host': 'lorna',
        'complete_on_debrief': True,
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Physical security', 'Social engineering', 'Security awareness', 'Tailgating']}],
        'defend': {
            'name': 'Visitor and tailgater: the reception desk',
            'brief': "You're on a training day at Merrin & Sallow Architects. You're covering the reception desk, and visitors arrive one at a time: some are expected, some are not, and one or two are trying to talk their way in. Handle each one, and check or report anyone who pushes past a check. Checking or reporting when you're unsure is always fine and never marked down.",
            'endGoal': 'Work the reception desk at the training kiosk.',
            'aim': ('reception_desk_aim', 'Cover the reception desk', 'Work through the visitors at the reception desk at the training kiosk.'),
            'task': ('work_reception_desk', 'Work through the reception desk'),
            'kiosk': ("A touch-screen kiosk showing the Merrin & Sallow reception desk: a handful of visitors to handle.",
                      "A touch-screen kiosk showing the Merrin & Sallow reception desk. Episode finished."),
            'display': 'Visitors and tailgating: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Cover the reception desk at Merrin & Sallow Architects: some visitors are expected, some are not, and one or two are trying to talk their way in. Each answer is explained, and checking or reporting when you're unsure is always fine and never marked down.",
            'minutes': 8,
            'defendIntro': "Work through the visitors at the reception desk and decide what to do with each one. A genuine visitor never minds being signed in and escorted; the one who pushes to skip a check is the one to report. There's no clock on you here.",
            'conclusion': ('Reception desk done', "That's the reception desk finished."),
        },
    },
    'e13': {
        # WARNING (2026-11-01): the committed e13 defend shell is HAND-MAINTAINED beyond this
        # generator. It carries the optional deepfake demo call (owner decision 2026-10-30):
        # the e13_demo_offered global, Gwen's demo event mapping and the Gwen demo ink knots.
        # This generator does NOT reproduce them, so regenerating e13 defend here would DROP the
        # demo. Do not copy a regenerated e13 defend shell over the committed one without
        # re-applying the demo (see BUILD_LOG "E13 deepfake demo call opened"). Parity allow-lists
        # the divergence. Bringing the demo into the generator was judged not worth the risk for a
        # single hand-laid shell; revisit only if E13 defend must be regeneratable.
        'frag': f'{AW}/e13/defend.json',
        'full_id': 'e13_ai_assistant',
        'role_word': 'general',
        'role_label': 'all staff',
        'defend_set': 'e13_assistant_inbox',
        'defend_host': 'gwen',
        # Respawn by the kiosk after a reload (x 6.6, not 7.4: the kiosk slot's left edge is x 238 = tile 7.44).
        'resumeSpawn': {'x': 6.6, 'y': 3.6, 'whenGlobal': 'episode_e13_ai_assistant_defend_state'},
        # No 'forms'/'check_hosts': E13 feeds general_v2, built by 10's own generator, not this one.
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Deepfakes', 'Prompt injection', 'AI assistants', 'Security awareness']}],
        'defend': {
            'name': 'The AI assistant: what comes at you',
            'brief': "You're on a training day at Brightwell Foods, which has switched on its own approved assistant. Messages are waiting: supplier emails, voicemails and video calls. Some are real and some were built to look right, a voice you know, a face you trust, or a line slipped into an email for the assistant to act on. Decide what to do with each, and check another way when a message pushes you to move money, send data or sign in. Reporting or checking when you're unsure is always fine and never marked down.",
            'endGoal': 'Handle the supplier emails, voicemails and video calls at the training kiosk.',
            'aim': ('assistant_inbox_aim', 'Handle what comes at you', 'Go through the supplier emails, voicemails and video calls at the training kiosk.'),
            'task': ('handle_assistant_inbox', 'Handle the messages'),
            'kiosk': ("A touch-screen kiosk showing Brightwell's inbox, which Brightwell's approved assistant also reads: supplier emails, voicemails and video calls to handle.",
                      "A touch-screen kiosk showing Brightwell's inbox, which Brightwell's approved assistant also reads. Episode finished."),
            'display': 'The AI assistant: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Handle supplier emails, voicemails and video calls at Brightwell Foods, beside its approved assistant: some are real and some were built to look right. Each answer is explained, and checking another way when you're unsure is always fine and never marked down.",
            'minutes': 8,
            'defendIntro': "Go through the messages and decide what to do with each one. You can't reliably spot a fake voice or face, so when a message asks for money, data or a sign-in, check another way, on a number or channel you already hold. Work through them at your own pace.",
            'conclusion': ('Messages done', "That's the supplier emails, voicemails and video calls finished. The debrief goes through each one."),
        },
    },
    'e8': {
        'frag': f'{AW}/e8/defend.json',
        'full_id': 'e8_after_the_click',
        'defend_set': 'e8_used_account_b',
        'defend_host': 'anjali',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Phishing', 'Incident reporting', 'Security awareness', 'Usable security']}],
        'defend': {
            'name': 'After the click: the signs that follow',
            'brief': "You're at Quayholt Insurance. A colleague, Hana, clicked a convincing email and signed in, and now her account is being used. You're covering her inbox at the training kiosk. Some of what turns up is a real sign that something is wrong, and some is ordinary. Sort it, and report or check anything that doesn't sit right. Reporting when you're unsure is always fine, but on an everyday item a report scores less than answering it or checking first.",
            'endGoal': "Sort the signs in the colleague's inbox at the training kiosk.",
            'aim': ('used_account_aim', 'Sort the signs that follow', "Work through the signs in the colleague's inbox at the training kiosk."),
            'task': ('sort_the_signs', 'Sort the signs that follow'),
            'kiosk': ("A touch-screen kiosk showing the colleague's Quayholt inbox after a click: a handful of signs to sort.",
                      "A touch-screen kiosk showing the colleague's Quayholt inbox after a click. Nothing left to do here."),
            'display': 'After the click: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Sit in a colleague's seat at Quayholt Insurance, after they clicked a convincing email: some of what turns up in their account is a real sign that something is wrong, and some is ordinary. Each answer is explained, and reporting when you're unsure is always fine, though a report on an everyday item scores less than checking first.",
            'minutes': 8,
            'defendIntro': "Go through the signs in the colleague's inbox and decide what to do with each one. Some mean someone else is in the account, and some are ordinary, and it is not always obvious which from the first line. Take them at your own pace.",
            'conclusion': ('Signs done', "You've worked through the signs in the colleague's inbox. The debrief goes through each one. If it ever happens to you, report it straight away, change your password on the real site, and leave the device and the email as they are."),
        },
    },
    'e17': {
        'frag': f'{AW}/e17/defend.json',
        'full_id': 'e17_acceptable_use',
        'defend_set': 'e17_acceptable_use_inbox',
        'defend_host': 'nilesh',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Acceptable use', 'Security policy', 'Monitoring', 'Security awareness']}],
        # caepfix ca17: a full shell (the shared play stage before the flip) that keeps its `_defend` id.
        'ink_ask': {
            'landedGlobal': 'e17_landed',
            'offerLanded': "I'm off to the yard, but you've got me for one question. You've seen what that desk gave away, so ask me whatever's left.",
            'offerMissed': "I'm off to the yard, but you've got me for one question. Go on, ask me anything about the rules.",
            'choices': [
                ("Is football at lunch all right?", ["Yes. Personal use in your own time is fine.", "It's in the rules. Next time, ask me the one that isn't."]),
                ("Can I use a colleague's sign-in to cover?", ["No. A shared sign-in hides who did what.", "It's in the rules too. Ask the desk for access in your own name, and it takes about ten minutes."]),
                ("Can I take my work laptop abroad?", ["That one's an ask first. Tell your manager, then tell us where you're going, for how long and what's on it.", "Most trips get a quick yes. Some countries and some data need extra care, and asking is how we catch those."]),
            ],
            'close': "Right, the yard. Thanks for asking.",
        },
        'play_shell': {
            'variant': 'full',
            'stages': ['brief', 'play', 'flip', 'defend', 'debrief'],
            'keep_strings': ['flipHeading', 'flipPlay'],
            'keep_stages': ['play'],
            'drop_strings': ['defendOnly'],
            'episode_keys': ['play', 'stepLabels'],
            'globals': {'episode_e17_acceptable_use_defend_defend_drill_done': False, 'e17_landed': False, 'e17_pick_protection': '', 'e17_pick_converter': '', 'e17_pick_signin': '', 'e17_pick_file': '', 'e17_pick_screen': ''},
        },
        'defend': {
            'name': 'Acceptable use: can I?',
            'brief': "You start as someone outside Tarrowby Logistics, with a free converter on the dispatch desk's PC and one file to take. Then you sit at that desk for a week and make five everyday calls: pause the antivirus or not, install the free converter or not, sign in as a colleague or not, where to keep the customer export, and whether to lock the screen. Then sort 'can I?' moments into Allowed, Not allowed or Ask first, with the firm's rules in short on screen, and handle a short inbox.",
            'endGoal': "Look round the dispatch desk, set your week there, then sort the 'can I?' cards and handle the inbox at the training kiosk.",
            'aim': ('acceptable_use_aim', 'Sort the everyday moments', 'Sort the "can I?" cards and handle the inbox at the training kiosk.'),
            'task': ('sort_can_i', 'Sort the everyday moments'),
            'kiosk': ("A touch-screen kiosk showing the dispatch desk, the 'can I?' cards and a short inbox at Tarrowby Logistics: everyday moments to sort against the firm's rules.",
                      "A touch-screen kiosk showing the dispatch desk, the 'can I?' cards and a short inbox at Tarrowby Logistics. The desk, the cards and the inbox are all done."),
            'display': 'Acceptable use',
            'desc': "An awareness episode of about 16 minutes for all staff. Start as an outsider with a free file converter on a shared dispatch PC and one file to take, then sit at that desk: sort everyday 'can I?' moments against Tarrowby Logistics' own rules, and handle a short inbox. Each answer has its reason on screen, and reporting when you're unsure is always fine and never marked down.",
            'minutes': 16,
            'defendIntro': [{'condition': 'globalVars.episode_e17_acceptable_use_defend_defend_drill_done === true', 'text': "The cards are sorted. Now handle the short inbox, one message at a time, and report anything that breaks the firm's rules. There's no clock on you here."}, {'text': "Sort the everyday 'can I?' moments into Allowed, Not allowed or Ask first, with the reason on screen, then handle the short inbox. Ask first is for when the rules really leave it open. There's no clock on you here."}],
            'conclusion': ('Acceptable use done', "That's the dispatch desk, the 'can I?' moments and the inbox finished. If you still have a question, Nilesh has time for one: close this and talk to him."),
        },
    },
    'e19': {
        'frag': f'{AW}/e19/defend.json',
        'full_id': 'e19_malware_and_updates',
        'defend_set': 'e19_lock_the_doors',
        'defend_host': 'anjali',
        'host_position': {'x': 4.0, 'y': 3.8},
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Malware', 'Ransomware', 'Software updates', 'Security awareness', 'Incident reporting']}],
        'defend': {
            'name': 'Malware and updates: the desk inbox',
            'brief': "You're on a training day at Quayholt Insurance. Sort the desk inbox this afternoon: report or check anything that doesn't sit right. No real malware runs here.",
            'endGoal': 'Sort the desk inbox at the training kiosk.',
            'aim': ('lock_the_doors_aim', 'Sort the desk inbox', 'Sort the items waiting at the desk at the training kiosk.'),
            'task': ('lock_the_doors', 'Sort the desk inbox'),
            'kiosk': ("A touch-screen kiosk showing a Quayholt desk inbox: a handful of items to sort, some of them trying to open a door.",
                      "A touch-screen kiosk showing a Quayholt desk inbox. That's this one finished."),
            'display': 'Malware, ransomware and updates: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Cover a desk inbox at Quayholt Insurance: a document that wants you to switch something on, an app that wants to read your mail, a warning from the security software, a colleague whose screen has locked, and the genuine ones mixed in. Each answer is explained, and reporting when you're unsure is always fine and never marked down. No real malware runs.",
            'minutes': 8,
            'defendIntro': "Take the desk inbox one item at a time and decide what to do with each. Some of it is ordinary and some of it isn't. There's no clock on you here.",
            'conclusion': ('Desk inbox done', "That's the desk inbox finished. The debrief goes through each one."),
        },
    },
    'e20': {
        'frag': f'{AW}/e20/defend.json',
        'full_id': 'e20_remote_and_mobile_working',
        'defend_set': 'e20_on_the_road_inbox',
        'defend_host': 'zainab',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Remote working', 'Mobile devices', 'Public Wi-Fi', 'Shoulder surfing', 'Security awareness']}],
        'defend': {
            'name': 'On the road: tell the safe networks and pages from the fakes',
            'brief': "You're on a training day at Tarrowby Logistics. Working away from the depot, the public networks and sign-in pages keep coming up: some are safe to use, and some are built to catch you. Handle each one, and never type your work password into a Wi-Fi page. No real network is joined and no real password is typed here.",
            'endGoal': 'Sort the networks and pages at the training kiosk.',
            'aim': ('tell_them_apart_aim', 'Tell the safe networks and pages from the fakes', 'Work through the public networks and sign-in pages at the training kiosk.'),
            'task': ('tell_them_apart', 'Sort the networks and pages'),
            'kiosk': ("A touch-screen kiosk showing the public networks and sign-in pages you meet on the road: some safe, some look-alikes to catch you.",
                      "A touch-screen kiosk showing the public networks and sign-in pages. That's this one finished."),
            'display': 'Working away from the office: spot it',
            'desc': "An awareness episode of about 8 minutes for staff who work away from the office, on the sorting side only. Working away from Tarrowby Logistics: the café's real Wi-Fi and a look-alike, a page that wants your work password, a genuine lost-device notice and a fake one. Each answer is explained, and reporting when you're unsure is always fine and never marked down. No real network is joined and no real password is typed.",
            'minutes': 8,
            'defendIntro': "Go through the public networks and sign-in pages and decide what to do with each one. On the venue's own network, with the VPN, ordinary work is fine; a page that wants your work password, or a network named to look like the venue's, is the trap. Ask the venue for the network's name if you're unsure, and there's no clock on you here.",
            'conclusion': ('Networks and pages done', "You've worked through the networks and pages, safe ones and look-alikes; the debrief goes through each one."),
        },
    },
    'e11': {
        'frag': f'{AW}/e11/defend.json',
        'full_id': 'e11_misdirected_data',
        'defend_set': 'e11_carrholme_desk',
        'defend_host': 'tomasz',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Data protection', 'Information handling', 'Incident reporting', 'Security awareness']}],
        'defend': {
            'name': 'Misdirected data: the Care Laundry desk inbox',
            'brief': "You're at Carrholme Services, covering the Care Laundry desk. First you send Monday's overtime figures again, properly. Then items are waiting in the inbox: some routine, some for someone else to handle, one made to trick you. Sort them, and check or report anything that doesn't sit right.",
            'endGoal': "Sort the Care Laundry desk inbox at the training kiosk, after sending Monday's figures again.",
            'aim': ('desk_inbox_aim', 'Clear the Care Laundry desk inbox', 'Sort the items waiting at the Care Laundry desk at the training kiosk.'),
            'task': ('sort_desk_inbox', 'Sort the Care Laundry desk inbox'),
            'kiosk': ("A touch-screen kiosk showing the Care Laundry desk inbox at Carrholme Services: a handful of items to sort.",
                      "A touch-screen kiosk showing the Care Laundry desk inbox at Carrholme Services. Episode finished."),
            'display': 'Misdirected data: spot it',
            'desc': "An awareness episode of about 10 minutes for all staff, on the defending side only. At Carrholme Services, send Monday's overtime figures again, properly, then cover the Care Laundry desk inbox: some items are routine, some are requests or complaints that belong with the DPO, and one was made to trick you. Each answer is explained, and reporting when you're unsure is always fine and never marked down.",
            'minutes': 10,
            'defendIntro': "Take the Care Laundry desk inbox one item at a time. If personal data has gone to someone who shouldn't have it, tell the data protection officer (the DPO, who handles personal data mistakes) the same day. Check who really sent a 'resend it properly' ask before you trust it, and ring Payroll on a number you hold about a bank-change notice. A routine update, such as a new contact number, is ordinary work: do it. Report or check anything else that doesn't sit right.",
            'conclusion': ('Desk inbox done', "That's the Care Laundry desk inbox finished. The debrief goes through each one."),
        },
    },
    'e15': {
        'frag': f'{AW}/e15/defend.json',
        'full_id': 'e15_shadow_it',
        'defend_set': 'e15_shortcuts_inbox',
        'defend_host': 'nilesh',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Removable media', 'Cloud storage', 'Shadow IT', 'Security awareness']}],
        'defend': {
            'name': 'Shadow IT: the shortcuts',
            'brief': "You're on a training day at Tarrowby Logistics. This one is about shadow IT: staff using devices, apps, accounts or services that IT doesn't know about or hasn't approved, usually as a shortcut. Client files are due by Monday and the share is slow. USB sticks that turned up and 'quicker way' messages are waiting: some are safe, some aren't. Match each shortcut to the approved way, then sort the messages. Reporting or checking when you're unsure is always fine, though a real message does take a colleague's time to check.",
            'endGoal': 'Sort the inbox and match the swaps at the training kiosk.',
            'aim': ('shortcuts_aim', 'Sort the shortcuts', 'Sort the USB sticks that turned up and the shortcut messages, and match each shortcut to the approved way at the training kiosk.'),
            'task': ('sort_shortcuts', 'Sort the shortcuts'),
            'kiosk': ("A touch-screen kiosk showing a Tarrowby desktop: USB sticks that turned up, shortcut messages and the approved swaps to match.",
                      "A touch-screen kiosk showing a Tarrowby desktop. That's this one finished."),
            'display': 'Shadow IT: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only, on shadow IT: the devices, apps, accounts and services staff use without IT knowing, usually as a shortcut. Sort USB sticks that turned up and shortcut messages at Tarrowby Logistics, and match each shortcut to its approved way. Each answer is explained, and reporting when you're unsure is always fine, though a real message does take a colleague's time to check.",
            'minutes': 8,
            'defendIntro': "Now go through the USB sticks that turned up and the 'quicker way' messages and decide what to do with each. A found or posted stick goes to IT unplugged; if the official way is slow, ask IT rather than build a way round it. There's no clock on you here.",
            'conclusion': ('Shortcuts done', "You've worked through the inbox and the approved swaps. The debrief goes through each one."),
        },
    },
    'e9': {
        'frag': f'{AW}/e9/defend.json',
        'full_id': 'e9_passwords',
        'defend_set': 'e9_lock_it_down',
        'defend_host': 'nilesh',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Passwords', 'Passphrases', 'Multi-factor authentication', 'Security awareness', 'Usable security']}],
        'defend': {
            'name': 'Passwords and sign-in: lock the account down',
            'brief': "You're on a training day at Tarrowby Logistics. Someone has a password of yours, from a breach of a site you forgot you used, and your phone is buzzing with prompts. Lock the account down. No real password is ever typed here.",
            'endGoal': 'Lock the account down at the training kiosk.',
            'aim': ('lock_down_aim', 'Lock your account down', 'Work through the sign-in prompts and password choices at the training kiosk.'),
            'task': ('lock_the_account', 'Lock your account down'),
            'kiosk': ("A touch-screen kiosk set up as your Tarrowby account under attack: sign-in prompts to handle and password choices to make.",
                      "A touch-screen kiosk set up as your Tarrowby account. That's this one finished."),
            'display': 'Passwords and password managers: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Your own account at Tarrowby Logistics is under attack: sign-in prompts you didn't start, a message dressed up as IT, and password choices to make. Each answer is explained, and reporting when you're unsure is always fine and never marked down. No real password is ever typed.",
            'minutes': 8,
            'defendIntro': "Go through the sign-in prompts and password choices one at a time. Deny any prompt you didn't start, and pick the stronger option each time.",
            'conclusion': ('Passwords: finished', "You've worked through the prompts and the account options; the debrief goes through each one."),
        },
    },
    'e16': {
        'frag': f'{AW}/e16/defend.json',
        'full_id': 'e16_insider_risk',
        'defend_set': 'e16_leaver_week_inbox',
        'defend_host': 'anjali',
        # The kiosk reopens by itself on the debrief once Niamh's in-room ask is answered (kit_ca16_done).
        'step_aways': [{'id': 'found_stick', 'after': 'defend', 'event': 'episode_step_away', 'readyGlobal': 'kit_defend_done',
                        'doneGlobal': 'kit_ca16_done', 'pickedKey': 'stepAwayPicked', 'strings': 'stepAway', 'resumeOnDone': True}],
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Insider risk', 'Incident reporting', 'Access control', 'Security awareness']}],
        'defend': {
            'name': "Insider risk: a leaver's week",
            'brief': "You're at Quayholt Insurance during a leaver's last week. Insider risk is harm that comes from people who already have access: mostly by accident, sometimes on purpose. First you learn to raise a concern as facts, not a verdict on anyone; then you sort a short set of messages: an offer, a request to borrow a login, some sign-in prompts, a favour. Reporting or checking when you're unsure is always fine, though a real message does take a colleague's time to check. You are not being asked to investigate anyone.",
            'endGoal': 'Raise a concern fairly, then sort the messages at the training kiosk.',
            'aim': ('leaver_week_aim', 'Handle the leaver week', 'Go through the messages and the raise-a-concern step at the training kiosk.'),
            'task': ('handle_leaver_week', 'Handle the messages at the kiosk'),
            'kiosk': ("A touch-screen kiosk showing a short set of messages from a leaver's last week at Quayholt, and a fair way to raise a concern.",
                      "A touch-screen kiosk showing a short set of messages from a leaver's last week at Quayholt. Nothing left to do here."),
            'display': 'Insider risk: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Insider risk is harm that comes from people who already have access, mostly by accident, sometimes on purpose. Sort a short set of messages from a leaver's last week at Quayholt Insurance, and learn to raise a concern as facts, not a verdict. Each answer is explained, reporting when you're unsure is always fine, though a real message does take a colleague's time to check, and you are never asked to investigate anyone.",
            'minutes': 8,
            'defendIntro': "Raise a concern as facts, not a verdict on anyone, then go through the messages and decide what to do with each one. Keep your login to yourself, report what gets offered to you, and deny any sign-in prompt you didn't start. There's no clock on you here, and you are not being asked to investigate anyone.",
            'conclusion': ('Leaver week done', "You've worked through the concern step, the messages and the debrief. That's this episode finished."),
        },
    },
    'e14': {
        'frag': f'{AW}/e14/defend.json',
        'full_id': 'e14_social_media',
        'defend_set': 'e14_social_dms',
        'defend_host': 'julian',
        # E14: the sortDrill (Post or Not?) and privacyPanel come from e14/full_only.json via
        # defend_half_keys, so the defend-only shell carries both (section 13). The privacyPanel's
        # closesFacts name se_intel_df_* facts; a defend-only shell has no attack/OSINT, so
        # social.intelFacts would be absent and awareness.rb privacy_panel_checks would reject every
        # closesFacts id as undeclared. Smallest fix: carry the five facts (text + reduceNote only,
        # the two keys privacy-model.js reads) here and inject them into the defend-only social below;
        # no provides/subject/source, so board.rb needs nothing more and nothing else references them.
        # MA2 (E14_DESIGN_C1): the defend-only shell has no OSINT stage and no Dani, so its privacy-panel
        # fact rows are self-framed (second person), unlike the full shell's board, which carries Dani's
        # collected facts from attack.json. These feed only the generated defend-only shell.
        'defend_intel_facts': {
            'df_profile': {
                'text': "Your profile shows your employer, your team and your manager's name, there for anyone to read.",
                'reduceNote': "Lock your profile down: an attacker reads your employer, team and manager straight off a public profile.",
            },
            'df_system': {
                'text': "A job advert you shared names one of the firm's internal systems.",
                'reduceNote': "Don't name internal systems, security tools or suppliers; a hiring post can give one away.",
            },
            'df_badge': {
                'text': "A 'new kit' photo has your lanyard and a whiteboard in shot.",
                'reduceNote': "No badge, pass or screen in a photo; check what's behind you before you post.",
            },
            'df_leave': {
                'text': "A leave countdown says you're away all next week.",
                'reduceNote': "Keep leave private: saying you are away all next week tells an attacker when to strike and who's covering.",
            },
            'df_pet': {
                'text': "A dog photo, captioned as a 'name a pet' answer, gives your pet's name, a common security-question answer.",
                'reduceNote': "Keep pet, school, birthday and first car out of public view; use a made-up security answer kept in your manager.",
            },
        },
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Social media', 'Open source intelligence', 'Oversharing', 'Security awareness']}],
        'defend': {
            'name': 'Social media: the feed and the inbox',
            'brief': "You're on a training day at Merrin & Sallow Architects. A feed and an inbox are waiting: some posts are fine, some give too much away, and some messages were made to pull work details out of you. Sort them, close the gaps, and report the fakes. Reporting or checking when you're unsure is always fine and never marked down.",
            'endGoal': 'Sort the feed and the inbox at the training kiosk.',
            'aim': ('social_inbox_aim', 'Sort the feed and inbox', 'Go through the messages, the feed drill and your own settings at the training kiosk.'),
            'task': ('sort_social_inbox', 'Sort the feed and inbox'),
            'kiosk': ("A touch-screen kiosk showing a feed and an inbox at Merrin & Sallow: posts to weigh, messages to sort and settings to tighten.",
                      "A touch-screen kiosk showing a feed and an inbox at Merrin & Sallow. The feed, the inbox and the settings are all done."),
            'display': 'Social media and oversharing: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. Sort a feed and an inbox at Merrin & Sallow Architects: some posts give too much away, and some messages were built to pull work details out of you. Each answer is explained, and reporting when you're unsure is always fine and never marked down.",
            'minutes': 8,
            'defendIntro': "Go through the inbox and decide what to do with each message, mark the feed drafts Post, Tweak or Hold, and tighten your own settings. Look at what a message asks you to do; a friendly tone tells you nothing either way. There's no clock on you here.",
            'conclusion': ('Feed and inbox done', "You've worked through the feed, the inbox and the settings. The debrief goes through each one."),
        },
    },
    'e10': {
        'frag': f'{AW}/e10/defend.json',
        'full_id': 'e10_downloads_and_fake_checks',
        'defend_set': 'e10_browser_morning',
        'defend_host': 'niamh',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Phishing', 'Safe web', 'Malware', 'Security awareness', 'Usable security']}],
        'defend': {
            'name': 'Downloads and fake checks: a morning of web pages',
            'brief': "You're on a training day at Quayholt Insurance. You've a morning of ordinary work to get through, and the web keeps getting in the way: downloads, 'verify you are human' boxes, pop-ups that want you to call. For each page, decide whether to carry on, close and report, or go the trusted way. Nothing here touches a real site or runs on your computer.",
            'endGoal': "Sort the morning's web pages at the training kiosk.",
            'aim': ('browser_morning_aim', "Work through the morning's web pages", 'Work through the browser screens at the training kiosk.'),
            'task': ('work_browser_morning', 'Work through the web pages'),
            'kiosk': ("A touch-screen kiosk showing a morning of Quayholt browser screens to sort.",
                      "A touch-screen kiosk showing a morning of Quayholt browser screens. Nothing left to do here."),
            'display': 'Fake downloads and checks: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. A morning of web pages at Quayholt Insurance: fake checks, fake updates, fake alarms, extension prompts and dangerous downloads, with the genuine ones mixed in. Each answer is explained, and reporting when you're unsure is always fine and never marked down.",
            'minutes': 8,
            'defendIntro': "Go through the morning's web pages and decide what to do with each one: carry on, close and report, or go the trusted way. The rule holds as you go: no honest web page ever needs you to paste, run, install or call. Take them at your own pace.",
            'conclusion': ('Web pages done', "That's the morning's web pages finished. The debrief goes through each one."),
        },
    },
    'e18': {
        'frag': f'{AW}/e18/defend.json',
        'full_id': 'e18_credential_attacks_at_scale',
        'defend_set': 'e18_atscale_inbox',
        'defend_host': 'ama',
        'cybok': [{'ka': 'HF', 'topic': 'Human Factors',
                   'keywords': ['Passwords', 'Credential stuffing', 'Password spraying', 'Security awareness', 'Multi-factor authentication']}],
        'defend': {
            'name': 'Credential alerts: tell the real from the fake',
            'brief': "You're on a training day at Merrin & Sallow Architects. Someone has run a password-guessing campaign across the whole practice, and now a wave of alerts is arriving: a lockout, a new sign-in, a breach warning. Some are genuine; some are fakes built to catch you.",
            'endGoal': 'Handle the security alerts at the training kiosk.',
            'aim': ('tell_them_apart_aim', 'Tell the real alerts from the fakes', 'Work through the security alerts at the training kiosk.'),
            'task': ('handle_the_alerts', 'Handle the security alerts'),
            'kiosk': ("A touch-screen kiosk showing the alerts after a password-guessing campaign against the practice: some genuine, some fakes to catch you.",
                      "A touch-screen kiosk showing the alerts after a password-guessing campaign. That's this one finished."),
            'display': 'Password guessing at scale: spot it',
            'desc': "An awareness episode of about 8 minutes for all staff, on the defending side only. A password-guessing campaign has hit Merrin & Sallow Architects, and the alerts are arriving: a lockout, a sign-in alert, a breach warning, some genuine and some fakes. Each answer is explained, and reporting when you're unsure is always fine and never marked down. No real password is ever typed.",
            'minutes': 8,
            'defendIntro': "Go through the security alerts and decide what to do with each one. Report the fakes, act on the real ones the safe way, and there's no clock on you here.",
            'conclusion': ('Alerts done', "That's the alerts finished, genuine and fake. The debrief goes through each one."),
        },
    },
}


def load(ekey):
    frag = json.load(open(EPISODES[ekey]['frag']))
    return {s['id']: s for s in frag['triageSets']}, frag['awarenessEpisode']


DEFEND_HALF_KEYS = ('sortDrill', 'concernForm', 'privacyPanel')


def defend_half_keys(cfg, ep=None):
    """Defend-half keys come from full_only.json; a key that is not there is taken from the shared
    fragment's awarenessEpisode (`ep`), as E15's sortDrill is (it lives in defend.json)."""
    path = cfg.get('full_only') or os.path.join(os.path.dirname(cfg['frag']), 'full_only.json')
    fo = json.load(open(path)) if os.path.exists(path) else {}
    out = {k: strip_private(copy.deepcopy(fo[k])) for k in DEFEND_HALF_KEYS if k in fo}
    for k in DEFEND_HALF_KEYS:
        if k not in out and isinstance(ep, dict) and k in ep:
            out[k] = strip_private(copy.deepcopy(ep[k]))
    return out


def meta_for(display, desc, minutes, cybok):
    return {
        'display_name': display,
        'playtest': 'draft',  # owner-set level (AGENTS.md); only the owner sets ready
        'description': desc,
        'difficulty_level': 1,
        'scoring': 'completion',
        'secgen_scenario': None,
        'collection': 'training',
        'ui_theme': 'general',
        'estimated_duration_minutes': minutes,
        'cybok': cybok,
    }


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
    strings = strip_private(copy.deepcopy(EP['strings']))
    # m27 / aw2 pass 2: a defend-only shell has only brief/defend/debrief stages and no flip stage,
    # so drop every flip* string by prefix (not a fixed list; the runner never reads them) and drop
    # any strings.stages.<id> for a stage this shell doesn't have (E18 carried a dead stages.osint).
    # Keep noBlameLine, defendOnly, mondayCard, brief, conceptPanel, defendIntro.
    # caepfix ca17: an episode may name `play_shell`, the one per-episode override: a full variant (the
    # shared `play` stage before the flip) that keeps its `_defend` id. It lists the stage order, the
    # flip strings and stage copy it keeps, the strings it drops, the episode keys it takes from the
    # fragment (`play`) and the extra globals it declares. Absent, nothing below changes.
    pl = cfg.get('play_shell')
    keep_flip = set(pl['keep_strings']) if pl else set()
    for _flip_key in [k for k in strings if k.startswith('flip') and k not in keep_flip]:
        strings.pop(_flip_key, None)
    if isinstance(strings.get('stages'), dict):
        keep_stages = ('brief', 'defend', 'debrief') + (tuple(pl['keep_stages']) if pl else ())
        strings['stages'] = {k: v for k, v in strings['stages'].items() if k in keep_stages}
        if not strings['stages']:
            strings.pop('stages', None)
    for _drop in (pl['drop_strings'] if pl else ()):
        strings.pop(_drop, None)
    strings['brief'] = EP['_defendOnly']['brief']
    strings['defendIntro'] = d['defendIntro']
    # Optional per-episode defend-shell wording that differs from the fragment (which the full episode's
    # erb shares: test/js social-awareness-fragment-erb-parity). Absent, nothing changes.
    strings.update(cfg.get('strings_override', {}))
    if 'voicePanel' in d:
        strings['voicePanel'] = copy.deepcopy(d['voicePanel'])
    defend = strip_private(copy.deepcopy(EP['defend']))
    defend['stage'] = None
    defend.pop('setId')   # the shell names the set it carries (cfg['defend_set']), e.g. a twin-only set
    ep = {
        'id': ep_id,
        'role': EP['role'], 'company': EP['company'], 'brand': copy.deepcopy(EP['brand']),
        'variant': pl['variant'] if pl else 'defendOnly',
        'durationTargetMin': d['minutes'],
        'scopeNote': EP['_defendOnly']['scopeNote'],
        'stages': list(pl['stages']) if pl else ['brief', 'defend', 'debrief'],
        'conclusionTaskId': d['task'][0],
        'defend': {'setId': cfg['defend_set'], 'stage': defend.pop('stage'),
                   'reportAlwaysVisible': defend.pop('reportAlwaysVisible', True), **defend},
        'strings': strings,
        'debrief': strip_private(copy.deepcopy(EP['debrief'])),
    }
    # Defend-half episode keys run inside the defend stage, so a defend-only shell carries them too.
    # They are read from the episode's full_only.json (or an explicit EPISODES 'full_only' path), never
    # from defend.json. mistake, flip, flipMontageByChoice, flipAftermath, guess and world stay out.
    ep.update(defend_half_keys(cfg, EP))
    for _k in (pl['episode_keys'] if pl else ()):
        ep[_k] = strip_private(copy.deepcopy(EP[_k]))
    globals_ = {
        f'episode_{ep_id}_state': {},
        'se_awareness_records': [],
        f'{prefix}percent': 0,
        f'{prefix}reportRate': 0,
        done: False,
    }
    if pl:
        globals_.update(copy.deepcopy(pl['globals']))
    if cfg.get('ink_ask'):
        globals_['asked_one'] = False   # the host's one-question flag must sync, or the question is offered again after a reload
    host = HOSTS[cfg['defend_host']]
    ink_name = host['id']
    if cfg.get('step_aways'):
        # A hand-authored step-away list (plan E3), for a twin whose step-away must resume the kiosk on its own
        # (resumeOnDone). apply_kit adds no legacy `stepAway: true` beside a `stepAways` list.
        ep['stepAways'] = copy.deepcopy(cfg['step_aways'])
    social = {'triageSets': [s], 'awarenessEpisode': ep}
    # E14 only: the defend-only shell keeps the privacyPanel (a defend-half key), whose closesFacts
    # name se_intel_df_* facts. With no attack half there is no social.intelFacts, so declare the
    # named facts here (text + reduceNote only) for the panel to render and the validator to accept.
    # Each declared fact's se_intel_<id> global must also be declared (facts are synced to ink); the
    # panel reads them read-only and in a defend-only shell they stay false (no board was collected).
    if cfg.get('defend_intel_facts'):
        social['intelFacts'] = copy.deepcopy(cfg['defend_intel_facts'])
        for _fid in cfg['defend_intel_facts']:
            globals_[f'se_intel_{_fid}'] = False
    row = office_kit.row_for(mission)   # None: tier 'none', no kit
    if row and row.get('handAuthored'):
        row = None   # only apply_training_room.py --kit touches a hand-authored shell
    sc = scenario(mission, d['name'], d['brief'], d['endGoal'], d['aim'], d['task'], done, globals_,
                  social, host, ink_name, d['kiosk'], d['conclusion'],
                  tier=office_kit.tier_of(row), kit_row=row)
    if cfg.get('complete_on_debrief'):
        # ca12 persona R1209 m3: the "Objective Complete" toast fired on the defend stage's `_complete`
        # global and covered the result headline. Landed mapping indices never move or change, so index 0
        # keeps its eventPattern and is neutralised with a condition that is never true; a new mapping
        # appended LAST completes the task once the debrief stage is done (the state's `done` list gains
        # 'debrief'; debriefSeen is only written for episodes with a step-away beat, which ca12 has none
        # of), so the toast comes after the learner has read the result.
        _maps = sc['rooms']['training_room']['npcs'][0]['eventMappings']
        _m = _maps[0]
        _task = _m['completeTask']
        _m['condition'] = 'false'
        _maps.append({'eventPattern': f'global_variable_changed:episode_{ep_id}_state',
                      'condition': "data.value.done.includes('debrief')",
                      'onceOnly': True, 'completeTask': _task})
    if cfg.get('host_position'):
        # ca19 persona R1 m6: the host stands where she would block the kiosk approach after her chat.
        # An episode may move her; HOST_POSITION (shared by every episode) stays as it is.
        sc['rooms']['training_room']['npcs'][0]['position'] = copy.deepcopy(cfg['host_position'])
    # titleScreenName sits right after scenario_name.
    sc = {k2: v2 for k, v in sc.items() for k2, v2 in
          (((k, v), ('titleScreenName', TITLE_NAMES[ekey])) if k == 'scenario_name' else ((k, v),))}
    if cfg.get('resumeSpawn'):
        # Engine batch 13 (resume-spawn.js): where a reloaded learner respawns. Placed right after startPosition.
        sc = {k2: v2 for k, v in sc.items() for k2, v2 in
              (((k, v), ('resumeSpawn', copy.deepcopy(cfg['resumeSpawn']))) if k == 'startPosition' else ((k, v),))}
    meta = meta_for(d['display'], d['desc'], d['minutes'], cfg['cybok'])
    ink = ink_source(f"Awareness {ekey.upper()}, defend only", host, done, LINES[(ekey, 'defend')], ask=cfg.get('ink_ask'))
    return mission, sc, meta, ink_name, ink


USAGE = 'usage: gen_e8_e17_shells.py [--repo <checkout>] <out_dir>'
HELP = (f'{USAGE}\n\n'
        'Build the E8-E20 awareness defend-only shells into <out_dir> (one folder per episode).\n'
        '  --repo <checkout>   repo root (default: the checkout this script sits in)\n'
        '  -h, --help          show this message and exit\n\n'
        '<out_dir> is required and must not start with "-".')


def main():
    # --repo was already consumed by _arg_repo() at import; argv here is [--help?] <out_dir>.
    argv = sys.argv[1:]
    if '-h' in argv or '--help' in argv:
        print(HELP)
        return
    if not argv:
        sys.exit(USAGE)
    out = argv[0]
    if out.startswith('-'):
        # Two agents created a stray ./--help/ folder by running this with --help; refuse it.
        sys.exit(f'refusing an output folder that starts with "-": {out!r}\n{USAGE}')
    built = [defend_only(k) for k in ('e8', 'e11', 'e15', 'e17', 'e19', 'e9', 'e16', 'e20', 'e14', 'e13', 'e12', 'e10', 'e18')]
    hand = awareness_deploy.hand_authored_ids()
    for mission, sc, meta, ink_name, ink in built:
        if mission in hand:
            # office_kits/episodes.json: only apply_training_room.py touches this shell
            print('skipped (hand-authored)', mission)
            continue
        d = os.path.join(out, mission)
        os.makedirs(os.path.join(d, 'ink'), exist_ok=True)
        with open(os.path.join(d, 'scenario.json.erb'), 'w') as f:
            json.dump(sc, f, indent=2, ensure_ascii=False)
            f.write('\n')
        meta = with_title_art(meta, mission)
        meta = awareness_deploy.with_result_fields(meta, sc)
        with open(os.path.join(d, 'mission.json'), 'w') as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
            f.write('\n')
        with open(os.path.join(d, 'ink', f'{ink_name}.ink'), 'w') as f:
            f.write(ink)
        print('wrote', d)


if __name__ == '__main__':
    main()
