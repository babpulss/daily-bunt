export const SUPPORTED_LANGS = ['ko', 'en'];
export const DEFAULT_LANG = 'ko';
export const STORAGE_KEY = 'daily-bunt:lang';

const isObject = (value) => value && typeof value === 'object';

export function normalizeLang(value) {
  if (typeof value !== 'string') return DEFAULT_LANG;
  const lower = value.toLowerCase();
  if (lower === 'ko' || lower.startsWith('ko-')) return 'ko';
  if (lower === 'en' || lower.startsWith('en-')) return 'en';
  return DEFAULT_LANG;
}

export function resolveLang({ search = '', storedLang = null, browserLanguages = [] } = {}) {
  const urlLang = new URLSearchParams(search).get('lang');
  if (urlLang === 'ko' || urlLang === 'en') return urlLang;
  if (storedLang === 'ko' || storedLang === 'en') return storedLang;
  for (const lang of browserLanguages) {
    const normalized = normalizeLang(lang);
    if (normalized !== DEFAULT_LANG || String(lang).toLowerCase().startsWith('ko')) {
      return normalized;
    }
  }
  return DEFAULT_LANG;
}

export function readStoredLang(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    return target?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function writeStoredLang(lang, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(STORAGE_KEY, normalizeLang(lang));
  } catch {
    // Persistence is optional. The visible language switch still succeeds.
  }
}

export const MESSAGES = {
  ko: {
    meta: {
      title: '상번제 — 하루 두 번 기도 알람',
      description: '구약의 상번제를 따라 하루 두 번 기도 시간을 알려드립니다.',
    },
    app: { title: '상번제' },
    lang: { label: '언어 선택', ko: '한국어', en: 'English' },
    menu: { open: '메뉴 열기' },
    nav: { home: '홈', about: '상번제란?', install: '설치 안내', options: '옵션' },
    home: {
      verse: '한 어린 양은 아침에 드리고 한 어린 양은 저녁 때에 드릴지며',
      verseCite: '출애굽기 29:39',
      prayerTime: '기도 시간',
      notificationState: '알림 상태',
      checking: '확인 중…',
      subscribe: '알림 받기',
      install: '상번제 앱 설치',
      installWithChrome: 'Chrome에서 설치',
      iosTitle: '아이폰은 먼저 홈 화면에 추가해야 알림을 받을 수 있어요.',
      iosStep1: '사파리 하단의 공유 버튼 (□↑) 탭',
      iosStep2: '"홈 화면에 추가" 선택',
      iosStep3: '홈 화면에 생긴 상번제 앱을 열고 "알림 받기" 탭',
    },
    status: {
      summer: '하절기',
      winter: '동절기',
      connectedFail: '연결 실패',
      homeScreenRequired: '홈 화면 추가 필요',
      unsupported: '이 브라우저는 알림 미지원',
      on: '켜짐',
      off: '꺼짐',
      turnOn: '알림 켜기',
      turnOff: '알림 끄기',
      permissionBlocked: '알림이 차단되어 있어요. 브라우저 설정에서 허용해 주세요.',
      subscribed: '알림이 켜졌어요. 기도 시간에 만나요.',
      subscribeFailed: '등록에 실패했어요. 잠시 후 다시 시도해 주세요.',
      failedPrefix: '실패: ',
      unsubscribed: '알림을 껐어요',
    },
    about: { title: '상번제란?' },
    install: {
      title: '설치 안내',
      iosHeading: '아이폰 (iOS 16.4 이상)',
      ios1: '사파리로 이 페이지를 엽니다. 카카오톡 안에서 열렸다면 우측 하단 메뉴에서 "Safari로 열기"를 먼저 눌러 주세요.',
      ios2: '하단 가운데 공유 버튼 (□↑)을 탭합니다.',
      ios3: '아래로 내려 "홈 화면에 추가"를 선택합니다.',
      ios4: '홈 화면에 생긴 상번제 앱을 열고 "알림 받기"를 탭한 뒤 허용해 주세요.',
      androidHeading: '안드로이드 (크롬)',
      android1: '크롬으로 이 페이지를 엽니다. 카카오톡 안에서 열렸다면 우측 상단 메뉴에서 "다른 브라우저로 열기"를 먼저 눌러 주세요.',
      android2: '"알림 받기"를 탭하고 허용해 주세요.',
      android3: '(선택) 메뉴 ⋮ → "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있어요.',
    },
    options: {
      title: '옵션',
      currentTimes: '현재 절기 알람:',
      seasonAdmin: '절기(하절기/동절기) 전환은 관리자가 변경합니다. 알람 시간은 자동으로 바뀌어요.',
    },
    footer: '매일 두 번, 하나님 앞에 — 출애굽기 29:38-42',
  },
  en: {
    meta: {
      title: 'Daily Burnt Offering — Prayer Reminder',
      description: 'A twice-daily prayer reminder following the biblical rhythm of the daily burnt offering.',
    },
    app: { title: 'Daily Burnt Offering' },
    lang: { label: 'Language', ko: '한국어', en: 'English' },
    menu: { open: 'Open menu' },
    nav: {
      home: 'Home',
      about: 'What is the Daily Burnt Offering?',
      install: 'Install',
      options: 'Options',
    },
    home: {
      verse: 'The one lamb thou shalt offer in the morning; and the other lamb thou shalt offer at even',
      verseCite: 'Exodus 29:39 (KJV)',
      prayerTime: 'Prayer Time',
      notificationState: 'Notifications',
      checking: 'Checking…',
      subscribe: 'Enable Notifications',
      install: 'Install App',
      installWithChrome: 'Install with Chrome',
      iosTitle: 'On iPhone, add this app to the Home Screen before enabling notifications.',
      iosStep1: 'Tap the Share button (□↑) at the bottom of Safari.',
      iosStep2: 'Choose "Add to Home Screen".',
      iosStep3: 'Open the Daily Burnt Offering app from the Home Screen and tap "Enable Notifications".',
    },
    status: {
      summer: 'Summer',
      winter: 'Winter',
      connectedFail: 'Connection failed',
      homeScreenRequired: 'Add to Home Screen first',
      unsupported: 'Notifications are not supported in this browser',
      on: 'On',
      off: 'Off',
      turnOn: 'Turn Notifications On',
      turnOff: 'Turn Notifications Off',
      permissionBlocked: 'Notifications are blocked. Allow them in your browser settings.',
      subscribed: 'Notifications are on. See you at prayer time.',
      subscribeFailed: 'Registration failed. Try again in a moment.',
      failedPrefix: 'Failed: ',
      unsubscribed: 'Notifications are off',
    },
    about: { title: 'What is the Daily Burnt Offering?' },
    install: {
      title: 'Install',
      iosHeading: 'iPhone (iOS 16.4 or newer)',
      ios1: 'Open this page in Safari. If it opened inside KakaoTalk, first use the menu to open it in Safari.',
      ios2: 'Tap the Share button (□↑) at the bottom.',
      ios3: 'Scroll down and choose "Add to Home Screen".',
      ios4: 'Open the Daily Burnt Offering app from the Home Screen, tap "Enable Notifications", and allow notifications.',
      androidHeading: 'Android (Chrome)',
      android1: 'Open this page in Chrome. If it opened inside KakaoTalk, use the menu to open it in another browser.',
      android2: 'Tap "Enable Notifications" and allow notifications.',
      android3: 'Optional: use menu ⋮ → "Add to Home Screen" to use it like an app.',
    },
    options: {
      title: 'Options',
      currentTimes: 'Current season alarms:',
      seasonAdmin: 'The administrator changes the summer/winter season. Alarm times update automatically.',
    },
    footer: 'Twice each day, before God — Exodus 29:38-42',
  },
};

export const ABOUT_SECTIONS = {
  ko: [
    { type: 'p', html: '상번제(常燔祭)는 "항상 드리는 번제"라는 뜻으로, 구약에서 이스라엘이 <strong>매일 아침과 저녁 두 번</strong> 하나님께 드리던 제사입니다.' },
    { type: 'quote', text: '네가 단 위에 드릴 것은 이러하니라 매일 일년 된 어린 양 두 마리니 한 어린 양은 아침에 드리고 한 어린 양은 저녁 때에 드릴지며 … 이는 너희가 대대로 여호와 앞 회막문에서 늘 드릴 번제라 내가 거기서 너희와 만나고 네게 말하리라', cite: '출애굽기 29:38-39, 42 (개역한글)' },
    { type: 'quote', text: '일년되고 흠 없는 수양을 매일 둘씩 상번제로 드리되 한 어린 양은 아침에 드리고 한 어린 양은 해 질 때에 드릴 것이요 … 이는 시내산에서 정한 상번제로서 여호와께 드리는 향기로운 화제며', cite: '민수기 28:3-4, 6 (개역한글)' },
    { type: 'figure', src: '/art/rubens-sacrifice.jpg', alt: '제단 앞에서 제사를 드리는 제사장들', caption: '〈구약의 제사〉 — 페테르 파울 루벤스, 1626년경', width: 760, height: 610 },
    { type: 'p', html: '제사가 그치고 성전이 사라진 뒤에도 이 리듬은 사라지지 않았습니다. 시편 기자는 기도가 곧 제사라고 노래합니다.' },
    { type: 'quote', text: '나의 기도가 주의 앞에 분향함과 같이 되며 나의 손드는 것이 저녁 제사같이 되게 하소서', cite: '시편 141:2 (개역한글)' },
    { type: 'p', html: '엘리야도 갈멜산에서 바알과 아세라 선지자들과 맞설 때, 저녁 소제 드릴 때에 하나님께 기도했습니다. 하나님은 불로 응답하셔서 여호와만 참 하나님이심을 드러내셨습니다.' },
    { type: 'quote', text: '저녁 소제 드릴 때에 이르러 선지자 엘리야가 나아가서 말하되 ... 여호와여 내게 응답하옵소서 내게 응답하옵소서 ... 이에 여호와의 불이 내려서 번제물과 나무와 돌과 흙을 태우고 또 도랑의 물을 핥은지라', cite: '열왕기상 18:36-38 (개역한글)' },
    { type: 'figure', src: '/art/elijah-carmel.jpg', alt: '갈멜산 제단에 불이 내려오는 가운데 엘리야와 바알 선지자들이 선 모습', caption: '〈바알 제사장들 앞에서 드린 엘리야의 제사〉 — 도메니코 페티, 17세기', width: 760, height: 580 },
    { type: 'p', html: '바벨론 포로기, 성전도 제사도 멀어진 땅에서도 다니엘은 예루살렘을 향한 창을 열고 정한 시간에 무릎 꿇고 기도했습니다.' },
    { type: 'quote', text: '다니엘이 이 조서에 어인이 찍힌 것을 알고도 자기 집에 돌아가서는 그 방의 예루살렘으로 향하여 열린 창에서 전에 행하던 대로 하루 세 번씩 무릎을 꿇고 기도하며 그 하나님께 감사하였더라', cite: '다니엘 6:10 (개역한글)' },
    { type: 'p', html: '또 한 번은 저녁 제사를 드릴 때 즈음, 기도하는 그에게 천사 가브리엘이 날아와 장차 올 일을 일러 주었습니다. 저녁 상번제의 시간이 곧 기도의 시간이었습니다.' },
    { type: 'quote', text: '곧 내가 말하여 기도할 때에 이전 이상 중에 본 그 사람 가브리엘이 빨리 날아서 저녁 제사를 드릴 때 즈음에 내게 이르더니', cite: '다니엘 9:21 (개역한글)' },
    { type: 'figure', src: '/art/daniel-prayer.jpg', alt: '골방에서 무릎 꿇고 기도하는 다니엘', caption: '〈다니엘의 기도〉 — 에드워드 포인터, 1865', width: 760, height: 836 },
    { type: 'p', html: '그리고 상번제의 시간은 십자가에서 가장 깊은 뜻을 드러냅니다. 예수님은 제삼시, 곧 오전 9시 무렵 십자가에 못박히셨고, 제구시, 곧 오후 3시 무렵 큰 소리를 지르시고 운명하셨습니다. 매일 아침과 저녁 드리던 어린양은 장차 오실 그리스도를 가리키고 있었고, 예수님은 우리를 위해 친히 희생제물이 되심으로 그 실체를 이루셨습니다.' },
    { type: 'quote', html: '때가 <strong>제 삼시</strong>가 되어 십자가에 못 박으니라', cite: '마가복음 15:25 (개역한글)' },
    { type: 'quote', html: "제 육시가 되매 온 땅에 어두움이 임하여 <strong>제 구시</strong>까지 계속하더니 <strong>제 구시</strong>에 예수께서 크게 소리지르시되 `엘리 엘리 라마 사박다니 !' 하시니 이를 번역하면 [나의 하나님 나의 하나님 어찌하여 나를 버리셨나이까 ?] 하는 뜻이라 곁에 섰던 자 중 어떤 이들이 듣고 가로되 `보라 엘리야를 부른다' 하고 한사람이 달려가서 해융에 신포도주를 머금게 하여 갈대에 꿰어 마시우고 가로되 `가만 두어라 엘리야가 와서 저를 내려 주나 보자' 하더라 예수께서 큰 소리를 지르시고 운명하시다", cite: '마가복음 15:33-37 (개역한글)' },
    { type: 'figure', src: '/art/crucifixion.jpg', alt: '십자가에 못박히신 예수님', caption: '〈십자가에 못박히신 그리스도〉 — 디에고 벨라스케스, 1632년경', width: 760, height: 1134 },
    { type: 'p', html: '그래서 신약의 기도 시간은 단순한 습관이 아닙니다. 우리는 사람의 공로가 아니라, 우리를 위해 희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다.' },
    { type: 'p', html: '신약 시대의 성도들에게도 상번제의 제삼시와 제구시의 뜻은 이어졌습니다. 오순절에는 약속하신 성령의 축복이 제삼시 무렵에 내려졌고,' },
    { type: 'quote', html: '오순절날이 이미 이르매 저희가 다 같이 한곳에 모였더니 … 때가 <strong>제 삼시</strong>니 너희 생각과 같이 이 사람들이 취한 것이 아니라', cite: '사도행전 2:1-15 (개역한글)' },
    { type: 'p', html: '베드로와 요한은 오후 기도 시간에 성전으로 올라갔습니다.' },
    { type: 'quote', html: '<strong>제 구시</strong> 기도 시간에 베드로와 요한이 성전에 올라갈새', cite: '사도행전 3:1 (개역한글)' },
    { type: 'figure', src: '/art/raphael-lame-man.jpg', alt: '성전 기둥 사이에서 앉은뱅이를 고치는 베드로와 요한', caption: '〈앉은뱅이를 고치는 베드로와 요한〉 — 라파엘로, 1515년경', width: 760, height: 489 },
    { type: 'p', html: '같은 오후 기도 시간(제구시), 가이사랴의 이방인 백부장 고넬료도 자기 집에서 기도하다가 환상 중에 하나님의 사자를 만났습니다. 이 일을 통해 베드로가 고넬료의 집에 가 복음을 전했고, 이방인에게도 복음이 전파되며 성령의 축복이 임했습니다.' },
    { type: 'quote', html: '하루는 <strong>제 구시</strong>쯤 되어 환상 중에 밝히 보매 하나님의 사자가 들어와 가로되 고넬료야 하니', cite: '사도행전 10:3 (개역한글)' },
    { type: 'figure', src: '/art/cornelius.jpg', alt: '기도 중 천사를 만나 무릎 꿇은 백부장 고넬료', caption: '〈고넬료의 환상〉 — 헤르브란트 판 덴 에이크하우트, 1664', width: 760, height: 574 },
    { type: 'p', html: '<strong>그러나 다니엘이 본 미래에는, 매일 드리는 제사가 사라지는 장면도 있었습니다.</strong>' },
    { type: 'quote', html: '그에게 <strong>매일 드리는 제사를 제하여 버렸고</strong>', cite: '다니엘 8:11 (개역한글, 발췌)' },
    { type: 'p', html: '다니엘은 그 제사가 제거되고 성소와 백성이 짓밟히는 일이 언제까지 이어질지 묻는 말도 들었습니다(다니엘 8:13). 또 다른 환상에서는 하나님을 대적하는 자가 하나님의 때와 법을 바꾸려 한다는 예언을 받았습니다.' },
    { type: 'quote', html: '그가 장차 말로 지극히 높으신 자를 대적하며 … 그가 또 <strong>때와 법을 변개코자</strong> 할 것이며', cite: '다니엘 7:25 (개역한글, 발췌)' },
    { type: 'p', html: '이 두 예언을 새 언약의 상번제와 연결해 읽으면, 초대교회가 지키던 기도의 시간이 후대에 훼손되는 일에 대한 경고로 이해할 수 있습니다. <strong>그렇기에 오늘 우리가 드리는 기도는, 그 시간을 잃지 않고 지키는 믿음의 응답입니다.</strong>' },
    { type: 'p', html: '그래서 우리도 하나님께서 예비하신 기도 시간의 뜻을 따라, <strong>하루 두 번</strong> 하던 일을 멈추고 하나님 앞에 나아갑니다.' },
    { type: 'hint', text: '기도 시간 — 하절기: 오전 9시 · 오후 3시 / 동절기: 오전 10시 · 오후 2시 30분' },
  ],
  en: [
    { type: 'p', html: 'The daily burnt offering was the regular sacrifice Israel offered to God <strong>morning and evening</strong> under the Old Testament.' },
    { type: 'quote', text: 'Now this is that which thou shalt offer upon the altar; two lambs of the first year day by day continually. The one lamb thou shalt offer in the morning; and the other lamb thou shalt offer at even ... This shall be a continual burnt offering throughout your generations at the door of the tabernacle of the congregation before the LORD.', cite: 'Exodus 29:38-39, 42 (KJV)' },
    { type: 'quote', text: 'And thou shalt say unto them, This is the offering made by fire which ye shall offer unto the LORD; two lambs of the first year without spot day by day, for a continual burnt offering. The one lamb shalt thou offer in the morning, and the other lamb shalt thou offer at even ... It is a continual burnt offering, which was ordained in mount Sinai for a sweet savour, a sacrifice made by fire unto the LORD.', cite: 'Numbers 28:3-4, 6 (KJV)' },
    { type: 'figure', src: '/art/rubens-sacrifice.jpg', alt: 'Priests offering sacrifice before the altar', caption: 'Old Testament Sacrifice — Peter Paul Rubens, c. 1626', width: 760, height: 610 },
    { type: 'p', html: 'Even when sacrifice stopped and the temple was far away, this rhythm did not disappear. The psalmist spoke of prayer in the language of sacrifice.' },
    { type: 'quote', text: 'Let my prayer be set forth before thee as incense; and the lifting up of my hands as the evening sacrifice.', cite: 'Psalm 141:2 (KJV)' },
    { type: 'p', html: 'Elijah also prayed at the time of the evening sacrifice on Mount Carmel, when he stood against the prophets of Baal and Asherah. God answered by fire and showed that the LORD alone is God.' },
    { type: 'quote', text: 'And it came to pass at the time of the offering of the evening sacrifice, that Elijah the prophet came near, and said ... Hear me, O LORD, hear me ... Then the fire of the LORD fell, and consumed the burnt sacrifice, and the wood, and the stones, and the dust, and licked up the water that was in the trench.', cite: '1 Kings 18:36-38 (KJV)' },
    { type: 'figure', src: '/art/elijah-carmel.jpg', alt: 'Elijah standing on Mount Carmel as fire descends on the altar before the prophets of Baal', caption: 'The Sacrifice of Elijah Before the Priests of Baal — Domenico Fetti, 17th century', width: 760, height: 580 },
    { type: 'p', html: 'In exile, far from the temple and its offerings, Daniel opened his window toward Jerusalem and prayed at set times.' },
    { type: 'quote', text: 'Now when Daniel knew that the writing was signed, he went into his house; and his windows being open in his chamber toward Jerusalem, he kneeled upon his knees three times a day, and prayed, and gave thanks before his God.', cite: 'Daniel 6:10 (KJV)' },
    { type: 'p', html: 'At another time, while Daniel was praying around the time of the evening offering, Gabriel came to him and spoke of things to come. The evening offering had become a time of prayer.' },
    { type: 'quote', text: 'Yea, whiles I was speaking in prayer, even the man Gabriel ... touched me about the time of the evening oblation.', cite: 'Daniel 9:21 (KJV)' },
    { type: 'figure', src: '/art/daniel-prayer.jpg', alt: 'Daniel kneeling in prayer in his room', caption: 'The Prayer of Daniel — Edward Poynter, 1865', width: 760, height: 836 },
    { type: 'p', html: 'The hours of the daily offering reveal their deepest meaning at the cross. Jesus was crucified at the third hour, around 9:00 AM, and at the ninth hour, around 3:00 PM, he cried with a loud voice and died. The lambs offered morning and evening pointed forward to Christ, the true sacrifice, who fulfilled that reality by offering himself for us.' },
    { type: 'quote', html: 'And it was the <strong>third hour</strong>, and they crucified him.', cite: 'Mark 15:25 (KJV)' },
    { type: 'quote', html: 'And when the sixth hour was come, there was darkness over the whole land until the <strong>ninth hour</strong>. And at the <strong>ninth hour</strong> Jesus cried with a loud voice, saying, Eloi, Eloi, lama sabachthani? which is, being interpreted, My God, my God, why hast thou forsaken me? ... And Jesus cried with a loud voice, and gave up the ghost.', cite: 'Mark 15:33-37 (KJV)' },
    { type: 'figure', src: '/art/crucifixion.jpg', alt: 'Jesus Christ crucified on the cross', caption: 'Christ Crucified — Diego Velazquez, c. 1632', width: 760, height: 1134 },
    { type: 'p', html: 'So fixed-time prayer in the New Testament is not mere habit. We come before God not by human merit, but by relying on Christ, who became the sacrifice for us.' },
    { type: 'p', html: 'New Testament examples also align with this <strong>third-hour and ninth-hour</strong> rhythm. On Pentecost, the promised Holy Spirit was poured out around the third hour.' },
    { type: 'quote', html: 'For these are not drunken, as ye suppose, seeing it is but the <strong>third hour</strong> of the day.', cite: 'Acts 2:1-15 (KJV)' },
    { type: 'p', html: 'Peter and John went up to the temple at the ninth-hour prayer time.' },
    { type: 'quote', html: 'Now Peter and John went up together into the temple at the hour of prayer, being the <strong>ninth hour</strong>.', cite: 'Acts 3:1 (KJV)' },
    { type: 'figure', src: '/art/raphael-lame-man.jpg', alt: 'Peter and John healing the lame man between temple columns', caption: 'The Healing of the Lame Man — Raphael, c. 1515', width: 760, height: 489 },
    { type: 'p', html: 'At the same afternoon prayer time, the ninth hour, Cornelius the centurion was praying in his house when an angel of God came to him in a vision. Through this, Peter came to Cornelius&apos;s house to preach, and the gospel also went to the Gentiles as the Holy Spirit was poured out on them.' },
    { type: 'quote', html: 'He saw in a vision evidently about the <strong>ninth hour</strong> of the day an angel of God coming in to him, and saying unto him, Cornelius.', cite: 'Acts 10:3 (KJV)' },
    { type: 'figure', src: '/art/cornelius.jpg', alt: 'Cornelius kneeling as an angel appears during prayer', caption: 'The Vision of Cornelius — Gerbrand van den Eeckhout, 1664', width: 760, height: 574 },
    { type: 'p', html: '<strong>Yet in the future Daniel saw, the daily sacrifice was taken away.</strong>' },
    { type: 'quote', html: 'and by him <strong>the daily sacrifice was taken away</strong>', cite: 'Daniel 8:11 (KJV, excerpt)' },
    { type: 'p', html: 'Daniel also heard a question about how long the removal of the sacrifice and the trampling of the sanctuary and God&apos;s people would continue (Daniel 8:13). In another vision, he received a prophecy that one who opposed God would seek to change His times and laws.' },
    { type: 'quote', html: 'And he shall speak great words against the most High ... and think to <strong>change times and laws</strong>', cite: 'Daniel 7:25 (KJV, excerpt)' },
    { type: 'p', html: 'Read together in light of the new covenant daily offering, these prophecies can be understood as a warning that the prayer times kept by the early church would later be undermined. <strong>Our prayer today is a response of faith: we keep these times so they are not lost.</strong>' },
    { type: 'p', html: 'So we also follow the meaning of the prayer times God prepared, pausing what we are doing <strong>twice each day</strong> and coming before God.' },
    { type: 'hint', text: 'Prayer times — Summer: 9:00 AM · 3:00 PM / Winter: 10:00 AM · 2:30 PM' },
  ],
};

export function t(lang, key) {
  const dict = MESSAGES[normalizeLang(lang)];
  return key.split('.').reduce((value, part) => (isObject(value) ? value[part] : undefined), dict) ?? '';
}

export function formatTime(lang, time) {
  const [hour, minute] = time.split(':').map(Number);
  const displayHour = hour % 12 || 12;
  if (normalizeLang(lang) === 'ko') {
    return `${hour < 12 ? '오전' : '오후'} ${displayHour}시${minute ? ` ${minute}분` : ''}`;
  }
  return `${displayHour}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatTimes(lang, times) {
  return times.map((time) => formatTime(lang, time)).join(' · ');
}

export function notificationDataForLang(lang) {
  return normalizeLang(lang) === 'en'
    ? { title: 'Daily Burnt Offering', body: '🙏 Time for daily prayer', lang: 'en' }
    : { title: '상번제', body: '🙏 상번제 기도 시간입니다', lang: 'ko' };
}

function createNode(doc, section) {
  if (section.type === 'p' || section.type === 'hint') {
    const p = doc.createElement('p');
    if (section.type === 'hint') p.className = 'hint';
    if (section.html) p.innerHTML = section.html;
    else p.textContent = section.text;
    return p;
  }
  if (section.type === 'quote') {
    const blockquote = doc.createElement('blockquote');
    const p = doc.createElement('p');
    const cite = doc.createElement('cite');
    if (section.html) p.innerHTML = section.html;
    else p.textContent = section.text;
    cite.textContent = section.cite;
    blockquote.append(p, cite);
    return blockquote;
  }
  if (section.type === 'figure') {
    const figure = doc.createElement('figure');
    const img = doc.createElement('img');
    const caption = doc.createElement('figcaption');
    figure.className = 'art';
    img.src = section.src;
    img.alt = section.alt;
    img.loading = 'lazy';
    img.width = section.width;
    img.height = section.height;
    caption.textContent = section.caption;
    figure.append(img, caption);
    return figure;
  }
  return doc.createTextNode('');
}

export function renderAbout(lang, doc = document) {
  const target = doc.getElementById('about-content');
  if (!target) return;
  target.replaceChildren(...ABOUT_SECTIONS[normalizeLang(lang)].map((section) => createNode(doc, section)));
}

export function applyLanguage(lang, doc = document) {
  const activeLang = normalizeLang(lang);
  doc.documentElement.lang = activeLang;
  doc.title = t(activeLang, 'meta.title');
  const metaDescription = doc.querySelector('meta[name="description"]');
  if (metaDescription) metaDescription.setAttribute('content', t(activeLang, 'meta.description'));
  for (const el of doc.querySelectorAll('[data-i18n]')) {
    el.textContent = t(activeLang, el.dataset.i18n);
  }
  for (const el of doc.querySelectorAll('[data-i18n-html]')) {
    el.innerHTML = t(activeLang, el.dataset.i18nHtml);
  }
  for (const el of doc.querySelectorAll('[data-i18n-aria-label]')) {
    el.setAttribute('aria-label', t(activeLang, el.dataset.i18nAriaLabel));
  }
  renderAbout(activeLang, doc);
}
