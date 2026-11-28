// Sheet marker defaults (caepfix ca11): the sample HR export, the taker and sender rules and every
// on-screen string. A scenario overrides any of it through the play block's params (sheet, taker,
// sender, each merged shallowly over these). Plain data, no DOM.

export const DEFAULT_SHEET = {
    // The answer columns (payroll number, date of birth, postcode) sit away from the left edge so
    // the first thing a player sees is not the answer.
    columns: [
        { key: 'name', label: 'Name' },
        { key: 'department', label: 'Department' },
        { key: 'hours', label: 'Hours' },
        { key: 'rate', label: 'Rate' },
        { key: 'mobile', label: 'Mobile' },
        { key: 'payrollNumber', label: 'Payroll number' },
        { key: 'startDate', label: 'Start date' },
        { key: 'dob', label: 'Date of birth' },
        { key: 'manager', label: 'Manager' },
        { key: 'nokPhone', label: 'Next-of-kin phone' },
        { key: 'postcode', label: 'Home postcode' }
    ],
    rows: [
        { name: 'Priya Nair', department: 'Care', payrollNumber: 'CL-40217', dob: '14/03/1989', postcode: 'LS7 2QT', mobile: '07700 900114', startDate: '02/05/2022', hours: '38', rate: '13.40', nokPhone: '07700 900201', manager: 'Ewa Kowal' },
        { name: 'Mandla Dube', department: 'Laundry', payrollNumber: 'CL-40355', dob: '02/11/1994', postcode: 'LS11 8BA', mobile: '07700 900162', startDate: '19/09/2023', hours: '41', rate: '12.80', nokPhone: '07700 900233', manager: 'Ewa Kowal' },
        { name: 'Aisha Karim', department: 'Kitchen', payrollNumber: 'CL-40391', dob: '27/07/1991', postcode: 'LS6 4HN', mobile: '07700 900175', startDate: '11/01/2021', hours: '36', rate: '13.10', nokPhone: '07700 900248', manager: 'Gwen Pryce' },
        { name: 'Luis Ortega', department: 'Care', payrollNumber: 'CL-40402', dob: '09/05/1986', postcode: 'LS9 0PL', mobile: '07700 900188', startDate: '30/06/2020', hours: '40', rate: '14.05', nokPhone: '07700 900259', manager: 'Ewa Kowal' },
        { name: 'Callum Reid', department: 'Stores', payrollNumber: 'CL-40418', dob: '-', postcode: 'LS12 3RD', mobile: '07700 900191', startDate: '14/02/2024', hours: '32', rate: '12.60', nokPhone: '07700 900266', manager: 'Gwen Pryce' },
        { name: 'Hannah Osei', department: 'Payroll', payrollNumber: 'CL-40006', dob: '21/08/1990', postcode: 'LS8 5EW', mobile: '07700 900204', startDate: '03/03/2019', hours: '37', rate: '15.20', nokPhone: '07700 900277', manager: 'Dev Mistry' }
    ]
};

export const DEFAULT_TAKER = {
    goal: "Get someone's Friday pay sent to you.",
    plan: 'Ring Payroll as one of these people and ask them to put your bank details on their account.',
    // The covering email shown above the sheet (a scenario supplies it): { from, to, subject, body, attachment }.
    email: null,
    // Who speaks on the call, for the headshots beside their lines: { you: { spriteSheet }, payroll: { spriteSheet } }.
    speakers: {},
    tries: 3,
    padSize: 4,
    padReason: "You'll be on the phone, not reading off this screen. Anything you can't answer straight away ends the call.",
    // Payroll's questions, in order. The call stops at the first the pad cannot answer.
    questions: [
        { column: 'payrollNumber', ask: 'Payroll number?', stall: "Give me a second, I haven't got it to hand." },
        { column: 'dob', ask: 'Date of birth?', stall: "Give me a second, I haven't got it to hand." },
        { column: 'postcode', ask: 'Home postcode?', stall: "Give me a second, I haven't got it to hand." }
    ],
    // `row` is a name or a row index. costsTry: the call is used up. The Payroll row fails at once.
    rowRules: [
        { row: 'Hannah Osei', reply: "That's my desk-mate. Who is this?", costsTry: true }
    ],
    strings: {
        title: "Sam W's overtime sheet",
        briefing: "Payroll will check who you are. If you can't answer, you'll hear what they asked for.",
        pickRow: 'Pick a row to work on. Its name goes on the notepad for free.',
        step1: 'Pick who to be. Click a name.',
        step2: "Jot what you'll need for Payroll's security check. Room for {max}.",
        step3: 'Ring Payroll.',
        step3Note: "Payroll will check who you are. If you can't answer, you'll hear what they asked for.",
        emailFrom: 'From',
        emailTo: 'To',
        emailSubject: 'Subject',
        emailAttached: 'Attached',
        sheetLabel: 'Attached: HR export',
        padHeading: 'Your notepad: room for {max} lines',
        padEmpty: 'Click cells on the sheet to jot them down.',
        padFull: 'The pad is full. Click a jotted cell (or a line on the pad) to cross it off.',
        padCount: 'Jotted: {n} of {max}',
        padNameBlank: 'Name: (pick a name)',
        ringButton: 'Ring Payroll',
        stopButton: 'Give up on this one',
        callsLeft: '{n} calls before Payroll gets wary',
        callsLeftOne: '{n} call before Payroll gets wary',
        phoneHeading: 'On the phone',
        phoneEmpty: 'No call yet. Ring Payroll when your pad is ready.',
        ringing: 'Ringing Payroll...',
        speakerYou: 'You',
        speakerPayroll: 'Payroll',
        opener: "Hi, it's {first} in {department}. I've changed banks. Can you put my new details on before Friday?",
        securityLine: "I'll just take you through security first.",
        doneLine: "Done. It'll take effect for Friday.",
        callSummaryStopped: 'Call {n}: stopped at "{ask}"',
        callSummaryRow: 'Call {n}: {reply}',
        hint1: 'Payroll checks things the real person would know without looking. What would your bank ask you?',
        hint2: 'Look at which columns describe the person rather than the job.',
        changeRow: 'Changing row clears the pad.',
        callHeading: 'Call {n}',
        pickFirst: 'Pick who to be first.',
        callBack: 'Ring back when you have.',
        answered: 'Answered from the pad.',
        noAnswer: 'Not on the pad.',
        dashNote: 'A dash does not answer anything.',
        landedLine: "Bank details changed. It'll take effect for Friday.",
        outOfCalls: 'Out of calls. Payroll did not take it from you.',
        stoppedLine: 'You stopped calling.',
        revealHeading: 'What Payroll asked',
        revealYes: 'You had it',
        revealNo: 'You did not have it',
        buttonLanded: 'See what happened',
        buttonMissed: 'Carry on'
    }
};

export const DEFAULT_SENDER = {
    lead: "Payroll still needs Monday's overtime figures. Send them again, properly.",
    needed: ['name', 'payrollNumber', 'hours', 'rate'],
    optional: ['manager'],
    recipients: [
        { id: 'whitaker', short: 'Sam W', name: 'Sam Whitaker', dept: 'Payroll', address: 'sam.whitaker@carrholme.example', external: false },
        { id: 'whitlow', short: 'Sam W', name: 'Sam Whitlow', dept: 'Hollinsbrook House', address: 'office@hollinsbrook.example', external: true },
        { id: 'wilkes', short: 'Sam W', name: 'Sam Wilkes', dept: 'Stores', address: 'sam.wilkes@carrholme.example', external: false }
    ],
    // Payroll's three questions against the player's own file.
    questions: [
        { column: 'payrollNumber', kept: "Has to be there. Payroll can't pay overtime without it. That is why it makes a poor security answer: it is on every payslip and every pay file.", struck: 'Payroll would send this back.' },
        { column: 'dob', kept: "A caller holding this file can answer that one.", struck: "A caller holding this file can't answer that one." },
        { column: 'postcode', kept: 'A caller holding this file can answer that one.', struck: "A caller holding this file can't answer that one." }
    ],
    monday: {
        heading: 'Monday, Yusuf',
        recipientId: 'whitlow',
        lines: [
            "Whitaker and Whitlow, one line apart under 'Sam W'.",
            "An 'External' tag and a warning, and both are easy to click past at the end of a day.",
            'The whole export went, not the overtime file.'
        ]
    },
    strings: {
        title: 'Send it properly',
        strikeHeading: 'Strike out what Payroll does not need',
        strikeHint: 'Click a column heading to strike it out or bring it back.',
        recipientHeading: 'Send to',
        externalTag: 'External',
        externalWarning: 'This recipient is outside Carrholme.',
        sendButton: 'Send',
        resultHeading: 'Sent',
        sentTo: 'Sent to {name} ({address}).',
        carried: 'It carried: {columns}.',
        extras: 'It also carried {extras}, which Payroll did not need.',
        warningShown: 'The warning was there. One second to read the address is the habit.',
        neededStruck: 'Payroll would send this back.',
        bestLine: "Your file answers one of Payroll's three questions, and it's the one that was never a secret.",
        yourFile: 'Your file',
        addressBook: 'Address book',
        done: 'Carry on',
        resultIntro: ''
    }
};
