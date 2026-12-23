// Feeling Blu Challenge - Web Security CTF Lab Sheet
// Based on HacktivityLabSheets: introducing_attacks/9_feeling_blu.md
// Author: Anatoliy Gorbenko, Z. Cliffe Schreuders, Andrew Scholey
// License: CC BY-SA 4.0

// Global persistent state
VAR instructor_rapport = 0
VAR ctf_mastery = 0
VAR challenge_mode = "guided" // "guided" or "ctf"
VAR ctf_intro_said = false

// Global variables (synced from scenario.json.erb)
VAR player_name = "Agent 0x00"

// NPC item inventory variables
VAR has_notes = false

=== start ===
~ instructor_rapport = 0
~ ctf_mastery = 0

#complete_task:talk_to_instructor
{start > 1 or intro_timed: Welcome back.} What would you like to discuss?

-> feeling_blu_hub

// ===========================================
// TIMED INTRO CONVERSATION (Game Start)
// ===========================================

=== intro_timed ===
~ instructor_rapport = 0
~ ctf_mastery = 0

#complete_task:talk_to_instructor
Welcome to the Feeling Blu CTF Challenge. I'm your CTF Challenge Coordinator.

This one brings the whole course together. You'll break into a web server, get a shell, raise your privileges to root and hunt for flags.

Use these techniques only on systems you have permission to test.

Three steps.

One: pick up the Lab Sheet Workstation here and open it from your inventory. It has the written instructions and exercises.

Two: go through the north door to the VM Lab Room and start the VMs at the terminals there.

Kali is your attacker machine. The web server is your target.

Three: find the flags. A flag is a secret code word hidden on the web server. Type each one into the Flag Submission Terminal in the VM Lab Room.

Your objectives list always shows the next step.

Before you start, choose how you want to work. Guided: I teach each stage. CTF: you work it out alone. In either mode, ask me for a hint when you're stuck.

-> choose_path

// ===========================================
// MAIN HUB
// ===========================================

=== feeling_blu_hub ===
{challenge_mode == "ctf": -> ctf_mode_hub | -> guided_mode_hub}

// Back to the current mode's choices without its prompt
=== feeling_blu_menu ===
{challenge_mode == "ctf": -> ctf_mode_menu | -> guided_mode_menu}

=== end_session ===
#exit_conversation
-> feeling_blu_menu

=== choose_path ===
How do you want to tackle it?

+ [Pure CTF mode - minimal guidance, maximum challenge]
    ~ challenge_mode = "ctf"
    ~ ctf_mastery += 20
    #influence_increased
    Good. You get the target and the tools. The route is yours to find.

    If you're truly stuck, ask me for a hint. I'll start with a nudge.

    -> ctf_mode_hub

+ [Guided mode - walk me through the techniques]
    ~ challenge_mode = "guided"
    ~ instructor_rapport += 10
    #influence_increased
    Good. I'll explain each stage: scanning, getting in, and what to do once you're in.

    Ask about a stage before you try it. The lab sheet has the exact steps.

    -> guided_mode_hub

// ===========================================
// CTF MODE
// ===========================================

=== ctf_mode_hub ===
// The introduction once; later returns get one short line so the menu is never bare.
{ not ctf_intro_said:
    ~ ctf_intro_said = true
    This is CTF mode. Here's all you get.

    Target: A web server running on your victim VM.

    Objectives: find six flags, get a shell, and raise your privileges to root.

    Tools on Kali: Nmap, Dirb, Nikto, Metasploit and OWASP ZAP.
- else:
    What do you need?
}

-> ctf_mode_menu

=== ctf_mode_menu ===
+ (asked_0) [What tools should I start with?]
    Follow the usual order: scan, get in, look around, then raise your privileges.

    Start by finding out what's running. Nmap for services, then Dirb and Nikto for the website.

    { asked_0 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

    -> ctf_mode_hub

+ [Tell me about the web security tools]
    -> web_tools_intro

+ [Give me a command reference card]
    -> commands_reference

+ [I'd like a hint]
    -> challenge_tips

+ [I want to switch to guided mode]
    -> switch_to_guided

+ [That's all for now]
    -> end_session

=== switch_to_guided ===
~ challenge_mode = "guided"
Guided mode it is. Pick a stage to learn about, or ask for a hint.

-> guided_mode_menu

// ===========================================
// GUIDED MODE
// ===========================================

=== guided_mode_hub ===
What would you like to look at?

-> guided_mode_menu

=== guided_mode_menu ===
+ [Scanning and web tools]
    -> recon_topics

+ [Getting in: exploits and brute force]
    -> exploit_topics

+ [After the break-in: users and root]
    -> after_topics

+ [Give me a command reference card]
    -> commands_reference

+ [I'd like a hint]
    -> challenge_tips

+ [Switch to CTF mode (no lessons, hints only if I ask)]
    ~ challenge_mode = "ctf"
    -> ctf_mode_hub

+ [That's all for now]
    -> end_session

// ===========================================
// TOPIC GROUPS
// ===========================================

=== recon_topics ===
Which part?

+ [Reconnaissance: what to scan for]
    -> phase_1_recon
+ [Dirb, Nikto and OWASP ZAP]
    -> web_tools_intro
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session

=== exploit_topics ===
Which part?

+ [Exploiting the website's software]
    -> phase_2_exploitation
+ [Brute forcing a password (optional)]
    -> phase_3_bruteforce
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session

=== after_topics ===
Which part?

+ [Looking around and switching users]
    -> phase_4_post_exploit
+ [Privilege escalation to root]
    -> phase_5_privesc
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session

// ===========================================
// SCANNING AND WEB TOOLS
// ===========================================

=== web_tools_intro ===
Three tools for websites.

{ web_tools_intro == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Dirb finds hidden files and directories by trying names from a word list.

Nikto checks a web server for dangerous files, old software and bad settings.

OWASP ZAP sits between your browser and the website, so you can capture, change and replay requests.

-> web_tools_menu

=== web_tools_menu ===
* (asked_1) [How do I use Dirb?]
    Point it at the website's address. It tries common paths such as /admin/ and /backup/.

    Open what it finds in your browser to see what each file is.

    { asked_1 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_2) [How do I use Nikto?]
    Point it at the website too. It checks for thousands of known problems.

    Each finding comes with a reference, so you can read what it means and whether it helps an attack.

    { asked_2 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_3) [How do I use OWASP ZAP?]
    Set your browser to send its traffic through ZAP. Then every request and response shows up in ZAP's history.

    From there you can change a request and send it again, or send many versions of it.

    { asked_3 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ {challenge_mode == "guided"} [Back to scanning topics]
    -> recon_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> web_tools_menu

=== phase_1_recon ===
Reconnaissance comes first: find out what's running before you attack anything.

{ phase_1_recon == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Every later stage builds on what you find here, so take your time.

-> phase_1_recon_menu

=== phase_1_recon_menu ===
* (asked_4) [What should I scan for?]
    Scan every port on the server with Nmap, with version detection on. That shows its services and their versions.

    Then scan the website with Dirb for hidden files, and with Nikto for known problems.

    The exact commands are on the command reference card.

    { asked_4 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_5) [What am I looking for?]
    First, which content management system, or CMS, runs the website. Its name and version tell you which exploits might work.

    Second, files the site doesn't link to: notes, logs, backups. They sometimes leak usernames or passwords.

    Third, an admin login page. Write down everything you find.

    { asked_5 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to scanning topics]
    -> recon_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> phase_1_recon_menu

// ===========================================
// GETTING IN
// ===========================================

=== phase_2_exploitation ===
Exploitation means using a known flaw in the software you found to run your own code on the server.

{ phase_2_exploitation == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

-> phase_2_exploitation_menu

=== phase_2_exploitation_menu ===
* (asked_7) [How do I find an exploit?]
    Search Metasploit for the name of the software you found. Then read each module's info.

    It tells you what the module does, which versions it works on and which options it needs. Code execution modules are the ones that give you a shell.

    { asked_7 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_8) [What does a web exploit need?]
    Always the target's address. Some exploits only work for a logged-in user, so they need a username and password too.

    Show the module's options to see what's still missing. If it works, you get a Meterpreter shell as the web server's user.

    { asked_8 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_9) [What if I don't have the password?]
    Check every file you found again. Passwords do leak.

    If you have a username but no password, you can brute force the login with OWASP ZAP. That's the optional brute force part.

    { asked_9 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to getting-in topics]
    -> exploit_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> phase_2_exploitation_menu

=== phase_3_bruteforce ===
Brute forcing means trying many passwords against a login. You need it only if you found a username but no password.

{ phase_3_bruteforce == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Many logins defend against it with CSRF tokens and rate limiting.

-> phase_3_bruteforce_menu

=== phase_3_bruteforce_menu ===
* (asked_11) [How does CSRF protection work?]
    The server puts a random token in each page it sends. The next request must send that token back.

    So an old request replayed with a new password fails. ZAP can copy the fresh token from each response into the next request.

    { asked_11 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_12) [How does rate limiting work?]
    After a few failed logins from one IP address, the site blocks that address for a while.

    Some sites trust the X-Forwarded-For header to tell them the client's address. Change it on every attempt, and each one looks like a new client.

    { asked_12 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_13) [How do I spot the right password?]
    Watch the response codes. A failed login usually shows the form again, with 200. A successful one usually redirects, with 301 or 302.

    The lab sheet has the ZAP steps.

    { asked_13 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to getting-in topics]
    -> exploit_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> phase_3_bruteforce_menu

// ===========================================
// AFTER THE BREAK-IN
// ===========================================

=== phase_4_post_exploit ===
Once you're in, find out who you are, look around, and hunt for flags.

{ phase_4_post_exploit == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

-> phase_4_post_exploit_menu

=== phase_4_post_exploit_menu ===
* (asked_14) [What Meterpreter commands should I use?]
    Meterpreter has commands to show who you are, describe the system, move around and read files.

    One more drops you into a normal Linux shell. The exact commands are on the command reference card.

    { asked_14 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_15) [Where should I look for flags?]
    Start where you land. Then look in each user's home directory. Different users can hold different flags.

    Root's home directory needs root, so leave it until you've raised your privileges.

    { asked_15 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_16) [How do I switch users?]
    Drop from Meterpreter to a Linux shell, then use su with the user's name. You'll need that user's password.

    People reuse passwords, so try any you've already found.

    { asked_16 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to after-break-in topics]
    -> after_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> phase_4_post_exploit_menu

=== phase_5_privesc ===
Your shell probably runs as the web server's user, www-data, with few rights.

{ phase_5_privesc == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

To read everything on the server, root's files included, you need root.

-> phase_5_privesc_menu

=== phase_5_privesc_menu ===
* (asked_17) [How do I check my privileges?]
    whoami and id show who you are. sudo can list what you're allowed to run as root.

    sudo wants a proper terminal, and a shell from Meterpreter isn't one. Python can start one for you. The exact commands are on the command reference card.

    { asked_17 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_18) [How can sudo lead to root?]
    If sudo lets you run a program as root, everything that program does runs as root.

    Some programs can start other commands: pagers, editors, scripting languages. If one of those runs as root, so does the command it starts.

    { asked_18 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to after-break-in topics]
    -> after_topics
+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> phase_5_privesc_menu

// ===========================================
// COMMAND CARD
// ===========================================

=== commands_reference ===
{ commands_reference == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

{has_notes:
    #give_item:notes:feeling_blu_commands_card
    Here's a command reference card. It has every command from these lessons.
    It's in your notepad now. Open it whenever you need it.
- else:
    You already have the command card. It's in your notepad.
}

+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session

// ===========================================
// HINTS (a nudge first, more only on request; both modes)
// ===========================================

=== challenge_tips ===
{ challenge_tips == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Which part are you stuck on? I'll start with a nudge. Ask again if you need more.

-> challenge_tips_menu

=== challenge_tips_menu ===
* (hint_recon_1) [Finding a way in]
    -> hint_recon_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

+ (hint_recon_2) {hint_recon_1} [{hint_recon_2:Go over the hints on finding a way in again|I'm still stuck finding a way in}]
    { hint_recon_2 > 1:
        -> hint_recon_1_text ->
    }
    -> hint_recon_2_text ->

* (hint_exploit_1) [Getting a shell]
    -> hint_exploit_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

+ (hint_exploit_2) {hint_exploit_1} [{hint_exploit_2:Go over the hints on getting a shell again|I'm still stuck getting a shell}]
    { hint_exploit_2 > 1:
        -> hint_exploit_1_text ->
    }
    -> hint_exploit_2_text ->

* (hint_root_1) [Becoming root]
    -> hint_root_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

* (hint_root_2) {hint_root_1} [I'm still stuck becoming root]
    -> hint_root_2_text ->

+ (hint_root_3) {hint_root_2} [{hint_root_3:Go over the hints on becoming root again|I'm still stuck becoming root}]
    { hint_root_3 > 1:
        -> hint_root_1_text ->
        -> hint_root_2_text ->
    }
    -> hint_root_3_text ->

* (hint_flags_1) [Finding the flags]
    -> hint_flags_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

+ (hint_flags_2) {hint_flags_1} [{hint_flags_2:Go over the hints on finding the flags again|I'm still stuck finding the flags}]
    { hint_flags_2 > 1:
        -> hint_flags_1_text ->
    }
    -> hint_flags_2_text ->

+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
- -> challenge_tips_menu

// Hint texts, each written once: first asking and "go over the hints again" both use them.
=== hint_recon_1_text ===
    Scan every port, then look hard at the website itself. Which software runs it? Which files does it have that it doesn't link to?
->->

=== hint_recon_2_text ===
    Run Dirb against the website and open every file it finds. One of them leaks a username, and maybe more.

    The admin login page shows which CMS runs the site.
->->

=== hint_exploit_1_text ===
    Search Metasploit for the CMS's name, and read the info of each module it finds.
->->

=== hint_exploit_2_text ===
    The CMS is Bludit. Its image upload exploit runs your code, but it needs an admin username and password.

    Look for both in the files Dirb found. Only a username? Brute force the password with ZAP, as in the lab sheet's optional part.
->->

=== hint_root_1_text ===
    Listing sudo rights asks for a password, and you may not have one for the web server's user.

    So find one first. Which other users are on this system, and whose password might you have?
->->

=== hint_root_2_text ===
    Get a proper terminal, then use su to switch to the Bludit admin, with the password you found.

    Then ask sudo what that account may run as root.
->->

=== hint_root_3_text ===
    You may run less, a pager, on one file as root. less can run a shell command from inside it.

    Check less's help screen to see how. Whatever it runs, runs as root.
->->

=== hint_flags_1_text ===
    There are six. One is on the website, before you log in. Two are reachable once you have a shell. Three need root.
->->

=== hint_flags_2_text ===
    Look where you land, and in each user's home directory. Root's home directory holds the last ones.

    One is inside an encrypted zip file in root's home. The file name hints at its password.
->->

// ===========================================
// ALL FLAGS SUBMITTED (eventMapping: objective_aim_completed:complete_vm_lab)
// ===========================================

=== flags_completed_congrats ===
~ instructor_rapport += 10
~ ctf_mastery += 10
#influence_increased

Every flag found. That's the challenge beaten.

You took a web server from first scan to full control: found the way in, got a shell, searched the system and escalated to root.

That's a real engagement end to end. Write up what you did while it's fresh. In the field, the report is what the client pays for.

+ [Back to main menu]
    -> feeling_blu_hub
+ [That's all for now]
    -> end_session
