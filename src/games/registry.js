// Math Carnival game catalog

export const GAMES = [
  {
    id: 'classifier',
    title: '火眼分类师',
    tag: '4阶逻辑分类',
    emoji: '🔍',
    tint: 'linear-gradient(180deg, #dff4ff 0%, rgba(223,244,255,0) 100%)',
    rule: '给指定物品分类，能说出分类标准并准确分类即过关（含4阶难度：单维、多维/算式、双维矩阵、韦恩图交集与破案）。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <rect x="8" y="42" width="42" height="30" rx="8" fill="#74c0fc" stroke="#2d336b" stroke-width="3"/>
        <circle cx="24" cy="37" r="11" fill="#ff6b6b" stroke="#2d336b" stroke-width="2.5"/>
        <path d="M24 26 Q28 20 33 23" fill="none" stroke="#40c057" stroke-width="3" stroke-linecap="round"/>
        <path d="M32 42 Q40 22 46 36 Q40 43 32 42Z" fill="#ffd43b" stroke="#2d336b" stroke-width="2.5"/>
        <rect x="58" y="42" width="44" height="30" rx="8" fill="#ffa94d" stroke="#2d336b" stroke-width="3"/>
        <rect x="66" y="20" width="9" height="24" rx="3" fill="#4dabf7" stroke="#2d336b" stroke-width="2.5" transform="rotate(-10 70 32)"/>
        <rect x="81" y="18" width="9" height="26" rx="3" fill="#ffd43b" stroke="#2d336b" stroke-width="2.5" transform="rotate(8 85 30)"/>
        <circle cx="53" cy="18" r="9" fill="#fff" stroke="#2d336b" stroke-width="2.8"/>
        <line x1="60" y1="24" x2="67" y2="31" stroke="#c96a2b" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `,
  },
  {
    id: 'tower',
    title: '搭高建筑师',
    tag: '立体图形',
    emoji: '🏗️',
    tint: 'linear-gradient(180deg, #e6fcf5 0%, rgba(230,252,245,0) 100%)',
    rule: '用指定立体图形搭高，搭得又高又稳不倒即过关。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <rect x="8" y="64" width="94" height="12" rx="5" fill="#dfa868" stroke="#2d336b" stroke-width="3"/>
        <rect x="34" y="40" width="38" height="24" rx="4" fill="#4dabf7" stroke="#2d336b" stroke-width="2.8"/>
        <rect x="42" y="16" width="22" height="24" rx="6" fill="#ff6b6b" stroke="#2d336b" stroke-width="2.8"/>
        <ellipse cx="53" cy="16" rx="11" ry="4" fill="#ff8787" stroke="#2d336b" stroke-width="2.2"/>
        <rect x="14" y="48" width="16" height="16" rx="3" fill="#ffd43b" stroke="#2d336b" stroke-width="2.5"/>
        <circle cx="86" cy="54" r="10" fill="#69db7c" stroke="#2d336b" stroke-width="2.5"/>
      </svg>
    `,
  },
  {
    id: 'hanoi',
    title: '挑战汉诺塔',
    tag: '4~7层挑战',
    emoji: '🗼',
    tint: 'linear-gradient(180deg, #fff3bf 0%, rgba(255,243,191,0) 100%)',
    rule: '限时1分钟，4层汉诺塔从A柱移到C柱，每次只能移动一个圆盘，只能小盘压大盘（支持升级 5~7 层高难度挑战）。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <rect x="8" y="65" width="94" height="11" rx="5" fill="#e5b372" stroke="#2d336b" stroke-width="2.8"/>
        <rect x="24" y="20" width="8" height="45" rx="4" fill="#f3cfa0" stroke="#2d336b" stroke-width="2.3"/>
        <rect x="51" y="20" width="8" height="45" rx="4" fill="#f3cfa0" stroke="#2d336b" stroke-width="2.3"/>
        <rect x="78" y="20" width="8" height="45" rx="4" fill="#f3cfa0" stroke="#2d336b" stroke-width="2.3"/>
        <rect x="13" y="55" width="30" height="9" rx="4" fill="#4dabf7" stroke="#2d336b" stroke-width="2.2"/>
        <rect x="16" y="46" width="24" height="9" rx="4" fill="#51cf66" stroke="#2d336b" stroke-width="2.2"/>
        <rect x="19" y="37" width="18" height="9" rx="4" fill="#ffd43b" stroke="#2d336b" stroke-width="2.2"/>
        <rect x="75" y="14" width="14" height="8" rx="4" fill="#ff6b6b" stroke="#2d336b" stroke-width="2.2"/>
      </svg>
    `,
  },
  {
    id: 'math',
    title: '口算大闯关',
    tag: '快速口算',
    emoji: '🧮',
    tint: 'linear-gradient(180deg, #f3f0ff 0%, rgba(243,240,255,0) 100%)',
    rule: '抽取三张口算题卡，快速口答，全部答对即过关。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <rect x="8" y="20" width="34" height="44" rx="7" fill="#fff" stroke="#2d336b" stroke-width="2.6" transform="rotate(-10 25 42)"/>
        <text x="15" y="46" font-size="11" font-weight="900" fill="#2d336b" transform="rotate(-10 25 42)">3+2</text>
        <rect x="38" y="16" width="34" height="46" rx="7" fill="#fff9db" stroke="#2d336b" stroke-width="2.6"/>
        <text x="45" y="43" font-size="12" font-weight="900" fill="#2d336b">7-4</text>
        <rect x="68" y="20" width="34" height="44" rx="7" fill="#ebfbee" stroke="#2d336b" stroke-width="2.6" transform="rotate(10 85 42)"/>
        <text x="75" y="46" font-size="11" font-weight="900" fill="#2b8a3e" transform="rotate(10 85 42)">6+3</text>
      </svg>
    `,
  },
  {
    id: 'clock',
    title: '时间小达人',
    tag: '认识时间',
    emoji: '⏰',
    tint: 'linear-gradient(180deg, #e7f5ff 0%, rgba(231,245,255,0) 100%)',
    rule: '抽取三张时间卡片，拨出指定时间，答对三题即过关（支持整时半时、整刻钟、5分钟及精确到1分钟模式）。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <circle cx="55" cy="43" r="32" fill="#4dabf7" stroke="#2d336b" stroke-width="3"/>
        <circle cx="55" cy="43" r="24" fill="#fff" stroke="#2d336b" stroke-width="2"/>
        <line x1="55" y1="43" x2="55" y2="25" stroke="#2d336b" stroke-width="3" stroke-linecap="round"/>
        <line x1="55" y1="43" x2="68" y2="51" stroke="#ff6b6b" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="55" cy="43" r="3.5" fill="#2d336b"/>
        <rect x="4" y="54" width="26" height="16" rx="5" fill="#fff9db" stroke="#2d336b" stroke-width="2"/>
        <text x="7" y="66" font-size="9" font-weight="900" fill="#2d336b">9:30</text>
      </svg>
    `,
  },
  {
    id: 'poker',
    title: '揭秘扑克牌',
    tag: '6~21点比大小',
    emoji: '🃏',
    tint: 'linear-gradient(180deg, #fff0f6 0%, rgba(255,240,246,0) 100%)',
    rule: '两人轮流摸牌，牌面的数之和大的获胜，超过上限即淘汰（支持 6/10/15/21 点难度，默认关闭自动算点数，锻炼自主口算）。',
    svg: `
      <svg viewBox="0 0 110 84" aria-hidden="true">
        <rect x="14" y="18" width="32" height="44" rx="6" fill="#fff" stroke="#2d336b" stroke-width="2.6" transform="rotate(-10 30 40)"/>
        <text x="24" y="46" font-size="18" font-weight="900" fill="#1971c2" transform="rotate(-10 30 40)">2</text>
        <rect x="34" y="20" width="32" height="44" rx="6" fill="#fff" stroke="#2d336b" stroke-width="2.6" transform="rotate(6 50 42)"/>
        <text x="44" y="48" font-size="18" font-weight="900" fill="#1971c2" transform="rotate(6 50 42)">3</text>
        <rect x="66" y="20" width="32" height="44" rx="6" fill="#fff5f5" stroke="#2d336b" stroke-width="2.6" transform="rotate(10 82 42)"/>
        <text x="76" y="48" font-size="18" font-weight="900" fill="#e03131" transform="rotate(10 82 42)">4</text>
        <circle cx="22" cy="18" r="10" fill="#40c057" stroke="#2d336b" stroke-width="2"/>
        <text x="17" y="22" font-size="10" font-weight="900" fill="#fff">胜</text>
      </svg>
    `,
  },
  {
    id: 'balance',
    title: '天平水果摊',
    tag: '比较轻重',
    emoji: '⚖️',
    tint: 'linear-gradient(180deg, #e5f3dc 0%, rgba(229,243,220,0) 100%)',
    rule: '看称重线索，算出客人要几个水果，填好数量再验秤。完成三张订单就能集章！',
    svg: `<svg viewBox="0 0 110 84" aria-hidden="true">
      <g stroke="#365e50" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M55 17v53m-17 2h34" fill="none"/>
        <path d="M16 25l77-8" stroke="#9a6937" stroke-width="5"/>
        <path d="M16 26L4 54h31L16 26zm76-8L75 46h31L92 18z" fill="none" stroke-width="1.8"/>
        <ellipse cx="19" cy="48" rx="12" ry="8" fill="#80ba63"/>
        <circle cx="91" cy="39" r="7" fill="#f1775b"/>
        <path d="M4 54h31q-13 16-31 0zm71-8h31q-13 16-31 0z" fill="#f7c56d"/>
        <circle cx="55" cy="21" r="4" fill="#f3bf60"/>
      </g></svg>`,
  },
  {
    id: 'mosaic',
    title: '拼块马赛克',
    tag: '图形拼合',
    emoji: '🧩',
    tint: 'linear-gradient(180deg, #fff0da 0%, rgba(255,240,218,0) 100%)',
    rule: '从 16 幅图里选一幅，拼好彩片，看动物和交通工具变成插画，在场景里动起来！',
    svg: `<svg viewBox="0 0 110 84" aria-hidden="true"><g stroke="#51475a" stroke-width="2" stroke-linejoin="round">
      <path d="M8 24l24 20L8 62z" fill="#ef9456"/>
      <path d="M32 44l26-25 22 25z" fill="#ffca66"/><path d="M32 44h48L60 65z" fill="#f58c62"/>
      <path d="M58 19l26 5 17 20H80z" fill="#ffab4e"/><path d="M80 44h21L84 59l-24 6z" fill="#ffd082"/>
      <circle cx="85" cy="36" r="2.4" fill="#51475a"/></g></svg>`,
  },
  {
    id: 'delivery',
    title: '小小送货员',
    tag: '排箭头找路线',
    emoji: '🚚',
    tint: 'linear-gradient(180deg, #e0f3e9 0%, rgba(224,243,233,0) 100%)',
    rule: '一个箭头走一格。排好路线让小车送货，最后用最少的步数取齐两个包裹。送完三单就能集章！还可以选冰面快递、修好错路线和箭头收纳盒。',
    svg: `<svg viewBox="0 0 110 84" aria-hidden="true">
      <path d="M9 66h90V37" fill="none" stroke="#92b3aa" stroke-width="4" stroke-dasharray="5 4"/>
      <g stroke="#355563" stroke-width="2.8" stroke-linejoin="round">
        <rect x="10" y="22" width="49" height="35" rx="5" fill="#ffcb55"/>
        <path d="M59 31h16l14 15v11H59z" fill="#ea7955"/>
        <path d="M64 35h9l8 10H64z" fill="#d8f5f2"/>
        <path d="M18 33h24m-24 8h16" stroke="#c18437" stroke-linecap="round"/>
        <circle cx="26" cy="58" r="7" fill="#607885"/><circle cx="74" cy="58" r="7" fill="#607885"/>
      </g></svg>`,
  },
  {
    id: 'bricks',
    title: '彩砖铺路队',
    tag: '寻找重复规律',
    emoji: '🧱',
    tint: 'linear-gradient(180deg, #e3f3e9 0%, rgba(227,243,233,0) 100%)',
    rule: '找出彩砖重复的花纹，接桥边的花纹、补缺口、换错砖，让小兔走过三座桥。',
    svg: `<svg viewBox="0 0 110 84" aria-hidden="true"><path d="M2 57q18-6 33 1t31 0 40-2v13H2z" fill="#8ccac9"/>
      <g stroke="#665443" stroke-width="2.5" stroke-linejoin="round">
        <path d="M7 49h95v8H7z" fill="#bc936f"/>
        <rect x="9" y="30" width="22" height="19" rx="4" fill="#ffd36b"/><rect x="32" y="30" width="22" height="19" rx="4" fill="#a5d59c"/>
        <rect x="55" y="30" width="22" height="19" rx="4" fill="#ffd36b"/><rect x="78" y="30" width="22" height="19" rx="4" fill="#a5d59c"/>
      </g><g fill="#976527"><circle cx="20" cy="40" r="5"/><circle cx="66" cy="40" r="5"/></g>
      <path d="M37 44q-1-10 12-9-1 11-12 9zm46 0q-1-10 12-9-1 11-12 9z" fill="#315e42"/></svg>`,
  },
];
