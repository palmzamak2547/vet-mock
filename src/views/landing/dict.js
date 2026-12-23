// ============================================================
// Landing i18n dictionary (en / th)
// ============================================================
// Rewritten 2026-10-07 with the redesign. Copy rules:
//   - นิสิต, never นักศึกษา. This is Chula.
//   - Say it the way a fifth-year would say it to a first-year.
//   - No "ข้อสอบเก่า" / "past papers" (Palm, 2026-10-07): the bank is practice
//     questions written and compiled from what students study, not exam
//     papers, and the page must not suggest otherwise. The terms page says
//     the same thing in full (PrivacyView, section "ข้อตกลงการใช้งาน").
//   - Every number on the page is read from the data modules in LandingBody
//     (q-counts, the faculty timetable, PANIC_SIZE, the SM-2 schedule, the
//     notes registry). Nothing here is a typed-in statistic.
//   - Clinical and technical terms stay English in both languages.
//   - No middle dots, no emoji as icons. A line break inside a heading is
//     written as \n and rendered as a line, so Thai never breaks mid-phrase.
//   - The hero question and the radiograph are real: the question is
//     bank item 105304 word for word (tests/unit/landing-real-content.test.mjs
//     holds it to the bank), the radiograph is a CC BY 4.0 teaching image whose
//     label is the dataset's, and the page says both things out loud.
// ============================================================

export const DICT = {
  en: {
    start: 'Start Practicing', signIn: 'Sign In', skip: 'Skip to main content',
    soundOn: 'Turn sound on', soundOff: 'Turn sound off',
    themeToDark: 'Switch to dark mode', themeToLight: 'Switch to light mode',
    menuThemeDark: 'Dark mode', menuThemeLight: 'Light mode',
    bookmark: 'Save question', unbookmark: 'Remove saved question',
    menuOpen: 'Open menu', menuClose: 'Close menu', menuTitle: 'Explore VetMock',
    menuContext: 'Study context', menuNavLabel: 'Landing sections', menuLanguageLabel: 'Language',
    nav: [{ label: 'Subjects', href: '#subjects' }, { label: 'Answers', href: '#solution' }, { label: 'Panic Mode', href: '#panic' }, { label: 'Lab', href: '#lab' }, { label: 'In the app', href: '#progress' }],
    ctxChip: 'CUVET / Semester 1, 2026',

    heroEyebrow: 'Made by Chula vet students, for Chula vet students',
    heroL1: 'Practise subject by subject', heroL2: '', heroEm: 'before exam day.',
    heroSub: 'Practice questions written from what you study, with the reasoning and the source under every answer.',
    heroFree: 'Free. You can start without an account.',
    heroCta1: 'Start Practicing', heroCta2: 'Browse subjects',
    cardLabel: 'Real bank question',
    cardThaiNote: 'Shown in Thai, the way it appears in the app.',
    cardTopic: 'Equine nutrition',
    heroConfQ: 'How sure are you?', conf: ['Guessing', 'Unsure', 'Sure'],
    check: 'Check answer', reset: 'Try again', demoNote: 'Try it. This does not touch your progress.',
    correct: 'Correct', wrong: 'Not this one', why: 'Answer',
    wrongHead: 'Why the others are wrong', tipLabel: 'Easy to remember',
    sourceLabel: 'From', sourceDoc: 'the Equine Medicine lecture slides, page 8',
    noteHead: 'Why some sources say 2-3 days',
    shelfLabel: 'In the app', shelfLine: 'the subject\'s document shelf opens from under the answer',
    keptLine: 'In the app, a question you get wrong is kept so you can come back to it.',
    skullLabel: 'A horse skull from a CT scan, drawn as an X-ray. Drag to turn it.',
    skullCredit: 'Horse skull: CT by Dr. Tobias Schwarz, prepared by The University of Edinburgh, CC BY 4.0',
    keepGoing: 'Practise this subject',

    // A worry on a taped note opens each part of the page; the part is the answer to it.
    solHead: 'The week before exams,\neveryone has notes like these',
    solSub: 'VetMock answers them one by one.',
    sol: [
      { key: 'why', worry: 'The answer key says C.\nIt never says why.', title: 'Explanations give the reasoning', body: 'Not just which option is right. Many also say what is wrong with each of the others.' },
      { key: 'source', worry: 'Three summaries.\nWhich one is right?', title: 'The source sits under every answer', body: 'Every question says where it came from. One written from a class recording opens it at that minute, so you can check for yourself.' },
      { key: 'review', worry: 'I read it all, then froze\nat the first question.', title: 'Missed questions come back as you start to forget', body: 'Get one wrong a second time and it goes into review by itself. Keep getting it right and the gaps grow.' },
    ],
    solReviewLabel: 'If you keep answering correctly, it returns',
    solReviewDays: (d) => (d === 1 ? 'tomorrow' : `in ${d} days`),

    panicWorry: 'Exam tomorrow.\nThere is no way I can finish.',
    panicHead: 'Breathe.\nHow long do you have?',
    panicDesc: 'Panic Mode builds a set that fits your time, with the questions you keep getting wrong first. When the time is up, it stops.',
    panicTimeQ: 'Time you have',
    panicTimes: [{ key: '15', label: '15 minutes' }, { key: '30', label: '30 minutes' }, { key: '60', label: '1 hour' }, { key: 'tonight', label: 'Tonight' }],
    panicSize: (n, timed) => (timed ? `${n} questions, a minute each` : `${n} questions, no clock`),
    panicCta: 'Open Panic Mode',

    labWorry: 'The practical is images.\nI have never read a real one.',
    labSecHead: 'A practical exam needs\npractical practice.',
    labSecSub: 'Open a real radiograph, zoom in, then answer,\nthe way you would at an exam station.',
    labStation: 'Sample station: canine thorax, lateral',
    labPrompt: 'The people who built this dataset gave this image one label. Which one?',
    labOptions: ['Cardiomegaly', 'Pleural effusion', 'Pneumothorax', 'No finding (normal)'],
    labExplain: 'This image comes from the VetXRay dataset, whose annotators labelled it cardiomegaly: the cardiac silhouette takes up much of the middle of the thorax. In the app\'s lab you can measure the VHS against the vertebrae yourself.',
    labCredit: 'Image: VetXRay, Zenodo, CC BY 4.0',
    labImgAlt: 'Lateral thoracic radiograph of a dog, labelled cardiomegaly in the VetXRay dataset',
    labZoomOut: 'Zoom out', labZoomIn: 'Zoom in', labZoomReset: 'Reset zoom',
    labNext: 'Open the lab', labTimer: 'Station clock',
    atlasHead: 'A skull from a real CT scan.\nTurn it any way you like.',
    atlasBody: 'The app\'s 3D Atlas holds anatomy models built from real scans, each with its source and licence.',
    atlasCta: 'Open the 3D Atlas',
    atlasCredit: 'Dog skull: NIH 3D 3DPX-000282, public domain (CC0)',
    atlasHint: 'Drag to turn',
    atlasLabel: 'A 3D dog skull from a CT scan, drawn as an X-ray. Drag to turn it.',

    insideWorry: 'The files are spread\nover five LINE groups.',
    insideHead: 'VetMock keeps it\nin one place',
    insideSub: 'Screens from the real app. The numbers in them belong to a sample account.',
    inside: [
      { key: 'home', title: 'Your day', body: 'Counts down to your exams and suggests one thing to do today.', alt: 'The Home page: the countdown to the midterm and the next step suggested for today' },
      { key: 'exam', title: 'Mock exam', body: 'Pick the subjects, the count and the time per question, then sit it like the real thing.', alt: 'A question of a timed mock exam, with the clock and the question number above it' },
      { key: 'results', title: 'Results', body: 'See which topics you missed and practise those questions again.', alt: 'The results page after a set: the score and the answers' },
      { key: 'wiki', title: 'VetWiki', body: (topics, subjects) => `${topics} topics across ${subjects} subjects. Every section says where it came from.`, alt: 'VetWiki: study notes on a shelf, one book for each subject' },
      { key: 'progress', title: 'Progress', body: 'Accuracy, days in a row and badges on one page.', alt: 'The Progress page: questions done, accuracy and the streak' },
    ],
    insideLabel: 'Screens from the app',
    more: [
      { key: 'videos', icon: 'video', title: 'Lecture recordings, summarised', body: 'Read the summary, then jump to the part you need.' },
      { key: 'library', icon: 'files', title: 'Slides and sheets', body: 'Opened in the app, with your own pen and highlighter.' },
      { key: 'groups', icon: 'users', title: 'Practise with friends', body: 'Race through the same set and see who needs which topic again.' },
    ],

    subjHead: (n) => ['', ` questions in ${n} subjects`],
    subjSub: 'Pick one and start. The number on each card is how many questions you can open today.',
    subjAll: 'All years', subjYear: (y) => `Year ${y}`,
    subjSearch: 'Search subjects', subjSearchTry: (name) => `Search: ${name}`, subjEmpty: 'No subject matches that.',
    subjMore: (n) => `Show all ${n} subjects`, subjLess: 'Show fewer',
    subjNames: { vca: 'VCA practice' },
    qWord: 'questions', startPractice: 'Start',

    ctaPre: 'The first time you meet a question like this\nshould not be in the ', ctaEm: 'exam room.', ctaPost: '',
    cta1: 'Start Practicing', cta2: 'Browse subjects',
    footTagline: 'Made by Chula vet students.',
    footIndependent: 'VetMock is an independent study tool. Not affiliated with any faculty, university, or examination board. Its questions are practice questions, not official exam papers.',
    footRelease: (v, date) => `Version ${v}, updated ${date}`,
    footCredits: 'Image and model credits',
    footLinks: [{ label: 'Subjects', href: '#subjects' }, { label: 'Panic Mode', href: '#panic' }, { label: 'Lab', href: '#lab' }],
    footPrivacy: 'Privacy', footTerms: 'Terms of use',
    copyright: '© 2026 VetMock',

    cdUnits: ['days', 'hours', 'min', 'sec'], cdDuring: 'Now sitting: ',
    cdTerm: { midterm: 'Midterm exams', final: 'Final exams' }, cdSemester: 'Semester 1, 2026',
    cdRange: (a, b) => {
      const f = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
      return `${f(a)} to ${f(b)}`;
    },
    cdLine: 'Every year sits the same week. Pick your year inside the app to see your own papers.',
    cdPanicLine: 'Pick your year inside the app and Panic Mode knows which paper is next for you.',
    cdDuringLine: 'Exam week is under way. Counting to its last day.',

    ckHead: 'Can we remember where you left off?',
    ckBody: 'VetMock uses essential cookies to keep the platform working and remember your study context. Optional cookies help us improve the learning experience.',
    ckAccept: 'Sounds good', ckEssential: 'Essential only', ckPrefs: 'Choose preferences', ckSave: 'Save preferences', ckAlways: 'Always on',
    ckEssentialT: 'Essential', ckEssentialD: 'Sign-in, security, and remembering your study context.',
    ckAnalyticsT: 'Product analytics', ckAnalyticsD: 'Helps us see which features actually help students learn.',
    ckPersonalT: 'Personalisation', ckPersonalD: 'Remembers your year, semester, exam period, and interface preferences.',
    lgHead: 'Pick up where you left off.', lgBody: 'Sign in to keep your study on every device.',
    lgPerksHead: 'What signing in adds',
    lgPerks: ['Your history, saved questions and review cards follow you to every device.', 'No account? Everything still works, and stays on this device.', 'We keep your study data, never patient records.'],
    lgGoogle: 'Continue with Google', lgGuest: 'Continue as guest', lgPassword: 'Sign in with a password', lgEmailLabel: 'Email',
    lgSend: 'Email me a sign-in link', lgSending: 'Sending…', lgOr: 'or',
    lgSentHead: 'Check your inbox', lgSentBody: 'We sent a sign-in link to', lgSentHint: 'Open it on this device to continue.',
    lgSentTip: 'The link signs you in, no code to type. It expires soon, so use it now.',
    lgResend: 'Resend link', lgBack: 'Use another email',
    lgIndependent: 'Independent platform, not an official university sign-in.',
    lgTermsPre: 'By continuing you agree to the ', lgTerms: 'terms of use', lgTermsMid: ' and the ', lgPrivacy: 'privacy notice', lgTermsPost: '.',
    lgClose: 'Close sign in',
    lgErrEmail: 'Enter a valid email address.', lgErrRate: 'Too many attempts. Wait a moment and try again.',
    lgErrNoUser: 'No account for this email yet. Use "Sign in with a password" to create one.', lgErrGeneric: 'Couldn\'t send the link. Please try again.',
    inAppHead: (app) => `You opened this inside ${app}`,
    inAppBody: 'Google often blocks sign-in inside app browsers. Open this page in Safari or Chrome to sign in with Google, or use the email link below.',
    inAppOpen: 'Open in the browser',
    inAppSteps: 'Tap the menu (⋯ or ⋮) at the top or bottom of the screen and choose to open in the browser.',
  },
  th: {
    start: 'เริ่มฝึกเลย', signIn: 'เข้าสู่ระบบ', skip: 'ข้ามไปเนื้อหาหลัก',
    soundOn: 'เปิดเสียง', soundOff: 'ปิดเสียง',
    themeToDark: 'เปลี่ยนเป็นโหมดมืด', themeToLight: 'เปลี่ยนเป็นโหมดสว่าง',
    menuThemeDark: 'โหมดมืด', menuThemeLight: 'โหมดสว่าง',
    bookmark: 'บันทึกข้อนี้', unbookmark: 'เลิกบันทึกข้อนี้',
    menuOpen: 'เปิดเมนู', menuClose: 'ปิดเมนู', menuTitle: 'สำรวจ VetMock',
    menuContext: 'บริบทการเรียน', menuNavLabel: 'ส่วนต่าง ๆ ในหน้าแนะนำ', menuLanguageLabel: 'ภาษา',
    nav: [{ label: 'รายวิชา', href: '#subjects' }, { label: 'เฉลย', href: '#solution' }, { label: 'Panic Mode', href: '#panic' }, { label: 'แล็บ', href: '#lab' }, { label: 'ในแอป', href: '#progress' }],
    ctxChip: 'CUVET / ภาคต้น 2569',

    heroEyebrow: 'ทำโดยนิสิตสัตวแพทย์จุฬา ให้นิสิตสัตวแพทย์จุฬา',
    heroL1: 'ซ้อมโจทย์ทีละวิชา', heroL2: '', heroEm: 'ก่อนถึงวันสอบ',
    heroSub: 'โจทย์ฝึกที่เขียนจากเนื้อหาที่เรียน พร้อมเหตุผลและที่มาใต้ทุกเฉลย',
    heroFree: 'ฟรี ไม่ต้องสมัครก็เริ่มได้',
    heroCta1: 'เริ่มฝึกเลย', heroCta2: 'ดูรายวิชา',
    cardLabel: 'โจทย์จริงจากคลัง',
    cardThaiNote: '',
    cardTopic: 'โภชนาการม้า',
    heroConfQ: 'มั่นใจแค่ไหน', conf: ['เดา', 'ไม่แน่ใจ', 'มั่นใจ'],
    check: 'ตรวจคำตอบ', reset: 'ลองใหม่', demoNote: 'ลองเล่นได้ ไม่มีผลกับความคืบหน้าของคุณ',
    correct: 'ถูกต้อง', wrong: 'ยังไม่ใช่', why: 'เฉลย',
    wrongHead: 'ทำไมข้ออื่นผิด', tipLabel: 'จำง่าย ๆ',
    sourceLabel: 'ที่มา', sourceDoc: 'สไลด์บรรยาย Equine Medicine หน้า 8',
    noteHead: 'ทำไมบางแหล่งตอบ 2-3 วัน',
    shelfLabel: 'ในแอป', shelfLine: 'เปิดชั้นเอกสารของวิชาได้จากใต้เฉลย',
    keptLine: 'ในแอป ข้อที่ตอบผิดจะถูกเก็บไว้ให้กลับมาทวนได้',
    skullLabel: 'กะโหลกม้าจากภาพ CT แสดงแบบภาพรังสี ลากเพื่อหมุนดูได้',
    skullCredit: 'กะโหลกม้า: ภาพ CT โดย Dr. Tobias Schwarz จัดทำโดย The University of Edinburgh, CC BY 4.0',
    keepGoing: 'ฝึกวิชานี้ต่อ',

    solHead: 'สัปดาห์ก่อนสอบ\nใคร ๆ ก็มีโน้ตแบบนี้',
    solSub: 'VetMock ตอบให้ทีละใบ',
    sol: [
      { key: 'why', worry: 'เฉลยบอกแค่ข้อ ค.\nไม่บอกว่าทำไม', title: 'เฉลยบอกเหตุผล', body: 'ไม่ได้บอกแค่ข้อไหนถูก หลายข้อไล่ให้ด้วยว่าตัวเลือกที่ผิดผิดตรงไหน' },
      { key: 'source', worry: 'สรุปของรุ่นมีสามฉบับ\nเชื่ออันไหนดี', title: 'ที่มาอยู่ใต้ทุกเฉลย', body: 'ทุกข้อบอกว่ามาจากไหน ข้อที่เขียนจากคลิปคาบเรียนเปิดคลิปตรงนาทีนั้นได้ เช็กเองได้เลย' },
      { key: 'review', worry: 'อ่านจบแล้ว\nแต่ข้อแรกก็ตอบไม่ได้', title: 'ข้อที่พลาด กลับมาเองตอนใกล้ลืม', body: 'ตอบผิดซ้ำครั้งที่สองจะเข้ารอบทบทวนเอง ยิ่งตอบถูกต่อกัน ยิ่งเว้นห่างขึ้น' },
    ],
    solReviewLabel: 'ถ้าตอบถูกต่อกัน ข้อนี้จะกลับมา',
    solReviewDays: (d) => (d === 1 ? 'พรุ่งนี้' : `อีก ${d} วัน`),

    panicWorry: 'พรุ่งนี้สอบ\nอ่านไม่ทันแน่ ๆ',
    panicHead: 'หายใจก่อน\nเหลือเวลาเท่าไหร่',
    panicDesc: 'Panic Mode จัดชุดโจทย์ให้พอดีเวลาที่มี หยิบข้อที่คุณยังตอบผิดมาก่อน หมดเวลาก็หยุด ไม่ลากคุณอ่านต่อจนสว่าง',
    panicTimeQ: 'เวลาที่มี',
    panicTimes: [{ key: '15', label: '15 นาที' }, { key: '30', label: '30 นาที' }, { key: '60', label: '1 ชั่วโมง' }, { key: 'tonight', label: 'คืนนี้' }],
    panicSize: (n, timed) => (timed ? `${n} ข้อ ข้อละ 1 นาที` : `${n} ข้อ ไม่จับเวลา`),
    panicCta: 'เข้า Panic Mode',

    labWorry: 'สอบปฏิบัติเป็นภาพ\nแต่ไม่เคยอ่านฟิล์มจริงเลย',
    labSecHead: 'สอบปฏิบัติ\nต้องซ้อมแบบปฏิบัติ',
    labSecSub: 'เปิดภาพรังสีจริง ซูมดู แล้วตอบ\nเหมือนยืนอยู่หน้าสถานีสอบ',
    labStation: 'สถานีตัวอย่าง ทรวงอกสุนัข ด้านข้าง',
    labPrompt: 'คนทำชุดข้อมูลนี้ติดป้ายภาพนี้ไว้ว่าอะไร',
    labOptions: ['Cardiomegaly', 'Pleural effusion', 'Pneumothorax', 'ไม่พบความผิดปกติ (normal)'],
    labExplain: 'ภาพนี้มาจากชุดข้อมูล VetXRay ซึ่งคนทำติดป้ายไว้ว่า cardiomegaly เงาหัวใจกินพื้นที่กลางทรวงอกไปมาก ในแล็บของแอปลองวัด VHS เทียบกับกระดูกสันหลังได้เอง',
    labCredit: 'ภาพ: VetXRay, Zenodo, CC BY 4.0',
    labImgAlt: 'ภาพรังสีทรวงอกสุนัขด้านข้าง ชุดข้อมูล VetXRay ติดป้ายว่า cardiomegaly',
    labZoomOut: 'ย่อภาพ', labZoomIn: 'ขยายภาพ', labZoomReset: 'คืนขนาดภาพ',
    labNext: 'เปิดแล็บ', labTimer: 'เวลาสถานี',
    atlasHead: 'กะโหลกจากภาพ CT จริง\nหมุนดูได้รอบทิศ',
    atlasBody: 'Atlas 3D ในแอปมีโมเดลกายวิภาคที่สร้างจากภาพสแกนจริง ทุกชิ้นบอกที่มาและสัญญาอนุญาต',
    atlasCta: 'เปิด Atlas 3D',
    atlasCredit: 'กะโหลกสุนัข: NIH 3D 3DPX-000282 สาธารณสมบัติ (CC0)',
    atlasHint: 'ลากเพื่อหมุน',
    atlasLabel: 'กะโหลกสุนัขสามมิติจากภาพ CT แสดงแบบภาพรังสี ลากเพื่อหมุน',

    insideWorry: 'ไฟล์อยู่กระจาย\nในห้าแชตไลน์',
    insideHead: 'VetMock รวมไว้ให้\nในที่เดียว',
    insideSub: 'ภาพจากแอปจริง ตัวเลขในภาพเป็นของบัญชีตัวอย่าง',
    inside: [
      { key: 'home', title: 'หน้าแรก', body: 'นับถอยหลังถึงวันสอบ แล้วแนะนำหนึ่งอย่างที่ควรทำวันนี้', alt: 'หน้าแรกของแอป มีนาฬิกานับถอยหลังสอบกลางภาคและข้อแนะนำว่าวันนี้ควรทำอะไรต่อ' },
      { key: 'exam', title: 'จำลองสนามสอบ', body: 'เลือกวิชา จำนวนข้อ และเวลาต่อข้อ แล้วทำเหมือนนั่งสอบจริง', alt: 'โจทย์หนึ่งข้อในโหมดสอบจับเวลา ด้านบนมีนาฬิกาและเลขข้อ' },
      { key: 'results', title: 'ผลสอบ', body: 'ดูว่าพลาดหัวข้อไหน แล้วทำข้อที่ผิดซ้ำได้เลย', alt: 'หน้าผลสอบหลังทำจบหนึ่งชุด มีคะแนนและเฉลย' },
      { key: 'wiki', title: 'VetWiki', body: (topics, subjects) => `โน้ต ${topics} หัวข้อ ใน ${subjects} วิชา ทุกย่อหน้าบอกว่ามาจากไหน`, alt: 'หน้า VetWiki ชั้นหนังสือโน้ตสรุป แยกเล่มตามวิชา' },
      { key: 'progress', title: 'ความคืบหน้า', body: 'ความแม่นยำ วันต่อเนื่อง และเหรียญ อยู่ในหน้าเดียว', alt: 'หน้าความคืบหน้า มีจำนวนข้อที่ทำ ความแม่นยำ และวันต่อเนื่อง' },
    ],
    insideLabel: 'ภาพหน้าจอจากแอป',
    more: [
      { key: 'videos', icon: 'video', title: 'สรุปคลิปเลกเชอร์', body: 'อ่านสรุปก่อน แล้วกระโดดไปช่วงที่ต้องการ' },
      { key: 'library', icon: 'files', title: 'สไลด์และชีต', body: 'เปิดในแอป ขีดเขียนและไฮไลต์ได้เอง' },
      { key: 'groups', icon: 'users', title: 'ติวกับเพื่อน', body: 'แข่งทำชุดเดียวกัน ดูว่าใครต้องทวนหัวข้อไหนอีก' },
    ],

    subjHead: (n) => ['', ` ข้อ ใน ${n} วิชา`],
    subjSub: 'เลือกวิชาแล้วเริ่มได้เลย ตัวเลขบนการ์ดคือจำนวนข้อที่เปิดทำได้วันนี้',
    subjAll: 'ทุกปี', subjYear: (y) => `ปี ${y}`,
    subjSearch: 'ค้นหาวิชา', subjSearchTry: (name) => `ค้นหา: ${name}`, subjEmpty: 'ไม่พบวิชาที่ค้นหา',
    subjMore: (n) => `ดูทั้งหมด ${n} วิชา`, subjLess: 'ย่อรายการ',
    subjNames: { vca: 'โจทย์ฝึก VCA' },
    qWord: 'ข้อ', startPractice: 'เริ่มฝึก',

    ctaPre: 'ครั้งแรกที่เจอโจทย์แบบนี้\nไม่ควรเป็นตอนอยู่ใน', ctaEm: 'ห้องสอบ', ctaPost: '',
    cta1: 'เริ่มฝึกเลย', cta2: 'ดูรายวิชา',
    footTagline: 'ทำโดยนิสิตสัตวแพทย์จุฬา',
    footIndependent: 'VetMock เป็นเครื่องมือฝึกอิสระ ไม่ได้สังกัดคณะ มหาวิทยาลัย หรือหน่วยงานจัดสอบใด ๆ โจทย์ในแอปเป็นโจทย์ฝึก ไม่ใช่ข้อสอบฉบับทางการ',
    footRelease: (v, date) => `เวอร์ชัน ${v} อัปเดต ${date}`,
    footCredits: 'ที่มาของภาพและโมเดล',
    footLinks: [{ label: 'รายวิชา', href: '#subjects' }, { label: 'Panic Mode', href: '#panic' }, { label: 'แล็บ', href: '#lab' }],
    footPrivacy: 'ความเป็นส่วนตัว', footTerms: 'ข้อตกลงการใช้งาน',
    copyright: '© 2026 VetMock',

    cdUnits: ['วัน', 'ชม.', 'นาที', 'วินาที'], cdDuring: 'กำลัง',
    cdTerm: { midterm: 'สอบกลางภาค', final: 'สอบปลายภาค' },
    cdLine: 'ทุกชั้นปีสอบสัปดาห์เดียวกัน เข้าแอปแล้วเลือกปีของคุณ จะเห็นตารางวิชาของตัวเอง',
    cdPanicLine: 'เลือกปีของคุณในแอป แล้ว Panic Mode จะรู้เองว่าวิชาถัดไปของคุณคืออะไร',
    cdDuringLine: 'สัปดาห์สอบกำลังดำเนินอยู่ นับถอยหลังถึงวันสุดท้าย',

    ckHead: 'ให้เราจำที่ที่คุณค้างไว้ได้ไหม?',
    ckBody: 'VetMock ใช้คุกกี้ที่จำเป็นเพื่อให้ระบบทำงานและจำบริบทการเรียนของคุณ ส่วนคุกกี้เสริมช่วยให้เราปรับปรุงประสบการณ์การเรียนให้ดีขึ้น',
    ckAccept: 'โอเคเลย', ckEssential: 'เฉพาะที่จำเป็น', ckPrefs: 'เลือกเอง', ckSave: 'บันทึกการตั้งค่า', ckAlways: 'เปิดตลอด',
    ckEssentialT: 'จำเป็น', ckEssentialD: 'การเข้าสู่ระบบ ความปลอดภัย และการจำบริบทการเรียนของคุณ',
    ckAnalyticsT: 'วิเคราะห์การใช้งาน', ckAnalyticsD: 'ช่วยให้เราเห็นว่าฟีเจอร์ไหนช่วยการเรียนได้จริง',
    ckPersonalT: 'ปรับแต่งเฉพาะคุณ', ckPersonalD: 'จำปี เทอม ช่วงสอบ และการตั้งค่าหน้าจอของคุณ',
    lgHead: 'กลับมาต่อจากที่ค้างไว้', lgBody: 'เข้าสู่ระบบเพื่อให้การเรียนของคุณตามไปทุกเครื่อง',
    lgPerksHead: 'เข้าสู่ระบบแล้วได้อะไร',
    lgPerks: ['ประวัติการทำ ข้อที่บันทึก และการ์ดทบทวน ตามไปทุกเครื่อง', 'ไม่มีบัญชีก็ใช้ได้ทุกอย่าง ข้อมูลจะอยู่ในเครื่องนี้', 'เราเก็บข้อมูลการเรียนของคุณ ไม่เก็บข้อมูลผู้ป่วย'],
    lgGoogle: 'เข้าสู่ระบบด้วย Google', lgGuest: 'ใช้งานในโหมดผู้เยี่ยมชม', lgPassword: 'เข้าสู่ระบบด้วยรหัสผ่าน', lgEmailLabel: 'อีเมล',
    lgSend: 'ส่งลิงก์เข้าสู่ระบบให้ฉัน', lgSending: 'กำลังส่ง…', lgOr: 'หรือ',
    lgSentHead: 'เช็กอีเมลของคุณ', lgSentBody: 'เราส่งลิงก์เข้าสู่ระบบไปที่', lgSentHint: 'เปิดลิงก์บนเครื่องนี้เพื่อไปต่อ',
    lgSentTip: 'ลิงก์จะพาเข้าสู่ระบบเลย ไม่ต้องกรอกรหัส ลิงก์มีอายุจำกัด ใช้ให้เร็วนะ',
    lgResend: 'ส่งลิงก์ใหม่', lgBack: 'ใช้อีเมลอื่น',
    lgIndependent: 'แพลตฟอร์มอิสระ ไม่ใช่การเข้าสู่ระบบทางการของมหาวิทยาลัย',
    lgTermsPre: 'เมื่อใช้งานต่อ ถือว่ายอมรับ', lgTerms: 'ข้อตกลงการใช้งาน', lgTermsMid: ' และ', lgPrivacy: 'นโยบายความเป็นส่วนตัว', lgTermsPost: '',
    lgClose: 'ปิดหน้าต่างเข้าสู่ระบบ',
    lgErrEmail: 'กรอกอีเมลให้ถูกต้อง', lgErrRate: 'ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่',
    lgErrNoUser: 'ยังไม่มีบัญชีสำหรับอีเมลนี้ ใช้ "เข้าสู่ระบบด้วยรหัสผ่าน" เพื่อสมัคร', lgErrGeneric: 'ส่งลิงก์ไม่สำเร็จ ลองอีกครั้ง',
    inAppHead: (app) => `ตอนนี้เปิดอยู่ในแอป ${app}`,
    inAppBody: 'Google มักไม่ให้เข้าสู่ระบบในเบราว์เซอร์ของแอป เปิดหน้านี้ใน Safari หรือ Chrome เพื่อใช้ปุ่ม Google หรือใช้ลิงก์ทางอีเมลด้านล่างแทนได้',
    inAppOpen: 'เปิดในเบราว์เซอร์',
    inAppSteps: 'กดปุ่มเมนู (⋯ หรือ ⋮) ที่มุมจอ แล้วเลือกเปิดในเบราว์เซอร์',
  },
};

// While the Chula wall is on (LandingView chulaOnly), these replace the lines
// that promise use without an account.
export const CHULA_ONLY = {
  en: {
    heroFree: 'Free. Sign in with your Chula email to start.',
    lgPerks: ['Your history, saved questions and review cards follow you to every device.', 'Free with a Chula email, for students and staff.', 'We keep your study data, never patient records.'],
  },
  th: {
    heroFree: 'ฟรี เข้าด้วยอีเมลจุฬาแล้วเริ่มได้เลย',
    lgPerks: ['ประวัติการทำ ข้อที่บันทึก และการ์ดทบทวน ตามไปทุกเครื่อง', 'ใช้ฟรีด้วยอีเมลจุฬา ทั้งนิสิตและบุคลากร', 'เราเก็บข้อมูลการเรียนของคุณ ไม่เก็บข้อมูลผู้ป่วย'],
  },
};

// Bank item 105304 (questions-y5-equine-2026.js), written from the Equine
// Medicine lecture slides, page 8. Every Thai string here is cut from that
// item as it stands in the bank; tests/unit/landing-real-content.test.mjs
// fails the build if one drifts. `wrong` maps each wrong option to the line
// the bank's explanation gives it; `note` is the bank's own note on why
// another source says 2-3 days.
export const HERO_QUESTION = {
  id: 105304,
  subject: 'equine-medicine',
  year: 5,
  page: 8,
  tag: 'Equine Medicine',
  q: 'เมื่อเปลี่ยนชนิดอาหารหยาบ ประชากรจุลชีพในทางเดินอาหารม้าต้องใช้เวลาปรับตัวประมาณเท่าใด',
  options: ['2-3 ชั่วโมง', '2-3 สัปดาห์', '2-3 วัน', '2-3 เดือน'],
  answer: 1,
  why: 'microbial population ใช้เวลา 2-3 สัปดาห์ในการปรับตัวกับอาหารชนิดใหม่ แม้จะเป็นหญ้าคนละล็อตก็ตาม จึงเป็นเหตุผลที่การเปลี่ยนอาหารต้องค่อยเป็นค่อยไป และเป็นที่มาของวิธีปล่อยแปลงที่ให้ไล่เพิ่มวันละ 15 นาทีจนครบ 20 วัน',
  wrong: {
    0: 'เป็นระดับเวลาของการผ่านของอาหาร ไม่ใช่การเปลี่ยนประชากรจุลชีพ',
    2: 'สั้นกว่าเกณฑ์ที่ใช้ ดูหมายเหตุด้านล่าง',
    3: 'ยาวเกินเกณฑ์ที่ใช้จริง',
  },
  noteLead: 'ตัวเลขทั้งสองมาจากการวัดคนละอย่าง',
  note: 'ตัวเลขทั้งสองมาจากการวัดคนละอย่าง งานที่เปลี่ยนจากหญ้าแห้งไปแปลงหญ้าสด ซึ่งเป็นหยาบไปหยาบแบบเดียวกัน พบว่ากลุ่มแบคทีเรียเข้าที่ภายในราว 4 วันแล้วนิ่งยาวถึงวันที่ 21 และผู้วิจัยเองระบุว่าเร็วกว่าที่เคยรายงานไว้ ส่วนงานที่เปลี่ยนจากหยาบไปอาหารข้นแบบกะทันหันพบว่าชุมชนจุลชีพถูกรบกวนชัดภายใน 2 วัน แต่กว่าจะกลับสู่ระดับเดิมใช้เวลา 3-4 สัปดาห์ เกณฑ์ 2-3 สัปดาห์จึงเป็นค่าที่เผื่อกรณีหนักไว้แล้ว',
  tip: 'ค่ามาตรฐานที่ใช้อยู่ในระดับสัปดาห์ ส่วนเวลาจริงขึ้นกับว่าเปลี่ยนจากอะไรไปเป็นอะไร',
};
