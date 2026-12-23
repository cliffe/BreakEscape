// ===========================================
// CRYPTOGRAPHY LAB: ENCODING AND ENCRYPTION
// Introduction to Cryptography
// ===========================================
// Game-Based Learning replacement for lab sheet
// Original: cyber_security_landscape/4_encoding_encryption.md
// ===========================================

// Global persistent state
VAR instructor_rapport = 0

// Global variables (synced from scenario.json.erb)
VAR player_name = "Agent 0x00"

// NPC item inventory variables
VAR has_notes = false

// ===========================================
// ENTRY POINT
// ===========================================

=== start ===
~ instructor_rapport = 0

#complete_task:talk_to_instructor
Welcome back. What would you like to discuss?

-> crypto_hub

// ===========================================
// TIMED INTRO CONVERSATION (Game Start)
// ===========================================

=== intro_timed ===
~ instructor_rapport = 0

#complete_task:talk_to_instructor
Welcome to Cryptography Fundamentals. I'm your Crypto Instructor for this session.

Today you'll learn how encoding differs from encryption, how to read Base64 and hex, and how to encrypt files with OpenSSL and GPG.

Three steps.

One: pick up the Lab Sheet Workstation here and open it from your inventory. It has the written instructions and exercises.

Two: go through the north door to the VM Lab Room and start the Desktop VM at the Desktop Terminal. All the challenges are on it.

Three: the lab sheet leads you to flags. A flag is a secret code word hidden on the Desktop VM.

Type each flag into the Flag Submission Terminal in the VM Lab Room.

Your objectives list always shows the next step. Ask me about any topic whenever you like, or ask for a hint if you get stuck.

-> crypto_hub

// ===========================================
// MAIN HUB
// ===========================================

=== crypto_hub ===
What would you like to explore?

-> crypto_menu

// The exits come back here, so the prompt line does not follow the goodbye
=== crypto_menu ===
+ [Encoding vs Encryption - what's the difference?]
    -> encoding_vs_encryption
+ [Character encoding and ASCII]
    -> character_encoding
+ [Hexadecimal and Base64]
    -> hex_and_base64
+ [Symmetric key encryption]
    -> symmetric_encryption
+ [Public key cryptography]
    -> public_key_crypto
+ [OpenSSL tools and commands]
    -> openssl_tools
+ [GPG key management]
    -> gpg_intro
+ [Give me a command reference card]
    -> commands_reference
+ [I'd like a hint]
    -> challenge_tips
+ [I'm ready for the practical challenges]
    -> ready_for_practice
+ [That's all for now]
    #exit_conversation
    -> crypto_menu

// ===========================================
// ENCODING VS ENCRYPTION
// ===========================================

=== encoding_vs_encryption ===
{ encoding_vs_encryption == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Excellent starting point. These terms get confused constantly.

Encoding transforms data into a different format using a publicly known, reversible scheme. Anyone can decode it - no secret required.

Encryption transforms data into a format readable only with a key or password. Without the key, the data is protected.

Think of it this way: encoding is like translating a book to a different language. Anyone with the right dictionary can read it. Encryption is like using a secret cipher - only those with the key can decode it.

-> encoding_vs_encryption_menu

=== encoding_vs_encryption_menu ===
* (asked_1) [Why use encoding if it's not secure?]
    { asked_1 == 1:
        ~ instructor_rapport += 8
        #influence_increased
    }
    You: If encoding doesn't provide security, why use it?
    Compatibility and efficiency. Base64, for instance, lets you safely transmit binary data over text-only protocols like email. Hexadecimal makes binary data human-readable for debugging.

    Encoding solves technical problems. Encryption solves security problems. Different tools for different jobs.
* [Can you give examples of each?]
    You: What are common examples of encoding and encryption?
    Encoding: Base64, hexadecimal, ASCII, URL encoding. Used for data representation.

    Encryption: AES, RSA, and the old DES. Used for data protection.

    If you find Base64, decode it first. Readable text means it was only encoded. Random-looking bytes usually mean encrypted data that was put into Base64 so it could be copied, and you'll need a key.
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> encoding_vs_encryption_menu

// ===========================================
// CHARACTER ENCODING
// ===========================================

=== character_encoding ===
{ character_encoding == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Let's start with the basics - how computers represent text.

ASCII - American Standard Code for Information Interchange. Maps characters to numbers. For example, "hello!" is: Decimal: 104 101 108 108 111 33, Hex: 68 65 6c 6c 6f 21, Binary: 01101000 01100101 01101100 01101100 01101111 00100001

All the same data, just different representations.

-> character_encoding_menu

=== character_encoding_menu ===
* (asked_2) [Why multiple representations?]
    { asked_2 == 1:
        ~ instructor_rapport += 8
        #influence_increased
    }
    You: Why do we need so many ways to represent the same thing?
    Context. Humans read decimal. Computers process binary. Hex is compact for humans to read binary - two hex digits per byte.

    Choose the representation that fits your needs. Debugging network traffic? Hex. Mathematical operations? Decimal. Actual processing? Binary.
* [Tell me about Unicode]
    You: How does Unicode fit in?
    ASCII is 7-bit, covers English characters. Unicode extends this to support every language, emoji, symbols.

    UTF-8 is the dominant Unicode encoding - backward-compatible with ASCII, supports international characters efficiently.

    Most modern systems use UTF-8 by default.
* [Show me practical commands]
    You: What commands convert between these formats?
    xxd is your friend. Send text into it and you get the hex. Add -b and you get binary instead.

    "xxd -r -p" goes the other way: hex in, text out.

    The exact commands are on the command reference card. Ask me for it from the main menu.
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> character_encoding_menu

// ===========================================
// HEX AND BASE64
// ===========================================

=== hex_and_base64 ===
{ hex_and_base64 == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Two encoding schemes you'll encounter constantly: hexadecimal and Base64.

Hexadecimal: Base-16. Uses only 0-9 and a-f. Two hex characters per byte. Compact, human-readable representation of binary data.

Base64: Uses A-Z, a-z, 0-9, + and /. Every four characters carry three bytes. When the input isn't a multiple of three bytes long, one or two = signs pad the end.

-> hex_and_base64_menu

=== hex_and_base64_menu ===
* (asked_3) [When do I use Base64 vs hex?]
    { asked_3 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }
    You: How do I choose between Base64 and hex?
    Base64 when efficiency matters - 33% overhead vs 100% for hex. Common in web protocols, email attachments, JSON/XML with binary data.

    Hex when human readability and debugging matter. Easier to spot patterns, map directly to bytes.

    In CTFs and forensics? You'll see both constantly. Learn to recognise them on sight.
* [Show me Base64 commands]
    You: Walk me through Base64 encoding.
    Send text into base64 and it comes out encoded. "base64 -d" decodes it again.

    Try a round trip: encode "Valhalla" to Base64, turn that into hex with "xxd -p", back again with "xxd -r -p", then decode with "base64 -d".

    You get "Valhalla" back. Nothing was lost, because encoding is always reversible. The exact commands are on the command reference card.
* [How do I recognise Base64?]
    You: How can I identify Base64 when I see it?
    Check the length first: it's always a multiple of four.

    One or two = signs at the very end are a strong hint. They're only there when the input length isn't a multiple of three, so plenty of Base64 has no = at all.

    Example: "Valhalla" on its own encodes to VmFsaGFsbGE= with one = on the end. Add the newline that echo puts after it and you get VmFsaGFsbGEK, with none.

    Hex is easier: only 0-9 and a-f, two characters for every byte.
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> hex_and_base64_menu

// ===========================================
// SYMMETRIC ENCRYPTION
// ===========================================

=== symmetric_encryption ===
{ symmetric_encryption == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Symmetric encryption - the same key encrypts and decrypts. Fast, efficient, but has a key distribution problem.

Two algorithms you'll meet: DES, the old standard, which is broken, and AES, the one to use.

-> symmetric_menu

// Answers come back here, so the introduction plays once per visit
=== symmetric_menu ===
+ [Tell me about DES]
    You: What's DES?
    -> des_explanation
+ [Tell me about AES]
    You: What's AES?
    -> aes_explanation
* (asked_4) [What's the key distribution problem?]
    { asked_4 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }
    You: You mentioned a key distribution problem?
    The fundamental challenge of symmetric crypto: how do you securely share the key?

    If you encrypt a message with AES, your recipient needs the same key to decrypt. How do you get them the key without an attacker intercepting it?

    This is where public key crypto comes in - or secure key exchange protocols like Diffie-Hellman.
    -> symmetric_menu
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu

=== des_explanation ===
{ des_explanation == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

DES - Data Encryption Standard. Developed by IBM in the 1970s, built on a Feistel network.

Its key is only 56 bits. That was broken by brute force in the late 1990s.

Never use single DES for real data. Use AES. You'll still meet DES in old files and old systems.

OpenSSL 3 or later may refuse DES as unsupported. The command reference card has the extra options for that.

-> des_explanation_menu

=== des_explanation_menu ===

* (asked_5) [Why is 56-bit insufficient?]
    { asked_5 == 1:
        ~ instructor_rapport += 8
        #influence_increased
    }
    You: Why is 56 bits too small?
    2^56 possible keys - about 72 quadrillion. Sounds large, but modern systems can test millions or billions of keys per second.

    In 1998 a purpose-built machine found a DES key in about two days. In 1999 it took under 24 hours. Hardware has only improved since then.

    Compare to AES-256: 2^256 keys. Astronomically larger. Not brute-forceable with current or foreseeable technology.
* [Show me the decryption command]
    You: How do I decrypt DES-encrypted data?
    Use the same command you encrypted with, plus -d for decrypt. You'll be asked for the password.

    The options have to match the ones used to encrypt. On "bad decrypt", check the password, then try with and without -pbkdf2.

    That's because the password isn't the key. OpenSSL makes the key from it, -pbkdf2 changes how, and both ends must make it the same way.

    The exact commands are on the command reference card.
+ [Back to symmetric encryption]
    -> symmetric_menu
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> des_explanation_menu

=== aes_explanation ===
{ aes_explanation == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

AES - Advanced Encryption Standard. The modern symmetric encryption standard.

128-bit block cipher. Key sizes: 128, 192, or 256 bits. Uses substitution-permutation network - combination of substitution, permutation, mixing, and key addition.

Fast, secure, widely supported. This is what you should be using for symmetric encryption.

-> aes_explanation_menu

=== aes_explanation_menu ===

* (asked_6) [How much stronger is AES than DES?]
    { asked_6 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }
    You: How much stronger is it?
    DES: 2^56 keyspace. AES-128: 2^128. AES-256: 2^256.

    AES-128 has 2^72 times more keys than DES. AES-256 has 2^128 times more keys than AES-128.

    To put it in perspective: if you could test a trillion trillion keys per second, AES-256 would still take longer than the age of the universe to brute force.

    Practical attacks on AES focus on implementation flaws, side channels, or compromising the key - not brute forcing.
* [Show me AES commands]
    You: Walk me through AES encryption.
    "openssl enc" with -aes-256-cbc encrypts a file. For your own files, add -pbkdf2 so the password is turned into a key properly.

    To decrypt, add -d and use the same options. If someone else made the file, you may need to try with and without -pbkdf2.

    You can use -aes-128-cbc, -aes-192-cbc, or -aes-256-cbc depending on key size. The exact commands are on the command reference card.
* (asked_7) [What's CBC mode?]
    { asked_7 == 1:
        ~ instructor_rapport += 8
        #influence_increased
    }
    You: Explain CBC mode.
    Cipher Block Chaining. Each block of plaintext is XORed with the previous ciphertext block before encryption.

    This means identical plaintext blocks produce different ciphertext - hides patterns.

    ECB (Electronic Codebook) encrypts each block independently - same input always produces same output. Leaks pattern information. Never use ECB for real data.

    Modern systems prefer GCM, which also spots tampering. "openssl enc" can't do GCM, so this lab uses CBC.
+ [Back to symmetric encryption]
    -> symmetric_menu
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> aes_explanation_menu

// ===========================================
// PUBLIC KEY CRYPTOGRAPHY
// ===========================================

=== public_key_crypto ===
{ public_key_crypto == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

Asymmetric cryptography. Revolutionary concept - separate keys for encryption and decryption.

Public key: shared freely. Anyone can use it to encrypt messages to you.

Private key: kept secret. Only you can decrypt messages encrypted with your public key.

Solves the key distribution problem. You can publish your public key openly - doesn't compromise security.

-> public_key_crypto_menu

=== public_key_crypto_menu ===
* (asked_8) [How does this actually work?]
    { asked_8 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }
    You: What's the underlying mechanism?
    Mathematics - specifically, functions that are easy to compute in one direction but extremely hard to reverse without special information.

    RSA relies on factoring. Multiplying two huge primes is easy. Splitting the result back into those two primes is practically impossible.

    Your public key contains the product. Your private key is worked out from the two primes. Encryption uses the product, decryption needs the private key.

    Full math is beyond this course, but that's the essence. One-way mathematical trap doors.
* (asked_9) [What's the downside?]
    { asked_9 == 1:
        ~ instructor_rapport += 8
        #influence_increased
    }
    You: This sounds perfect. What's the catch?
    Performance. Asymmetric crypto is much slower than symmetric.

    Typical use: asymmetric crypto to exchange a symmetric key, then symmetric crypto for actual data.

    TLS does exactly this - RSA or ECDH to agree on a session key, then AES to encrypt the connection.

    Hybrid approach gets security of asymmetric with performance of symmetric.
+ [Tell me about GPG]
    You: How does GPG fit into this?
    -> gpg_intro
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> public_key_crypto_menu

// ===========================================
// OPENSSL TOOLS
// ===========================================

=== openssl_tools ===
{ openssl_tools == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

OpenSSL - the Swiss Army knife of cryptography.

It's a toolkit implementing SSL/TLS protocols and providing cryptographic functions. Command-line tool plus libraries.

Can do: key generation, encryption, decryption, hashing, certificate management, SSL/TLS testing, and much more.

-> openssl_tools_menu

=== openssl_tools_menu ===
* [Show me useful commands]
    You: What are the most useful OpenSSL commands?
    It can list every cipher it knows, hash a file with SHA-256, encrypt and decrypt files, read a certificate, test a TLS connection to a server, and make random bytes.

    Each one is a single command. The exact commands are on the command reference card.
* (asked_10) [Tell me about the 2014 vulnerability]
    { asked_10 == 1:
        ~ instructor_rapport += 15
        #influence_increased
    }
    You: I heard OpenSSL had a big bug in 2014?
    Heartbleed. CVE-2014-0160. One of the most significant security flaws in internet history.

    Bug in OpenSSL's implementation of TLS heartbeat extension. Allowed attackers to read server memory - including private keys, passwords, session tokens.

    About one in six secure web servers were open to it when it was announced. Required widespread patching and certificate replacement.

    Important lesson: even cryptographic implementations can have bugs. The algorithms (AES, RSA) were fine - the implementation was flawed.

    This is why: keep software updated, use well-audited libraries, implement defense in depth.
* [How do I check OpenSSL version?]
    You: How do I know what version I'm running?
    "openssl version -a" shows version and build details.

    Heartbleed was fixed in 1.0.1g. Everything before 3.0 is now out of support, so you want a supported 3.x release or newer.

    From 3.0 on, DES may also need the legacy provider.
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> openssl_tools_menu

// ===========================================
// GPG INTRODUCTION
// ===========================================

=== gpg_intro ===
{ gpg_intro == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

GPG - GNU Privacy Guard. Open-source public-key cryptography and signing tool.

Core concepts: key pairs (public and private), encryption, decryption, signing, verification.

-> gpg_intro_menu

=== gpg_intro_menu ===
* [Walk me through key generation]
    You: How do I create GPG keys?
    "gpg --gen-key" starts the process. You'll provide name, email, passphrase.

    This creates a key pair. Public key you share, private key you protect.

    The passphrase protects your private key - don't forget it! Without it, your private key is useless.
* [How do I share my public key?]
    You: How do others get my public key?
    Export it with "gpg --export -a" and your name, saved into a file.

    The -a makes an ASCII-armoured file: plain text you can paste into an email or a web page.

    Recipients import it with "gpg --import". Now they can encrypt messages only you can read.
* [Encrypting and decrypting]
    You: How do I encrypt a file for someone?
    Encrypt with "gpg -e -r" and the recipient's name. You get a new file ending in .gpg.

    Decrypt with "gpg -d".

    Recipient's public key must be in your keyring to encrypt for them.

    Your private key must be available to decrypt messages to you.
* (asked_11) [What about digital signatures?]
    { asked_11 == 1:
        ~ instructor_rapport += 10
        #influence_increased
    }
    You: How do signatures work?
    Signatures prove a message came from you and wasn't modified.

    "gpg -s" signs a file. "gpg --verify" checks the signature and shows who signed it.

    Uses your private key to sign, others use your public key to verify. Reverse of encryption.

    Provides authenticity and integrity - critical for software distribution, secure communications. Every GPG command is on the command reference card.
+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> gpg_intro_menu

// ===========================================
// COMMANDS REFERENCE
// ===========================================

=== commands_reference ===
{has_notes:
    #give_item:notes:encoding_commands_card
    Here's a command reference card. It has every command from these lessons.
    It's in your notepad now. Open it whenever you need it.
- else:
    You already have the command card. It's in your notepad.
}

+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu

// ===========================================
// HINTS (a nudge first, more only on request)
// ===========================================

=== challenge_tips ===
{ challenge_tips == 1:
    ~ instructor_rapport += 5
    #influence_increased
}

What kind of challenge is it? I'll start with a nudge. Ask again if you need more.

-> challenge_tips_menu

=== challenge_tips_menu ===
* (hint_encoded_1) [Something encoded]
    -> hint_encoded_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

* (hint_encoded_2) {hint_encoded_1} [I'm still stuck on the encoding]
    -> hint_encoded_2_text ->

+ (hint_encoded_3) {hint_encoded_2} [{hint_encoded_3:Go over the hints on the encoding again|I'm still stuck on the encoding}]
    { hint_encoded_3 > 1:
        -> hint_encoded_1_text ->
        -> hint_encoded_2_text ->
    }
    -> hint_encoded_3_text ->

* (hint_password_1) [A file encrypted with a password]
    -> hint_password_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

* (hint_password_2) {hint_password_1} [I'm still stuck on the password file]
    -> hint_password_2_text ->

+ (hint_password_3) {hint_password_2} [{hint_password_3:Go over the hints on the password file again|I'm still stuck on the password file}]
    { hint_password_3 > 1:
        -> hint_password_1_text ->
        -> hint_password_2_text ->
    }
    -> hint_password_3_text ->

* (hint_gpg_1) [A GPG file]
    -> hint_gpg_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

+ (hint_gpg_2) {hint_gpg_1} [{hint_gpg_2:Go over the hints on the GPG file again|I'm still stuck on the GPG file}]
    { hint_gpg_2 > 1:
        -> hint_gpg_1_text ->
    }
    -> hint_gpg_2_text ->

* (hint_zip_1) [A zip that wants a password]
    -> hint_zip_1_text ->
    ~ instructor_rapport += 5
    #influence_increased

+ (hint_zip_2) {hint_zip_1} [{hint_zip_2:Go over the hints on the zip again|I'm still stuck on the zip}]
    { hint_zip_2 > 1:
        -> hint_zip_1_text ->
    }
    -> hint_zip_2_text ->

+ [Back to main menu]
    -> crypto_hub
+ [That's all for now]
    #exit_conversation
    -> crypto_menu
- -> challenge_tips_menu

// Hint texts, each written once: first asking and "go over the hints again" both use them.
=== hint_encoded_1_text ===
    Look at which characters appear and how long it is. That tells you the encoding.
->->

=== hint_encoded_2_text ===
    Only 0-9 and a-f suggests hex. Only 0 and 1 is binary. Digits alone could also be decimal or octal. Letters, digits, + and /, in a multiple of four, suggests Base64.

    For anything stranger, such as dots and dashes or a shifted alphabet, try the recipes in CyberChef.
->->

=== hint_encoded_3_text ===
    Decode it with CyberChef, or with the commands on the command reference card. If the result still looks encoded, decode it again.
->->

=== hint_password_1_text ===
    Work out what you have first: the file command names a file's type. Then you need the cipher and the password.
->->

=== hint_password_2_text ===
    Try AES decryption from the command reference card, then DES. Start with obvious passwords, because weak ones are common.
->->

=== hint_password_3_text ===
    Bad decrypt? The file may have been made with other options: try with and without -pbkdf2.

    If OpenSSL 3 or later says the cipher is unsupported, the card has the options to add.
->->

=== hint_gpg_1_text ===
    Most GPG files need a private key in your keyring. Which keys do you have?
->->

=== hint_gpg_2_text ===
    If you have a key file, add it with "gpg --import". Then "gpg -d" decrypts, and asks for a passphrase if it needs one.
->->

=== hint_zip_1_text ===
    A zip with a password is encryption with a password. Have you looked under /srv as well as in your home directory?
->->

=== hint_zip_2_text ===
    You'll need sudo to open files under /srv, and "unzip" asks for the zip's password. Try the ones from other challenges, then obvious weak ones.
->->

// ===========================================
// READY FOR PRACTICE
// ===========================================

=== ready_for_practice ===
The challenges are on the Desktop VM, in your home directory and under /srv.

If one stops you, come back and ask for a hint. Good luck, Agent.

#exit_conversation
-> crypto_menu

// ===========================================
// ALL FLAGS SUBMITTED (eventMapping: objective_aim_completed:complete_vm_lab)
// ===========================================

=== flags_completed_congrats ===
~ instructor_rapport += 10
#influence_increased

That's the lab complete. Well done.

You can tell encoding from encryption on sight now, and you've unlocked data with a shared key and with a key pair.

Next time you find scrambled text in a file or a capture, you'll know whether you need a key or just the right decoder.

-> crypto_hub
