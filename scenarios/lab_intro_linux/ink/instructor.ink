// ===========================================
// LINUX FUNDAMENTALS AND SECURITY LAB
// Introduction to Linux and Security
// ===========================================
// Game-Based Learning replacement for lab sheet
// Original: introducing_attacks/1_intro_linux.md
// ===========================================

// Progress tracking
VAR linux_basics_discussed = false
VAR command_line_skills_discussed = false
VAR vi_editor_discussed = false
VAR piping_discussed = false
VAR redirection_discussed = false
VAR networking_discussed = false
VAR ssh_discussed = false
VAR hydra_discussed = false
VAR kali_intro_discussed = false

// Detailed topic tracking
VAR pwd_ls_discussed = false
VAR file_manipulation_discussed = false
VAR man_pages_discussed = false
VAR piping_examples_discussed = false
VAR redirection_examples_discussed = false
VAR ifconfig_discussed = false
VAR ssh_basics_discussed = false
VAR ssh_x_forwarding_discussed = false
VAR bruteforce_basics_discussed = false

// Challenge completion
VAR completed_vi_challenge = false
VAR completed_piping_challenge = false
VAR completed_ssh_challenge = false
VAR completed_hydra_challenge = false

// Instructor relationship
VAR instructor_rapport = 0
VAR deep_dives_completed = 0

// Global variables (synced from scenario.json.erb)
VAR player_name = "Agent 0x00"
VAR lockpicking_key_received = false
VAR vm_lab_flags_done = false

// NPC item inventory variables
VAR has_key = false
VAR has_notes = false

// ===========================================
// ENTRY POINT - LINUX INSTRUCTOR
// ===========================================

=== start ===
~ instructor_rapport = 0

#complete_task:talk_to_instructor
Welcome back. What would you like to discuss?

-> linux_training_hub

// ===========================================
// TIMED INTRO CONVERSATION (Game Start)
// ===========================================

=== intro_timed ===
~ instructor_rapport = 0

#complete_task:talk_to_instructor
Welcome to Linux Fundamentals and Security. I'm your technical instructor for this session.

Today you'll learn the Linux command line, remote access with SSH, and your first password attack.

Everything you need is here in this room. Three steps.

One: pick up the Lab Sheet Workstation and open it from your inventory. It has the written instructions and exercises.

Two: start the VMs at the two VM terminals. Kali is your attacker machine. The Desktop VM is your target.

Three: the lab sheet leads you to flags. A flag is a secret code word hidden on the Desktop VM. Type each one into the Flag Submission Terminal in this room.

Your objectives list always shows the next step. Ask me about any topic whenever you like, or ask for a hint if you get stuck.

-> linux_training_hub

// ===========================================
// MAIN TRAINING HUB
// ===========================================

=== linux_training_hub ===

What would you like to cover?

-> linux_training_hub_menu

=== linux_training_hub_menu ===

+ [Linux and Kali: what they are and why we use them]
    -> background_topics
+ [Working at the command line]
    -> command_line_topics
+ [Networks and SSH]
    -> network_topics
+ [Attacking SSH with Hydra]
    -> hydra_intro
+ [Give me a command reference card]
    -> commands_reference
+ [I'd like a hint]
    -> challenge_tips
+ {vm_lab_flags_done and has_key} [Can I have the key to the lockpicking room?]
    -> collect_lockpicking_key
+ [I'm ready to start the practical exercises]
    -> ready_for_practice
+ [That's all for now]
    -> end_session

// ===========================================
// TOPIC GROUPS
// ===========================================

=== background_topics ===
Which part?

+ [Learn about Linux basics and why it matters]
    -> linux_basics_intro
+ [Introduction to Kali Linux]
    -> kali_intro
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== command_line_topics ===
Which part?

+ [Essential command-line skills]
    -> command_line_skills
+ [Learn the vi editor]
    -> vi_editor_intro
+ [Piping between programs]
    -> piping_intro
+ [Redirecting input and output]
    -> redirection_intro
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== network_topics ===
Which part?

+ [Basic Linux networking]
    -> networking_basics
+ [Remote shell access with SSH]
    -> ssh_intro
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

// ===========================================
// LINUX BASICS
// ===========================================

=== linux_basics_intro ===
~ linux_basics_discussed = true
{ linux_basics_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Excellent starting point. Let me explain why Linux matters for security work.

Linux is the backbone of modern internet infrastructure. Google, Facebook, Amazon—they all run Linux servers at massive scale. When you're conducting penetration tests or investigating security incidents, you'll encounter Linux systems constantly.

More importantly for us, the best security tools are Linux-native. Kali Linux contains hundreds of specialized tools for penetration testing, forensics, and security analysis. Mastering Linux means mastering your toolkit.

Linux comes in many "distributions"—different flavors packaged for different purposes. Ubuntu for ease of use, Debian for stability, Kali for security testing. They all share the same core commands and concepts, so learning one helps you understand them all.

-> linux_basics_intro_menu

=== linux_basics_intro_menu ===

* [Why not just use Windows?]
    ~ deep_dives_completed += 1
    You: Why can't we just use Windows for security work?
    -> windows_comparison
* [What makes Kali special?]
    ~ deep_dives_completed += 1
    You: What specifically makes Kali Linux the industry standard?
    -> kali_explanation
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== windows_comparison ===
{ windows_comparison == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Fair question. Windows absolutely has its place—many enterprise environments are Windows-heavy, and you'll need those skills too.

But for offensive security work, Linux has three major advantages:

First, the tools. Most cutting-edge security research happens in the open-source community, and those tools are Linux-first. Sure, some get ported to Windows eventually, but you'll always be behind the curve.

Second, the control. Linux gives you deep system access and transparency. You can see exactly what's happening, modify anything, and automate everything. That level of control is crucial when you're trying to exploit systems or analyze malware.

Third, the culture. The security community lives in Linux. Understanding Linux means understanding how other security professionals work, communicate, and share knowledge.

{ windows_comparison == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> linux_basics_intro_menu

=== kali_explanation ===
{ kali_explanation == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Kali is essentially a curated arsenal of security tools, all pre-configured and ready to use.

Offensive Security—the company behind Kali—maintains hundreds of tools across every category: information gathering, vulnerability analysis, wireless attacks, exploitation, post-exploitation, forensics, you name it.

What makes Kali special isn't just the tools, though. It's the integration. Everything works together. The tools are kept up-to-date. Documentation is solid. And it's become the lingua franca of penetration testing—when security professionals share techniques, they assume you're using Kali.

Think of it like this: you *could* build your own toolkit from scratch, hunting down each tool individually and figuring out dependencies. Or you could use Kali and get straight to the actual security work.

{ kali_explanation == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> linux_basics_intro_menu

// ===========================================
// COMMAND-LINE SKILLS
// ===========================================

=== command_line_skills ===
~ command_line_skills_discussed = true
{ command_line_skills == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Right, let's build your command-line fundamentals. These are skills you'll use every single day in the field.

The command line might seem archaic compared to graphical interfaces, but it's exponentially more powerful. You can automate tasks, chain commands together, work on remote systems, and handle massive datasets—all from a simple text interface.

I'll cover the essential commands: navigating the filesystem, manipulating files and directories, viewing content, and getting help when you're stuck.

-> command_line_skills_menu

=== command_line_skills_menu ===

+ [Show me the navigation commands]
    ~ pwd_ls_discussed = true
    You: How do I navigate the filesystem?
    -> navigation_commands
+ [How do I work with files?]
    ~ file_manipulation_discussed = true
    You: What about creating and editing files?
    -> file_manipulation
+ [How do I get help when stuck?]
    ~ man_pages_discussed = true
    You: What if I don't know what a command does?
    -> man_pages
+ [Can I have a command reference card?]
    -> commands_reference
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== navigation_commands ===
{ navigation_commands == 1:
    ~ instructor_rapport += 3
    # influence_increased
}

Navigation is your foundation. Here are the essentials:

pwd - "print working directory". Shows exactly where you are in the filesystem. Lost? Run pwd.

ls - lists files in your current directory. Add "-la" for detailed information including hidden files and permissions. You'll use "ls -la" constantly.

cd - "change directory". Moves you around the filesystem. "cd .." goes up one level, "cd" alone takes you home.

Pro tip: pressing Tab autocompletes filenames and commands. Type a few letters, hit Tab, save yourself endless typing. And use the up arrow to cycle through previous commands.

-> navigation_commands_menu

=== navigation_commands_menu ===

* (asked_1) [Tell me more about ls flags]
    You: What other useful flags does ls have?
    Great question. "ls -lt" sorts by modification time, newest first. "ls -lh" shows human-readable file sizes. "ls -lR" recursively lists subdirectories. You can combine them: "ls -lhta" shows all files, human-readable sizes, sorted by time.
    { asked_1 == 1:
        ~ instructor_rapport += 5
        # influence_increased
    }
    -> navigation_commands_menu
* (asked_2) [What about hidden files?]
    You: What are hidden files?
    In Linux, files starting with "." are hidden—they don't show up in normal ls output. Configuration files are typically hidden. Use "ls -a" to see them. You'll frequently need to examine hidden config files during security assessments.
    { asked_2 == 1:
        ~ instructor_rapport += 5
        # influence_increased
    }
    -> navigation_commands_menu
+ [Back to the command-line topics]
    -> command_line_followup
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== command_line_followup ===
+ {not navigation_commands} [Show me the navigation commands]
    -> navigation_commands
+ {not file_manipulation} [Show me file manipulation commands]
    -> file_manipulation
+ {not man_pages} [How do I get help when stuck?]
    -> man_pages
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== file_manipulation ===
{ file_manipulation == 1:
    ~ instructor_rapport += 3
    # influence_increased
}

Creating, copying, moving, and viewing files. Bread and butter stuff.

mkdir - creates directories. "mkdir mydir" creates a new folder.

cp - copies files. "cp source destination" copies a file. Add "-r" for recursive directory copying.

mv - moves or renames files. "mv oldname newname" renames. "mv file /path/to/destination/" moves it.

cat - dumps file contents to the screen. "cat filename" shows the whole file.

echo - prints text. "echo 'hello world'" displays text. Useful for testing and scripting.

-> file_manipulation_menu

=== file_manipulation_menu ===

* (asked_3) [Tell me more about viewing files]
    You: Cat seems limited for large files...
    Exactly right. For large files, use less. "less filename" lets you scroll through, search with "/", quit with "q". Much more practical than cat for big files.
    { asked_3 == 1:
        ~ instructor_rapport += 8
        # influence_increased
    }
    -> file_manipulation_menu
* (asked_4) [What about creating files?]
    You: How do I create a new empty file?
    Several ways. "touch filename" creates an empty file. Or redirect output: "echo 'content' > filename" creates a file with content. We'll cover redirection shortly.
    { asked_4 == 1:
        ~ instructor_rapport += 5
        # influence_increased
    }
    -> file_manipulation_menu
+ [Back to the command-line topics]
    -> command_line_followup
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== man_pages ===
~ man_pages_discussed = true
{ man_pages == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

This is possibly the most important skill: learning to teach yourself.

man - the manual pages. "man command" shows comprehensive documentation for any command. Navigation: space to page down, "b" to page up, "/" to search, "q" to quit.

Example: "man ls" shows every flag and option for ls. The man pages are detailed, sometimes overwhelming, but they're authoritative.

Alternative: info command provides similar documentation, sometimes more detailed.

Pro tip: if you're really stuck, try "command --help" for a quick summary.

Many tools also have online documentation, but man pages are always available, even when you're offline on a compromised system with no internet.

-> man_pages_menu

=== man_pages_menu ===

* (asked_5) [How do I search man pages?]
    You: Can I search across all man pages for a topic?
    Yes. "man -k keyword" searches all man page descriptions. "apropos keyword" does the same thing. Useful when you know what you want to do but not which command does it.
    { asked_5 == 1:
        ~ instructor_rapport += 10
        # influence_increased
    }
    -> man_pages_menu
* (asked_6) [What if man pages are too dense?]
    You: Man pages can be pretty technical...
    True. For beginner-friendly explanations, try "tldr command"—it shows simplified examples. Or search online for "command examples". But learning to parse man pages is a skill worth developing. They're accurate, complete, and always available.
    { asked_6 == 1:
        ~ instructor_rapport += 8
        # influence_increased
    }
    -> man_pages_menu
+ [Back to the command-line topics]
    -> command_line_followup
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

// ===========================================
// VI EDITOR
// ===========================================

=== vi_editor_intro ===
~ vi_editor_discussed = true
{ vi_editor_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Ah, vi. The editor that's been causing both frustration and devotion since 1976.

Here's why you need to know vi: it's on *every* Unix and Linux system. When you SSH into a compromised server with minimal tools, vi will be there. Other editors might not be.

Vi is modal. Two main modes: normal mode for commands, insert mode for typing text.

The essentials:
- "vi filename" opens or creates a file
- Press "i" to enter insert mode (now you can type)
- Press Esc to return to normal mode
- In normal mode: ":wq" writes and quits, ":q!" quits without saving

That's literally everything you need to survive vi.

-> vi_editor_intro_menu

=== vi_editor_intro_menu ===

* [Tell me more about normal mode commands]
    ~ deep_dives_completed += 1
    You: What else can I do in normal mode?
    -> vi_advanced_commands
* (asked_7) [Why not use nano or another editor?]
    You: Why not just use nano? It seems simpler.
    Nano is fine for quick edits. But vi is universal and powerful. On hardened systems or embedded devices, vi might be your only option. Plus, once you learn it, vi is dramatically faster. Your call, but I recommend at least learning vi basics.
    { asked_7 == 1:
        ~ instructor_rapport += 5
        # influence_increased
    }
    -> vi_editor_intro_menu
+ [Back to main menu]
    ~ completed_vi_challenge = true
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== vi_advanced_commands ===
{ vi_advanced_commands == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Want to unlock vi's power? Here are some favorites:

Navigation in normal mode:
- "h" "j" "k" "l" move cursor left, down, up, right
- "w" jumps forward by word, "b" jumps back
- "gg" jumps to start of file, "G" jumps to end

Editing in normal mode:
- "dd" deletes current line
- "30dd" deletes 30 lines
- "yy" copies (yanks) current line
- "p" pastes
- "u" undo
- "/" searches, "n" finds next match

You can combine commands: "d10j" deletes 10 lines down. "c3w" changes next 3 words.

Ten minutes with a vi tutorial will make you look like a wizard. It's worth it.

{ vi_advanced_commands == 1:
    ~ instructor_rapport += 10
    # influence_increased
}
-> vi_editor_intro_menu

=== piping_intro ===
~ piping_discussed = true
{ piping_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Piping is where Linux becomes genuinely powerful. You can chain simple commands together to accomplish complex tasks.

The pipe is the vertical bar key. It sends the output of one command into the next command.

For example: cat prints the password file, and grep keeps only the lines with "/home/" in them. Together they list the users who have home directories.

You can chain as many as you like. Add sort on the end and the list comes out sorted too.

The exact commands are on the command reference card. Ask me for it from the main menu.

-> piping_intro_menu

=== piping_intro_menu ===

* [Show me more examples]
    ~ piping_examples_discussed = true
    You: What are some practical piping examples?
    -> piping_examples
* [What commands work well with pipes?]
    You: Which commands are commonly piped together?
    -> piping_common_commands
+ [Back to main menu]
    ~ completed_piping_challenge = true
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== piping_examples ===
{ piping_examples == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Here are real-world examples you'll use constantly:

Find a running program: list every process with ps aux, then grep for ssh.

Read a log: grep for ERROR, sort the lines, then count the repeats with uniq -c.

Count files: ls into wc -l.

Each of these is on your command card, written out in full.

The Unix philosophy: small tools that do one thing well, combined creatively. Piping is how you combine them.

~ completed_piping_challenge = true
{ piping_examples == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> piping_intro_menu

=== piping_common_commands ===
{ piping_common_commands == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Commands that work brilliantly in pipes:

grep - filters lines matching a pattern. Your most-used pipe command.

sort - sorts lines alphabetically. "-n" for numeric sort, "-r" for reverse.

uniq - removes duplicate adjacent lines. Usually used after sort. "-c" counts occurrences.

head and tail - show first or last N lines. "head -20" shows first 20 lines.

wc - word count. "-l" counts lines, "-w" counts words, "-c" counts characters.

cut - extracts columns from text. "cut -d: -f1" splits on colons, takes first field.

awk and sed - powerful text processing. More advanced, but incredibly useful.

Learn these, and you can process massive datasets from the command line.

~ completed_piping_challenge = true
{ piping_common_commands == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> piping_intro_menu

// ===========================================
// REDIRECTION
// ===========================================

=== redirection_intro ===
~ redirection_discussed = true
{ redirection_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Redirection lets you send command output to files or read input from files.

Three key operators:

greater than > - redirects output to a file, overwriting it. "ls > filelist.txt" saves directory listing to a file.

append >> - redirects output to a file, appending. "echo 'new line' >> file.txt" adds to the end.

less than < - reads input from a file. "wc -l < file.txt" counts lines in the file.

Practical example: "ps aux > processes.txt" saves a snapshot of running processes for analysis.

-> redirection_intro_menu

=== redirection_intro_menu ===

* [Show me more redirection examples]
    ~ redirection_examples_discussed = true
    You: What are some practical redirection scenarios?
    -> redirection_examples
* [What about error messages?]
    You: Can I redirect error messages too?
    -> stderr_redirection
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== redirection_examples ===
{ redirection_examples == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Practical redirection scenarios:

Saving command output for later:
"ifconfig > network_config.txt" - captures network configuration.

Building logs:
"echo '$(date): Scan completed' >> scan_log.txt" - appends timestamped entries.

Combining with pipes:
Filter with a pipe, then save the result with ">" on the end.

Quick file creation:
"echo 'test content' > test.txt" - creates a file with content in one command.

During security assessments, you'll constantly redirect command output to files for documentation and later analysis.

{ redirection_examples == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> redirection_intro_menu

=== stderr_redirection ===
{ stderr_redirection == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

Good catch. There are actually two output streams: stdout (standard output) and stderr (standard error).

By default, ">" only redirects stdout. Error messages still appear on screen.

To redirect stderr: "command 2> errors.txt"

To redirect both: "command > output.txt 2>&1" - sends stderr to stdout, which goes to the file.

Or in modern Bash: "command &> output.txt" does the same thing more simply.

To discard output entirely: "command > /dev/null 2>&1" - sends everything to the void.

This is advanced stuff, but incredibly useful when scripting or when you want clean output.

{ stderr_redirection == 1:
    ~ instructor_rapport += 10
    # influence_increased
}
-> redirection_intro_menu

// ===========================================
// NETWORKING BASICS
// ===========================================

=== networking_basics ===
~ networking_discussed = true
{ networking_basics == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Linux networking commands. Essential for understanding network configurations and troubleshooting connectivity.

ifconfig - the classic command to view network interfaces and IP addresses. Shows all your network adapters.

ip - the modern replacement. "ip a s" (ip address show) does the same thing. You'll see both used in the field.

hostname -I - quick way to display just your IP address.

In our environment, your IP typically starts with "172.22" or "10" - those are private network ranges.

-> networking_basics_menu

=== networking_basics_menu ===

* [Tell me more about network interfaces]
    ~ ifconfig_discussed = true
    You: What are network interfaces exactly?
    -> network_interfaces
* [How do I troubleshoot network issues?]
    You: What if my network isn't working?
    -> network_troubleshooting
* (asked_8) [What about finding other machines?]
    You: How do I discover other systems on the network?
    Good question, but that's scanning territory. We'll cover tools like nmap in the scanning module. For now, focus on understanding your own network configuration.
    { asked_8 == 1:
        ~ instructor_rapport += 5
        # influence_increased
    }
    -> networking_basics_menu
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== network_interfaces ===
{ network_interfaces == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Network interfaces are how your computer connects to networks. Think of them as connection points.

eth0, eth1 - Ethernet interfaces. Physical network ports.

wlan0 - Wireless interface. WiFi adapter.

lo - Loopback interface, always 127.0.0.1. Your computer talking to itself. Useful for testing.

Virtual interfaces - VPNs and containers create virtual interfaces like tun0, tap0, docker0.

When you run ifconfig, you see all interfaces, their IP addresses, MAC addresses, and traffic statistics. Essential information for network security assessments.

{ network_interfaces == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> networking_basics_menu

=== network_troubleshooting ===
{ network_troubleshooting == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Basic network troubleshooting steps:

Step 1: Check interface status with "ifconfig" or "ip a s". Is the interface up? Does it have an IP?

Step 2: If no IP, try "dhclient eth0" to request one from DHCP server.

Step 3: Test local connectivity: "ping 127.0.0.1" tests your network stack.

Step 4: Test gateway: "ping your_gateway_ip" tests local network.

Step 5: Test DNS: "ping google.com" tests name resolution and external connectivity.

In our lab environment, if you're having issues, usually dhclient fixes it. In the field, troubleshooting can be much more complex.

{ network_troubleshooting == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> networking_basics_menu

// ===========================================
// KALI LINUX
// ===========================================

=== kali_intro ===
~ kali_intro_discussed = true
{ kali_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Kali Linux. Your primary offensive security platform.

Released by Offensive Security in 2013 as the successor to BackTrack Linux. It's specifically designed for penetration testing, security auditing, and digital forensics.

Kali includes hundreds of pre-installed tools organized by category: information gathering, vulnerability analysis, wireless attacks, web applications, exploitation tools, password attacks, forensics, and more.

Default credentials: username "kali", password "kali". Never use Kali as your primary OS—it's designed for security testing, not everyday computing.

-> kali_intro_menu

=== kali_intro_menu ===

* [Show me what tools are available]
    You: What kinds of tools are we talking about?
    -> kali_tools_overview
* [How is Kali organised?]
    You: How do I find the right tool for a task?
    -> kali_organization
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== kali_tools_overview ===
{ kali_tools_overview == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Let me give you a taste of what's available:

Information Gathering: nmap, dnsenum, whois, recon-ng. Tools for mapping networks and gathering intelligence.

Vulnerability Analysis: Nessus, OpenVAS, nikto. Automated scanners that identify security weaknesses.

Exploitation: Metasploit Framework, BeEF, sqlmap. Tools for actively exploiting vulnerabilities.

Password Attacks: Hydra, John the Ripper, hashcat. Cracking and bruteforcing credentials.

Wireless Attacks: Aircrack-ng, Reaver, Wifite. WiFi security testing.

Forensics: Autopsy, Sleuth Kit, Volatility. Analyzing systems and recovering data.

And those are just highlights. Run "ls /usr/bin" to see hundreds more. It's an arsenal.

{ kali_tools_overview == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> kali_intro_menu

=== kali_organization ===
{ kali_organization == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Kali organizes tools by the penetration testing lifecycle:

Phase 1 - Information Gathering: Passive and active reconnaissance. Learning about your target.

Phase 2 - Vulnerability Analysis: Identifying weaknesses in systems and applications.

Phase 3 - Exploitation: Actually compromising systems using identified vulnerabilities.

Phase 4 - Post-Exploitation: What you do after gaining access. Maintaining access, pivoting, data exfiltration.

The Applications menu mirrors this structure. When you need a tool, think about which phase you're in, and browse that category.

You'll also quickly learn the handful of tools you use constantly. Nmap, Metasploit, Burp Suite, Wireshark—these become second nature.

{ kali_organization == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> kali_intro_menu

// ===========================================
// SSH - SECURE SHELL
// ===========================================

=== ssh_intro ===
~ ssh_discussed = true
{ ssh_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

SSH - Secure Shell. Encrypted remote access to systems. One of your most critical tools.

SSH lets you securely connect to remote Linux systems and execute commands as if you were sitting at that machine. All traffic is encrypted, protecting against eavesdropping.

Basic usage: "ssh username@ip_address"

The server typically listens on port 22. When you connect, you authenticate (usually with password or key), and then you have a remote shell.

SSH replaced older, insecure protocols like Telnet and rlogin, which transmitted passwords in cleartext. Never use those—always use SSH.

-> ssh_intro_menu

=== ssh_intro_menu ===

* [Tell me about SSH keys]
    You: What about SSH key authentication?
    -> ssh_keys
* [What's X11 forwarding?]
    ~ ssh_x_forwarding_discussed = true
    You: I saw something about -X flag for forwarding?
    -> ssh_x_forwarding
* [How do I verify I'm connecting to the right server?]
    You: How do I know I'm not being man-in-the-middled?
    -> ssh_fingerprints
+ [Let's talk about attacking SSH]
    You: How do we test SSH security?
    -> ssh_to_hydra_transition
+ [Back to main menu]
    ~ completed_ssh_challenge = true
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== ssh_keys ===
{ ssh_keys == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

SSH keys are asymmetric cryptography for authentication. Much more secure than passwords.

You generate a key pair: a private key (keep secret) and public key (share freely).

Generate keys: "ssh-keygen -t rsa -b 4096"

Copy public key to server: "ssh-copy-id user@server"

Now you can SSH without typing passwords. The private key proves your identity.

Benefits: stronger than passwords, can't be bruteforced, can be passphrase-protected, can be revoked per-server.

Many organizations require key-based auth and disable password authentication entirely. Learn this workflow.

{ ssh_keys == 1:
    ~ instructor_rapport += 10
    # influence_increased
}
-> ssh_intro_menu

=== ssh_x_forwarding ===
{ ssh_x_forwarding == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

X11 forwarding is clever. Linux graphical applications use the X Window System. SSH can tunnel X11 traffic.

Connect with: "ssh -X user@server"

Now you can run graphical programs on the remote server, but see them on your local screen. The program runs remotely, but displays locally.

Example: "kate" opens the text editor, running on the remote system but displaying on yours. Useful for accessing GUI tools remotely.

Warning: some latency over networks. And it does expose some security risks—only use on trusted connections.

{ ssh_x_forwarding == 1:
    ~ instructor_rapport += 5
    # influence_increased
}
-> ssh_intro_menu

=== ssh_fingerprints ===
{ ssh_fingerprints == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

Excellent security awareness. SSH uses host key fingerprints to prevent man-in-the-middle attacks.

When you first connect, SSH shows the server's fingerprint. You should verify this matches the real server before accepting.

On the server, check fingerprint: "ssh-keygen -lf /etc/ssh/ssh_host_rsa_key.pub"

If the fingerprint matches what SSH showed you, type "yes". SSH remembers this and will warn if it changes later.

If the fingerprint changes unexpectedly, that's a warning sign. Could be a man-in-the-middle attack, or could be the server was rebuilt. Investigate before proceeding.

Most people skip this check. Don't be most people. Especially in adversarial security contexts.

{ ssh_fingerprints == 1:
    ~ instructor_rapport += 10
    # influence_increased
}
-> ssh_intro_menu

=== ssh_to_hydra_transition ===
Now you're thinking like a penetration tester. Let's talk about attacking SSH.
-> hydra_intro

// ===========================================
// HYDRA - SSH ATTACKS
// ===========================================

=== hydra_intro ===
~ hydra_discussed = true
{ hydra_intro == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Hydra. THC-Hydra, to be specific. It tries many logins at once, over many protocols.

Hydra performs online brute-force attacks: it tries to log in with username/password combinations. Different from offline attacks where you crack hashed passwords.

Basic usage: "hydra -l username -p password target ssh"

Tests a single username/password combo. But Hydra's power is testing many combinations from wordlists.

Supports dozens of protocols: SSH, FTP, HTTP, RDP, SMB, databases, and more. If it accepts login credentials, Hydra can probably attack it.

-> hydra_intro_menu

=== hydra_intro_menu ===

* [How do I use wordlists?]
    ~ bruteforce_basics_discussed = true
    You: How do I test multiple passwords?
    -> hydra_wordlists
* [How fast is Hydra?]
    You: How quickly can it crack passwords?
    -> hydra_speed
* [What are the legal and ethical rules?]
    You: Is this legal to use?
    -> hydra_ethics
+ [Back to main menu]
    ~ completed_hydra_challenge = true
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== hydra_wordlists ===
{ hydra_wordlists == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

Wordlists are the fuel for Hydra. Collections of common passwords to test.

Usage: "hydra -l username -P /path/to/wordlist.txt target ssh"

Capital -P for password list, lowercase -l for single username. Or use -L for username list too.

Kali includes wordlists: "ls /usr/share/wordlists/seclists/Passwords/"

Choosing the right wordlist is critical. A wordlist with 10 million passwords might take days for online attacks. Start with smaller, curated lists of common passwords.

For SSH specifically, "Common-Credentials" lists work well. They contain default passwords and common weak passwords.

Real-world advice: online attacks are slow and noisy. They generate logs. They trigger intrusion detection. Use them strategically, not as your first approach.

~ completed_hydra_challenge = true
{ hydra_wordlists == 1:
    ~ instructor_rapport += 10
    # influence_increased
}
-> hydra_intro_menu

=== hydra_speed ===
{ hydra_speed == 1:
    ~ instructor_rapport += 8
    # influence_increased
}

Speed depends on many factors: network latency, server response time, number of parallel connections.

Hydra's "-t" flag controls parallel tasks. "hydra -t 4" uses 4 parallel connections.

More isn't always better. Too many parallel connections can crash services or trigger rate limiting. For SSH, 4-16 threads is usually reasonable.

Realistic expectations: online SSH bruteforce might test 10-50 passwords per second. Against a wordlist with 10,000 passwords, that's several minutes at best.

Compare to offline cracking (like hashcat on GPUs), which can test billions of passwords per second. Online attacks are fundamentally slower.

Strategic implication: online attacks work best when you have good intelligence.

If you know username is "admin" and password is probably from a short list of defaults, Hydra excels. Blind bruteforce against random accounts? Impractical.

{ hydra_speed == 1:
    ~ instructor_rapport += 8
    # influence_increased
}
-> hydra_intro_menu

=== hydra_ethics ===
{ hydra_ethics == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

Critical question. Shows good judgment.

Legal status: Hydra itself is legal to possess and use in authorized security testing.

Unauthorized use against systems you don't own or have explicit permission to test? That's computer fraud. Felony-level crime in most jurisdictions.

In this training: You're attacking lab systems we control, with explicit permission. This is legal and ethical training.

In SAFETYNET operations: Your target is cleared by Command before you go. There's no statute behind that clearance -- the cover is what you have, and it is the whole of what you have.

In the real world: Never, ever use these tools against systems without written authorization. Penetration testers get contracts. Bug bounty hunters follow program rules. Hobbyists practice in their own isolated labs.

The skills you're learning are powerful. Use them responsibly. With authorization. Within the law. That's not optional—it's core to professional security work.

{ hydra_ethics == 1:
    ~ instructor_rapport += 15
    # influence_increased
}
-> hydra_intro_menu

// ===========================================
// COMMANDS REFERENCE
// ===========================================

=== commands_reference ===
{ commands_reference == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

{has_notes:
    #give_item:notes:linux_commands_card
    Here's a command reference card. It has every command from these lessons.
    It's in your notepad now. Open it whenever you need it.
- else:
    You already have the command card. It's in your notepad.
}

+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

// ===========================================
// HINTS (a nudge first, more only on request)
// ===========================================

=== challenge_tips ===
{ challenge_tips == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

Which part are you stuck on? I'll start with a nudge. Ask again if you need more.

-> challenge_tips_menu

=== challenge_tips_menu ===
* (hint_cmd_1) [A command isn't doing what I expect]
    -> hint_cmd_1_text ->
    ~ instructor_rapport += 5
    # influence_increased

+ (hint_cmd_2) {hint_cmd_1} [{hint_cmd_2:Go over the hints on commands again|I'm still stuck on a command}]
    { hint_cmd_2 > 1:
        -> hint_cmd_1_text ->
    }
    -> hint_cmd_2_text ->

* (hint_ssh_1) [Connecting with SSH]
    -> hint_ssh_1_text ->
    ~ instructor_rapport += 5
    # influence_increased

+ (hint_ssh_2) {hint_ssh_1} [{hint_ssh_2:Go over the hints on connecting with SSH again|I'm still stuck connecting with SSH}]
    { hint_ssh_2 > 1:
        -> hint_ssh_1_text ->
    }
    -> hint_ssh_2_text ->

* (hint_hydra_1) [Cracking a password with Hydra]
    -> hint_hydra_1_text ->
    ~ instructor_rapport += 5
    # influence_increased

* (hint_hydra_2) {hint_hydra_1} [I'm still stuck with Hydra]
    -> hint_hydra_2_text ->

+ (hint_hydra_3) {hint_hydra_2} [{hint_hydra_3:Go over the hints on Hydra again|I'm still stuck with Hydra}]
    { hint_hydra_3 > 1:
        -> hint_hydra_1_text ->
        -> hint_hydra_2_text ->
    }
    -> hint_hydra_3_text ->

* (hint_flags_1) [Finding the flags]
    -> hint_flags_1_text ->
    ~ instructor_rapport += 5
    # influence_increased

+ (hint_flags_2) {hint_flags_1} [{hint_flags_2:Go over the hints on finding the flags again|I'm still stuck finding the flags}]
    { hint_flags_2 > 1:
        -> hint_flags_1_text ->
    }
    -> hint_flags_2_text ->

+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session
- -> challenge_tips_menu

// Hint texts, each written once: first asking and "go over the hints again" both use them.
=== hint_cmd_1_text ===
    Ask the command itself. COMMAND --help gives a short summary, and man COMMAND gives the full manual.
->->

=== hint_cmd_2_text ===
    Check the spelling and the capitals: Linux cares about both. Tab finishes names for you, and the up arrow brings back your last command so you can fix it.
->->

=== hint_ssh_1_text ===
    You need two things: the Desktop VM's address, and a username on it. Which command shows a machine's address?
->->

=== hint_ssh_2_text ===
    On the Desktop VM, ip a s shows its address and whoami shows your username there. Then on Kali type ssh, the username, an @, and that address.

    Type exit to leave again.
->->

=== hint_hydra_1_text ===
    Hydra needs a username, a list of passwords, and the target's address. Which of those are you missing?
->->

=== hint_hydra_2_text ===
    No username yet? On the Desktop VM, ls /home/ lists its users.

    For passwords, start with a short list from /usr/share/wordlists/seclists/Passwords/Common-Credentials/. Keep it to about -t 4 and be patient: every guess is a real login attempt.
->->

=== hint_hydra_3_text ===
    Read Hydra's output for a line with "login:" and "password:". Hydra only finds the password. You still have to SSH in with it.
->->

=== hint_flags_1_text ===
    Once you're logged in, look where users keep their own files.
->->

=== hint_flags_2_text ===
    Look in the home directories under /home. ls -la shows hidden files too, and cat prints a file.

    Permission denied? sudo runs a command as root, if your account is allowed to use it.
->->

// ===========================================
// READY FOR PRACTICE
// ===========================================

=== ready_for_practice ===
{ ready_for_practice == 1:
    ~ instructor_rapport += 5
    # influence_increased
}

{command_line_skills_discussed and piping_discussed and redirection_discussed and ssh_discussed and hydra_discussed:
    Good. You've covered all the core material, so you're well prepared.
- else:
    Good. You can start now. Come back for any topic, or a hint, whenever you need one.
}

Work through the lab sheet in order: files and vi first, then pipes, then SSH and Hydra. The flags are in the accounts you get into. The machines are yours to break.

-> end_session

// ===========================================
// END SESSION
// ===========================================

=== end_session ===

{instructor_rapport >= 40:
    You've demonstrated solid understanding and good security awareness. See you in the field, Agent.
- else:
    See you in the field, Agent.
}

#exit_conversation
-> linux_training_hub_menu

// ===========================================
// FLAGS COMPLETED - CONGRATULATIONS
// ===========================================

=== flags_completed_congrats ===
{ flags_completed_congrats == 1:
    ~ instructor_rapport += 10
    # influence_increased
}

Excellent work! You've successfully completed all the VM lab exercises and captured all the flags. That demonstrates real competence with Linux security fundamentals.

You've shown you can find your way around a Linux system, use SSH for remote access, and test passwords with Hydra. These are essential skills for field operations.

I have an optional challenge for you, if you're interested. There's a lockpicking practice room. It's completely optional, but it's a useful field skill to learn.

{has_key:
    Here's the key to the lockpicking practice room. The locksmith inside can teach you the basics.
    ~ lockpicking_key_received = true
    #give_item:key
    #unlock_aim:learn_lockpicking
    #unlock_task:talk_to_locksmith
    Good luck! It's a valuable skill to have.
- else:
    I see you already have the key. Feel free to explore the lockpicking practice room if you're interested.
    {not lockpicking_key_received:
        ~ lockpicking_key_received = true
        #unlock_aim:learn_lockpicking
        #unlock_task:talk_to_locksmith
    }
}

-> flags_completed_followup

=== collect_lockpicking_key ===
// Second way to the key, if the flags_completed_congrats chat was lost. has_key is true only while the instructor still holds it.
~ lockpicking_key_received = true
Here's the key to the lockpicking practice room. The locksmith inside can teach you the basics.
#give_item:key
#unlock_aim:learn_lockpicking
#unlock_task:talk_to_locksmith
Good luck! It's a valuable skill to have.
// A choice here, so the hub is worked out after the give has landed and has_key has updated.
+ [Thanks]
    -> linux_training_hub
+ [That's all for now]
    -> end_session

=== flags_completed_followup ===
* [Tell me more about lockpicking]
    Lockpicking is a physical security skill. In the field, you'll encounter locked doors, safes, and containers. Being able to pick locks gives you access without keys or forced entry.
    
    The locksmith in the practice room can teach you the fundamentals: applying tension with a wrench, and picking pins in binding order. It takes practice, but it's a skill worth learning.
    -> flags_completed_followup
+ [Back to main menu]
    -> linux_training_hub
+ [That's all for now]
    -> end_session
