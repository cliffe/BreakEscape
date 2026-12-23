// ===========================================
// INFORMATION GATHERING: SCANNING LAB
// Information Gathering and Network Scanning
// ===========================================
// Game-Based Learning replacement for lab sheet
// Original: introducing_attacks/5_scanning.md
// Based on HacktivityLabSheets: introducing_attacks/5_scanning.md
// Author: Z. Cliffe Schreuders, Anatoliy Gorbenko, Thalita Vergilio
// License: CC BY-SA 4.0
// ===========================================

// Global persistent state
VAR instructor_rapport = 0
VAR scanning_ethics = 0

// NPC item inventory variables
VAR has_notes = false

// Global variables (synced from scenario.json.erb)
VAR player_name = "Agent 0x00"

// ===========================================
// ENTRY POINT
// ===========================================

=== start ===
~ instructor_rapport = 0
~ scanning_ethics = 0

#complete_task:talk_to_instructor
{start > 1 or intro_timed: Welcome back.} What would you like to discuss?

-> scanning_hub

// ===========================================
// TIMED INTRO CONVERSATION (Game Start)
// ===========================================

=== intro_timed ===
~ instructor_rapport = 0
~ scanning_ethics = 0

#complete_task:talk_to_instructor
Welcome to Information Gathering and Network Scanning. I'm your reconnaissance specialist instructor for this session.

Today you'll learn to find live machines on a network, scan their ports, and work out what software is listening.

Only scan systems you have permission to scan. The lab machines are yours to test.

~ scanning_ethics += 10
#influence_increased

Three steps.

One: pick up the Lab Sheet Workstation here and open it from your inventory. It has the written instructions and exercises.

Two: go through the north door to the VM Lab Room and start the VMs at the terminals there. Kali is your attacker machine. The Linux victim server is your target.

Three: the lab sheet leads you to flags. A flag is a secret code word on the Linux victim server.

Type each one into the Flag Submission Terminal in the VM Lab Room.

Your objectives list always shows the next step. Ask me about any topic whenever you like, or ask for a hint if you get stuck.

-> scanning_hub

// ===========================================
// MAIN SCANNING HUB
// ===========================================

=== scanning_hub ===

What aspect of scanning and information gathering would you like to explore?

-> scanning_menu

=== scanning_menu ===
+ [Why is scanning so important?]
    -> scanning_importance
+ [Finding live hosts]
    -> live_host_topics
+ [Ports and port scanning]
    -> port_topics
+ [Services and operating systems]
    -> service_topics
+ [Nmap basics, timing and output]
    -> nmap_topics
+ [Give me a command reference card]
    -> commands_reference
+ [I'd like a hint]
    -> challenge_tips
+ [I'm ready for the lab exercises]
    -> ready_for_practice
+ [That's all for now]
    -> end_session

=== live_host_topics ===
Which part of finding hosts?

+ [Ping sweeps for finding live hosts]
    -> ping_sweeps
+ [Creating a ping sweep bash script]
    -> ping_sweep_script
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session

=== port_topics ===
Which part of port scanning?

+ [Ports and port scanning basics]
    -> ports_intro
+ [TCP three-way handshake]
    -> tcp_handshake
+ [Creating a port scanner bash script]
    -> port_scanner_script
+ [Nmap port scanning techniques]
    -> nmap_port_scanning
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session

=== service_topics ===
Which part?

+ [Service identification and banner grabbing]
    -> service_identification
+ [Protocol analysis and fingerprinting]
    -> protocol_analysis
+ [Operating system detection]
    -> os_detection
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session

=== nmap_topics ===
Which part of Nmap?

+ [Introduction to Nmap]
    -> nmap_intro
+ [Nmap timing and performance options]
    -> nmap_timing
+ [Nmap output and GUIs]
    -> nmap_output
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session

=== scanning_importance ===
Scanning is often the most important phase of an attack or security assessment.

{ scanning_importance == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

After establishing a list of live hosts, you examine the attack surface - what there is that could be attacked on each system.

Any way that a remote computer accepts communication has the potential to be attacked.

For security testers and network administrators, scanning helps map out a network, understand what's running where, and identify potential security problems before attackers find them.

-> scanning_importance_menu

=== scanning_importance_menu ===
* (asked_1) [What information does scanning reveal?]
    Scanning typically reveals IP addresses of live hosts, open ports on those hosts, what services are running on each port, the versions of those services, and often the operating system.

    With this information, you can look up known vulnerabilities for those specific software versions and plan your attack or remediation accordingly.

    A well-executed scanning stage is extremely important when looking for potential security problems.

    { asked_1 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ (asked_2) [Is scanning legal?]
    Excellent question. Scanning networks and systems without authorisation is typically illegal in most jurisdictions.

    You need explicit written permission to scan systems you don't own. This includes networks at your school, workplace, or anywhere else unless you have authorisation.

    In penetration testing engagements, you'll have a statement of work or rules of engagement that defines what you're allowed to scan.

    In this lab environment, you have permission to scan the provided VMs. Never scan external networks without authorization.

    { asked_2 == 1:
        ~ scanning_ethics += 10
        #influence_increased
    }

* (asked_3) [What's the difference between passive and active reconnaissance?]
    Great question! Passive reconnaissance involves gathering information without directly interacting with the target - like looking up DNS records or searching public websites.

    Active reconnaissance, which includes scanning, directly interacts with the target systems and can be detected.

    Scanning sends packets to the target, which can trigger intrusion detection systems and will show up in logs.

    This is why timing and stealth can be important, though in authorised testing you may not need to be stealthy.

    { asked_3 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> scanning_importance_menu

=== ping_sweeps ===
Ping sweeps are used to identify live hosts on a network. They're often the first step in network reconnaissance.

{ ping_sweeps == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

The ping command works by sending an ICMP echo request to a target. Most hosts will reply with an ICMP echo response.

However, Windows PC firewalls typically block incoming ping requests by default, so ping isn't always reliable.

-> ping_sweeps_menu

=== ping_sweeps_menu ===
* (asked_4) [How do I use the ping command?]
    The basic use is: ping DESTINATION

    Where DESTINATION is an IP address or hostname.

    By default, ping keeps sending requests until you press Ctrl-C. You can limit the count with the -c flag.

    For example: ping -c 3 followed by your target's IP address sends exactly 3 echo requests.

    The -W flag sets the timeout in seconds: -W 1 waits one second for a reply.

    { asked_4 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_5) [How can I ping a whole network range?]
    You could manually ping each IP address in the range, but that's tedious and inefficient.

    A better approach is to write a bash script that loops through all IPs in the range.

    Or, even better, use Nmap which can do this far more efficiently.

    Nmap doesn't wait for each response before sending the next request, making it much faster.

    { asked_5 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Tell me about creating a ping sweep script]
    -> ping_sweep_script

+ [Back to host-finding topics]
    -> live_host_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> ping_sweeps_menu

=== ping_sweep_script ===
Creating your own tools helps you understand how they work. Let's build a ping sweep bash script.

{ ping_sweep_script == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

The script takes the first three numbers of your network's addresses, then loops from 1 to 254.

Each time round it sends one ping to that address, and keeps only the lines showing that something replied.

The full script is on the command reference card.

-> ping_sweep_script_menu

=== ping_sweep_script_menu ===
* (asked_6) [How does this script work?]
    $1 is the first thing you type after the script name. Here it's the first three numbers of your network.

    The for loop counts i from 1 to 254, so $1.$i is each address in turn.

    Each address gets one ping with a one-second wait, and grep keeps only the lines that show a reply.

    { asked_6 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_7) [How do I make the script executable?]
    After saving the script, you need to set the executable permission:

    chmod +x pingsweep.sh

    The chmod command changes file modes or permissions. The +x flag adds execute permission.

    You can verify with: ls -la

    You'll see an 'x' in the permissions, indicating the file can be executed.

    { asked_7 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_8) [How long will this take to run?]
    Good thinking! With the -W 1 timeout, each ping waits up to 1 second for a response.

    Since we're checking 254 addresses sequentially, in the worst case (no hosts respond), it could take up to 254 seconds - over 4 minutes!

    This is why professional tools like Nmap are so much faster - they send requests in parallel and use more sophisticated timing.

    { asked_8 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to host-finding topics]
    -> live_host_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> ping_sweep_script_menu

=== nmap_intro ===
Nmap - Network Mapper - is without a doubt the most popular scanning tool in existence.

{ nmap_intro == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Nmap is an open source tool for network exploration and security auditing. It was designed to rapidly scan large networks, although it works fine against single hosts.

It uses raw IP packets in novel ways to determine what hosts are available, what services they're offering, what operating systems they're running, what type of packet filters are in use, and much more.

-> nmap_intro_menu

=== nmap_intro_menu ===
* (asked_9) [What makes Nmap so powerful?]
    Nmap supports dozens of different scanning techniques, from simple ping sweeps to complex protocol analysis.

    It can identify services, detect versions, fingerprint operating systems, evade firewalls, and output results in various formats.

    It's actively maintained, has extensive documentation, and is scriptable with the Nmap Scripting Engine (NSE).

    Most importantly, it's extremely fast and efficient compared to manual or simple scripted approaches.

    { asked_9 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_10) [How do I use Nmap for ping sweeps?]
    For a basic ping sweep: nmap -sn -PE followed by your network range, ending in .1-254.

    The -sn flag tells Nmap to skip port scanning (just do host discovery).

    The -PE flag specifies ICMP echo requests.

    Nmap's default host discovery with -sn is actually more comprehensive than just ping - it sends ICMP echo requests, TCP SYN to port 443, TCP ACK to port 80, and ICMP timestamp requests.

    This gives you a better chance of detecting hosts even if they block regular pings.

    { asked_10 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_11) [Can Nmap resolve hostnames?]
    Yes! Nmap performs DNS resolution by default.

    You can do a list scan with nmap -sL followed by your network range.

    This lists all hosts with their hostnames without actually scanning them.

    The hostnames can be very informative - names like "web-server-01" or "database-prod" tell you a lot about what a system does.

    { asked_11 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to Nmap topics]
    -> nmap_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> nmap_intro_menu

=== ports_intro ===
Understanding ports is fundamental to network scanning and security.

{ ports_intro == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

All TCP and UDP traffic uses port numbers to establish which applications are communicating.

For example, web servers typically listen on port 80 for HTTP or port 443 for HTTPS. Email servers use ports 25 (SMTP), 110 (POP3), or 143 (IMAP).

There are 65,535 possible TCP ports and 65,535 possible UDP ports on each system.

-> ports_intro_menu

=== ports_intro_menu ===
* (asked_12) [Why do standard services use specific ports?]
    Standard port numbers make networking practical. When you type a URL in your browser, it knows to connect to port 80 or 443 without you specifying it.

    The Internet Assigned Numbers Authority (IANA) maintains the official registry of port number assignments.

    On Linux systems, you can see common port assignments in /etc/services

    Ports 1-1023 are well-known ports typically requiring admin privileges to bind to. Ports 1024-49151 are registered ports. Ports 49152-65535 are dynamic/private ports.

    { asked_12 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_13) [How can I manually check if a port is open?]
    You can use telnet or netcat to connect manually:

    telnet IP_ADDRESS 80

    If you see "Connected to..." the port is open. If it says "Connection refused" or times out, the port is closed or filtered.

    Netcat is similar: nc IP_ADDRESS 80

    This manual approach helps you understand what's happening, but it's not practical for scanning many ports.

    { asked_13 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_14) [What's the difference between open, closed, and filtered ports?]
    An open port has an application actively listening and accepting connections.

    A closed port has no application listening, but the system responded to your probe (usually with a RST packet).

    A filtered port means a firewall or filter is blocking the probe, so you can't determine if it's open or closed.

    You might also see states like "open or filtered" when Nmap can't definitively determine the state.

    { asked_14 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to port topics]
    -> port_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> ports_intro_menu

=== tcp_handshake ===
Understanding the TCP three-way handshake is crucial for understanding port scanning techniques.

{ tcp_handshake == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

To establish a TCP connection and start sending data, a three-way handshake occurs:

Step 1: The client sends a TCP packet with the SYN flag set, indicating it wants to start a new connection to a specific port.

Step 2: If a server is listening on that port, it responds with SYN-ACK flags set, accepting the connection.

Step 3: The client completes the connection by sending a packet with the ACK flag set.

-> tcp_handshake_menu

=== tcp_handshake_menu ===
* (asked_15) [What happens if the port is closed?]
    If the port is closed, the server will send a RST (reset) packet at step 2 instead of SYN-ACK.

    This immediately tells the client the port is closed.

    If there's a firewall filtering that port, you might not receive any reply at all - the packets are simply dropped.

    { asked_15 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_16) [Why is this relevant to scanning?]
    Here's the key insight: if all we want to know is whether a port is open, we can skip step 3!

    The SYN-ACK response at step 2 already tells us the port is open.

    This is the basis for SYN scanning - send SYN, wait for SYN-ACK, then don't complete the handshake.

    It's faster and stealthier than completing the full connection, though modern IDS systems will still detect it.

    { asked_16 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_17) [What's a full connect scan then?]
    A full connect scan completes the entire three-way handshake for each port.

    It's less efficient because you're establishing complete connections, but it doesn't require special privileges.

    SYN scans need to write raw packets, which requires root privileges on Linux. Connect scans use standard library functions available to any user.

    In Nmap, -sT does a connect scan, while -sS does a SYN scan.

    { asked_17 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to port topics]
    -> port_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> tcp_handshake_menu

=== port_scanner_script ===
Let's build a simple port scanner in bash to understand how port scanning works.

{ port_scanner_script == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Modern bash can connect to TCP ports using special file descriptors like /dev/tcp/HOST/PORT

The script tries to open a connection to each port on one machine, one after another.

If the connection works, the port is open, and the script writes it to a file.

The full script is on the command reference card.

-> port_scanner_script_menu

=== port_scanner_script_menu ===
* (asked_18) [How does this work?]
    $1 is the first thing you type after the script name: the address to scan.

    The loop tries all 65,535 ports, so it takes a very long time.

    For each port, bash tries to open a connection through /dev/tcp/$1/$port. timeout gives up after one second.

    If it connects, the line after "then" adds the port number to a file named after the target.

    { asked_18 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_19) [Why would I write this when Nmap exists?]
    Great question! Writing your own tools teaches you how they work under the hood.

    It helps you understand what's actually happening when you run Nmap.

    In some restricted environments, you might not have Nmap available but can write bash scripts.

    Plus, it's a good programming exercise! You could extend it to do banner grabbing, run it in parallel, or output in different formats.

    { asked_19 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_20) [How long will scanning all 65535 ports take?]
    With a 1-second timeout per port, in the worst case it could take over 18 hours!

    This is why professional scanners like Nmap are so much more sophisticated - they use parallel connections, adaptive timing, and send raw packets.

    Your simple bash script is doing full TCP connect scans sequentially. Nmap can send hundreds of packets simultaneously.

    { asked_20 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to port topics]
    -> port_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> port_scanner_script_menu

=== nmap_port_scanning ===
Nmap supports dozens of different port scanning techniques. Let me cover the most important ones.

{ nmap_port_scanning == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

A SYN scan asks to connect and never finishes, so it is quick, but it needs root. A connect scan finishes the connection and works for any user.

UDP scans are slower and less certain. NULL, FIN and Xmas scans send odd packets to slip past simple firewalls.

The exact commands are on the command reference card.

-> nmap_port_scanning_menu

=== nmap_port_scanning_menu ===
* (asked_21) [Tell me more about SYN scans]
    SYN scans are the default Nmap scan type for good reason.

    They're fast because they don't complete the connection. They're relatively stealthy compared to connect scans.

    However, modern intrusion detection systems will absolutely detect SYN scans - the "stealth" is relative.

    Run a SYN scan with: sudo nmap -sS TARGET

    You need sudo because sending raw SYN packets requires root privileges.

    { asked_21 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_22) [Why are UDP scans unreliable?]
    UDP is connectionless - there's no handshake like TCP. You send a packet and hope for a response.

    If a UDP port is open, the service might not respond at all. If it's closed, you might get an ICMP "port unreachable" message.

    The lack of response is ambiguous - is the port open and ignoring you, or is it filtered by a firewall?

    UDP scans are also slow because Nmap has to wait for timeouts: sudo nmap -sU TARGET

    Despite these challenges, UDP scanning is important because many services run on UDP like DNS (port 53) and SNMP (port 161).

    { asked_22 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_23) [What are NULL, FIN, and Xmas scans?]
    These send TCP packets with unusual flag combinations to try to evade simple firewalls.

    NULL scan (-sN) sends packets with no flags set. FIN scan (-sF) sends packets with only the FIN flag. Xmas scan (-sX) sends FIN, PSH, and URG flags.

    According to RFC 793, a closed port should respond with RST to these probes, while open ports should not respond.

    However, Windows systems don't follow the RFC correctly, so these scans don't work against Windows targets.

    They're less useful today since modern firewalls and IDS systems detect them easily.

    { asked_23 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_24) [How do I specify which ports to scan?]
    Nmap has flexible port specification options.

    By default, Nmap scans the 1000 most common ports. You can scan specific ports with -p:

    nmap -p 80,443,8080 TARGET (specific ports)

    nmap -p 1-1000 TARGET (port range)

    nmap -p- TARGET (all 65535 ports)

    nmap -F TARGET (fast scan - only 100 most common ports)

    You can also use -r to scan ports in sequential order instead of random.

    { asked_24 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to port topics]
    -> port_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> nmap_port_scanning_menu

=== service_identification ===
Knowing which ports are open is useful, but knowing what services are running on those ports is essential for planning attacks or security assessments.

{ service_identification == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

The simplest approach is banner grabbing - connecting to a port and checking if the service reveals what software it's running.

Many services present a banner when you connect, often stating the software name and version.

-> service_identification_menu

=== service_identification_menu ===
* (asked_25) [How do I manually grab banners?]
    You can use netcat to connect and see what the service sends:

    nc IP_ADDRESS 21

    Port 21 (FTP) usually sends a banner immediately. Press Ctrl-C to disconnect.

    For port 80 (HTTP), you need to send something first:

    nc IP_ADDRESS 80

    Then type a dot and press Enter a few times. Look for the "Server:" header in the response.

    { asked_25 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_26) [How can I automate banner grabbing?]
    Netcat can grab banners across a range of ports:

    nc IP_ADDRESS 1-2000 -w 1

    This connects to ports 1 through 2000 with a 1-second timeout and displays any banners.

    You could also update your bash port scanner script to read from each open port instead of just writing to it.

    { asked_26 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_27) [Can I trust banner information?]
    Excellent critical thinking! No, you cannot trust banners completely.

    Server administrators can configure services to report false version information to mislead attackers.

    A web server claiming to be "Apache/2.4.1" might actually be nginx or a completely different version of Apache.

    This is why we use protocol analysis and fingerprinting to verify what's actually running.

    { asked_27 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Tell me about protocol analysis]
    -> protocol_analysis

+ [Back to service topics]
    -> service_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> service_identification_menu

=== protocol_analysis ===
Protocol analysis, also called fingerprinting, determines what software is running by analyzing how it responds to various requests.

{ protocol_analysis == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Instead of trusting what the banner says, we send different kinds of requests (triggers) and compare the responses to a database of fingerprints.

The software Amap pioneered this approach with two main features: banner grabbing (-B flag) and protocol analysis (-A flag).

-> protocol_analysis_menu

=== protocol_analysis_menu ===
* (asked_28) [How do I use Amap?]
    Amap is straightforward but somewhat outdated:

    amap -A IP_ADDRESS 80

    This performs protocol analysis on port 80, telling you what protocol is in use and what software is likely running.

    However, Amap has been largely superseded by Nmap's service detection, which is more up-to-date and accurate.

    { asked_28 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_29) [How does Nmap's version detection work?]
    Nmap's version detection is one of its most powerful features:

    nmap -sV IP_ADDRESS

    Nmap connects to each open port and sends various triggers, then analyses the responses against a massive database of service signatures.

    It can often identify not just the service type but the specific version number.

    You can combine it with port specification: nmap -sV -p 80 IP_ADDRESS

    { asked_29 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_30) [How accurate is version detection?]
    Nmap's version detection is very accurate when services respond normally.

    It maintains a database called nmap-service-probes with thousands of service signatures.

    However, custom or heavily modified services might not match the database perfectly.

    And determined administrators can still configure services to mislead fingerprinting, though it's more difficult than changing a banner.

    { asked_30 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to service topics]
    -> service_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> protocol_analysis_menu

=== os_detection ===
Operating system detection is another powerful Nmap capability that helps you understand your target.

{ os_detection == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Knowing the OS is important for choosing the right payload when launching exploits, and for understanding what vulnerabilities might be present.

Nmap performs OS detection by analysing subtle differences in how operating systems implement TCP/IP.

-> os_detection_menu

=== os_detection_menu ===
* (asked_31) [How does OS fingerprinting work?]
    The TCP/IP RFCs (specifications) contain some ambiguity - they're not 100% prescriptive about every implementation detail.

    Each operating system makes slightly different choices in how it handles network packets.

    Nmap sends specially crafted packets to both open and closed ports, then analyses the responses.

    It compares these responses to a database of OS fingerprints to make an educated guess about what's running.

    { asked_31 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_32) [How do I use OS detection?]
    OS detection is simple to invoke:

    sudo nmap -O IP_ADDRESS

    You need sudo because OS detection requires sending raw packets.

    Nmap will report its best guess about the operating system, often with a confidence percentage.

    You can combine OS detection with version detection: sudo nmap -O -sV IP_ADDRESS

    { asked_32 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_33) [How accurate is OS detection?]
    OS detection is usually quite accurate, especially for common operating systems.

    However, it can be confused by firewalls, virtualization, or network devices that modify packets.

    Nmap will report a confidence level and sometimes multiple possible matches.

    Like version detection, OS detection can be deceived by administrators who configure their systems to report false information, though this is uncommon.

    { asked_33 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to service topics]
    -> service_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> os_detection_menu

=== nmap_timing ===
Nmap's timing and performance options let you control the speed and stealth of your scans.

{ nmap_timing == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Nmap has six timing templates.

They run from -T0, paranoid, to -T5, insane. -T3 is the default.

Slower settings are quieter and gentler on the target. Faster ones suit a good network but can miss open ports.

The exact commands are on the command reference card.

-> nmap_timing_menu

=== nmap_timing_menu ===
* (asked_34) [When would I use paranoid or sneaky timing?]
    These ultra-slow timing templates are for stealth - attempting to evade intrusion detection systems.

    For example: nmap -T0 IP_ADDRESS

    However, modern IDS systems will still detect these scans, they just take much longer.

    These templates are rarely used in practice because they're so slow. A full scan could take days!

    In authorised penetration tests, you usually don't need this level of stealth.

    { asked_34 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_35) [When should I use aggressive or insane timing?]
    Aggressive (-T4) is good when scanning on fast, reliable networks where you want quicker results.

    Insane (-T5) is for very fast networks when you want the absolute fastest scan: nmap -T5 IP_ADDRESS

    However, be careful! Insane timing can miss open ports because it doesn't wait long enough for responses.

    It can also overwhelm slow network links or trigger rate limiting, causing you to miss results.

    Generally, stick with normal or aggressive timing unless you have a specific reason to change.

    { asked_35 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_36) [Can I customize timing beyond the templates?]
    Yes! Nmap has many granular timing options like --max-retries, --host-timeout, --scan-delay, and more.

    The templates are just convenient presets. You can read about all the timing options in the man page under "TIMING AND PERFORMANCE."

    For most purposes, the templates are sufficient and easier to remember.

    { asked_36 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to Nmap topics]
    -> nmap_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> nmap_timing_menu

=== nmap_output ===
Nmap's output options let you save scan results for later analysis, reporting, or importing into other tools.

{ nmap_output == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Nmap supports several output formats:

You can save a scan as ordinary text to read, or as XML that other tools can import. One option, -oA, saves every format at once.

The exact commands are on the command reference card.

-> nmap_output_menu

=== nmap_output_menu ===
* (asked_37) [When should I use XML output?]
    XML output is the most versatile format:

    nmap -oX scan_results.xml IP_ADDRESS

    XML can be imported into vulnerability scanners, reporting tools, and custom scripts.

    Many security tools and frameworks can parse Nmap XML directly.

    You can also transform XML with tools like xsltproc to create HTML reports or other formats.

    { asked_37 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_38) [What about Nmap GUIs?]
    Nmap has several graphical interfaces, most notably Zenmap (the official GUI).

    GUIs can help beginners construct commands and visualize results.

    They're useful for saving scan profiles and comparing results from multiple scans.

    However, most experts prefer the command line for speed, scriptability, and remote access via SSH.

    Note that Kali Linux recently removed Zenmap because it was based on Python 2, but other alternatives exist.

    { asked_38 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

* (asked_39) [Should I always save output?]
    In professional penetration testing, absolutely! You need records of what you scanned and when.

    Scan results are evidence for your reports and help you track progress.

    They also protect you legally - if something goes wrong, you have proof of what you actually did.

    Get in the habit of using -oA to save all formats: nmap -oA scan_results IP_ADDRESS

    { asked_39 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to Nmap topics]
    -> nmap_topics
+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> nmap_output_menu

=== commands_reference ===
{ commands_reference == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

{has_notes:
    #give_item:notes:scanning_commands_card
    Here's a command reference card. It has every command from these lessons.
    It's in your notepad now. Open it whenever you need it.
- else:
    You already have the command card. It's in your notepad.
}

+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session

=== challenge_tips ===
Let me give you some practical tips for succeeding in the scanning challenges.

{ challenge_tips == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Finding Live Hosts: Use Nmap's default ping sweep - it's more reliable than just ICMP echo: sudo nmap -sn NETWORK_RANGE

Note all discovered IP addresses. Your Kali VM will be one of them, and your targets will be the others.

The first three octets of all systems in the lab will match.

-> challenge_tips_menu

=== challenge_tips_menu ===
* (asked_49) [Tips for port scanning?]
    -> hint_ports_1_text ->

    { asked_49 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ (asked_49_last) {asked_49} [{asked_49_last:Go over the hints on the ports again|I'm still stuck on the ports}]
    { asked_49_last > 1:
        -> hint_ports_1_text ->
    }
    -> hint_ports_2_text ->

* (asked_50) [Tips for banner grabbing?]
    -> hint_banners_1_text ->

    { asked_50 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ (asked_50_last) {asked_50} [{asked_50_last:Go over the hints on the banners again|I'm still stuck on the banners}]
    { asked_50_last > 1:
        -> hint_banners_1_text ->
    }
    -> hint_banners_2_text ->

* (asked_51) [What about that familiar vulnerability?]
    -> hint_vulnerability_1_text ->

    { asked_51 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ (asked_51_last) {asked_51} [{asked_51_last:Go over the hints on the vulnerability again|I'm still stuck on the vulnerability}]
    { asked_51_last > 1:
        -> hint_vulnerability_1_text ->
    }
    -> hint_vulnerability_2_text ->

+ (asked_52) [General troubleshooting advice?]
    If you're not finding expected results, double-check your network range. Use hostname -I on Kali to confirm.

    Check the target is running, at the VM terminals in the VM Lab Room.

    If scans seem to hang, try reducing the timing or checking your network connectivity.

    Remember that -p- (all ports) scans take time. Be patient or use -T4 to speed it up.

    Always use sudo for SYN scans, UDP scans, and OS detection - they require root privileges.

    { asked_52 == 1:
        ~ instructor_rapport += 5
        #influence_increased
    }

+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> challenge_tips_menu

// Hint texts, each written once: first asking and "go over the hints again" both use them.
=== hint_ports_1_text ===
    A default scan doesn't check every port. Run one, then ask yourself what it skipped.
->->

=== hint_ports_2_text ===
    Scan every port: nmap -p- IP_ADDRESS. Add -T4 to speed it up on the lab network.

    Then look closely at any service on an unusual high port.
->->

=== hint_banners_1_text ===
    Be patient: some services send their banner at once, others wait for you to send something first.

    Read every line a service sends back. Not all of it may be in plain words.
->->

=== hint_banners_2_text ===
    For a web server, type any character and press Enter to get a response.

    A jumble of letters and digits, sometimes ending in "=", is often base64. Look up how the base64 command decodes text.
->->

=== hint_vulnerability_1_text ===
    One flag needs you to exploit a service you have met in an earlier lab.

    A default scan only checks the 1000 most common ports, so think about where that service could be hiding.
->->

=== hint_vulnerability_2_text ===
    Scan every port, then look for distcc, a service that shares out compiling work. Your earlier lab showed how to attack it.
->->

=== end_session ===
#exit_conversation
-> scanning_menu

=== ready_for_practice ===
Head through the north door to the VM Lab Room. Start the VMs if you haven't, then follow the lab sheet.

{ ready_for_practice == 1:
    ~ instructor_rapport += 10
    #influence_increased
    ~ scanning_ethics += 10
    #influence_increased
}

-> ready_for_practice_menu

=== ready_for_practice_menu ===
* (asked_53) [Any final advice?]
    Find the live hosts first, then look closely at each one. Write down every address, port and version.

    Read the Nmap man page regularly - it's one of the best sources of information: man nmap

    Flags can hide in more than one place. Stuck on one? Ask me for a hint.

    { asked_53 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }

+ [Back to main menu]
    -> scanning_hub
+ [That's all for now]
    -> end_session
- -> ready_for_practice_menu

// ===========================================
// ALL FLAGS SUBMITTED (eventMapping: objective_aim_completed:complete_vm_lab)
// ===========================================

=== flags_completed_congrats ===
~ instructor_rapport += 10
#influence_increased

That's the last flag in. Nicely done.

You found the live hosts, scanned every port, high ones included, and got each service to tell you what it was running.

With service names and versions in hand, you can check them against known vulnerabilities. That's where the next stage of a test begins.

-> scanning_hub
