import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("public/seed", { recursive: true });

const frame = (bg, title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
  <rect width="800" height="500" fill="${bg}"/>
  <rect x="28" y="24" width="744" height="452" rx="24" fill="#fffaf2" stroke="#2a2118" stroke-width="4"/>
  <circle cx="64" cy="58" r="8" fill="#e23b2f"/>
  <circle cx="90" cy="58" r="8" fill="#f0b429"/>
  <circle cx="116" cy="58" r="8" fill="#2f8f55"/>
  <text x="146" y="64" font-family="sans-serif" font-size="20" fill="#6d5644">${title}</text>
  ${body}
</svg>
`;

const arts = {
  "asagohan.svg": frame(
    "#f6d7a8",
    "朝ごはん当番",
    `
    <rect x="64" y="100" width="300" height="330" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <text x="84" y="140" font-family="sans-serif" font-size="22" fill="#2a2118">12月の当番</text>
    ${[0, 1, 2, 3, 4].map((row) => `<rect x="84" y="${170 + row * 46}" width="250" height="36" rx="8" fill="${row % 2 ? "#fff4d2" : "#e7f6ea"}" stroke="#2a2118"/>`).join("")}
    <rect x="400" y="120" width="320" height="200" rx="18" fill="#e23b2f" stroke="#2a2118" stroke-width="3"/>
    <text x="430" y="190" font-family="sans-serif" font-size="28" fill="#fffaf2">今日の担当</text>
    <text x="430" y="250" font-family="sans-serif" font-size="42" fill="#fffaf2">ゆい</text>
    <rect x="400" y="350" width="150" height="80" rx="14" fill="#f0b429" stroke="#2a2118" stroke-width="3"/>
    <rect x="570" y="350" width="150" height="80" rx="14" fill="#2f8ec4" stroke="#2a2118" stroke-width="3"/>
    `,
  ),
  "piano.svg": frame(
    "#d5ecf8",
    "駅ピアノ日記",
    `
    <rect x="60" y="100" width="680" height="340" rx="18" fill="#e7f3fb" stroke="#2a2118" stroke-width="3"/>
    <path d="M90 360 C180 250 250 300 340 220 C430 140 520 260 610 180" fill="none" stroke="#2f8ec4" stroke-width="8"/>
    <circle cx="220" cy="250" r="18" fill="#e23b2f" stroke="#2a2118" stroke-width="3"/>
    <circle cx="430" cy="190" r="18" fill="#f0b429" stroke="#2a2118" stroke-width="3"/>
    <circle cx="600" cy="230" r="18" fill="#2f8f55" stroke="#2a2118" stroke-width="3"/>
    <rect x="500" y="300" width="200" height="110" rx="12" fill="#fffaf2" stroke="#2a2118" stroke-width="3"/>
    <text x="520" y="345" font-family="sans-serif" font-size="20" fill="#2a2118">新宿</text>
    <text x="520" y="378" font-family="sans-serif" font-size="16" fill="#6d5644">カノン</text>
    `,
  ),
  "register.svg": frame(
    "#f8d6cf",
    "模擬店のレジ",
    `
    <rect x="70" y="110" width="360" height="320" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <text x="96" y="160" font-family="sans-serif" font-size="24" fill="#2a2118">注文</text>
    <rect x="96" y="186" width="300" height="48" rx="8" fill="#fff4d2" stroke="#2a2118"/>
    <rect x="96" y="248" width="300" height="48" rx="8" fill="#e7f6ea" stroke="#2a2118"/>
    <rect x="96" y="340" width="300" height="58" rx="10" fill="#1e3a34"/>
    <text x="116" y="378" font-family="sans-serif" font-size="24" fill="#f4f7f1">会計する</text>
    <rect x="470" y="130" width="250" height="280" rx="16" fill="#fffaf2" stroke="#2a2118" stroke-width="3"/>
    <text x="496" y="190" font-family="sans-serif" font-size="22" fill="#6d5644">合計</text>
    <text x="496" y="260" font-family="sans-serif" font-size="48" fill="#e23b2f">¥840</text>
    `,
  ),
  "plant.svg": frame(
    "#d9f0df",
    "植物のカルテ",
    `
    <rect x="70" y="120" width="200" height="280" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <rect x="300" y="120" width="200" height="280" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <rect x="530" y="120" width="200" height="280" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <circle cx="170" cy="230" r="48" fill="#2f8f55"/>
    <rect x="158" y="270" width="24" height="70" fill="#8d6233"/>
    <circle cx="400" cy="220" r="56" fill="#3cb371"/>
    <rect x="388" y="268" width="24" height="70" fill="#8d6233"/>
    <circle cx="630" cy="240" r="40" fill="#1e3a34"/>
    <rect x="618" y="270" width="24" height="60" fill="#8d6233"/>
    <text x="110" y="370" font-family="sans-serif" font-size="18" fill="#2a2118">水やり 昨日</text>
    `,
  ),
  "news.svg": frame(
    "#f7e7c4",
    "こども新聞",
    `
    <rect x="70" y="100" width="660" height="340" rx="8" fill="#fffef8" stroke="#2a2118" stroke-width="3"/>
    <text x="100" y="160" font-family="sans-serif" font-size="40" fill="#e23b2f">こども新聞</text>
    <rect x="100" y="190" width="250" height="200" fill="#d5ecf8" stroke="#2a2118"/>
    <rect x="380" y="190" width="300" height="18" fill="#2a2118"/>
    <rect x="380" y="224" width="280" height="12" fill="#cbb89a"/>
    <rect x="380" y="248" width="300" height="12" fill="#cbb89a"/>
    <rect x="380" y="272" width="240" height="12" fill="#cbb89a"/>
    <rect x="380" y="320" width="140" height="50" fill="#f0b429" stroke="#2a2118"/>
    `,
  ),
  "walk.svg": frame(
    "#e4f0c8",
    "さんぽルートくじ",
    `
    <rect x="80" y="120" width="280" height="280" rx="20" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    <circle cx="220" cy="250" r="70" fill="#f0b429" stroke="#2a2118" stroke-width="4"/>
    <text x="188" y="266" font-family="sans-serif" font-size="42" fill="#2a2118">5</text>
    <path d="M430 360 C470 240 540 300 590 200 C640 120 700 220 730 160" fill="none" stroke="#2f8f55" stroke-width="10" stroke-linecap="round"/>
    <circle cx="730" cy="160" r="16" fill="#e23b2f" stroke="#2a2118" stroke-width="3"/>
    <text x="430" y="160" font-family="sans-serif" font-size="28" fill="#2a2118">川沿い 25分</text>
    `,
  ),
  "key.svg": frame(
    "#efe4fb",
    "部室の鍵当番",
    `
    <rect x="60" y="110" width="420" height="320" rx="16" fill="#fff" stroke="#2a2118" stroke-width="3"/>
    ${Array.from({ length: 12 }, (_, i) => {
      const x = 90 + (i % 4) * 90;
      const y = 170 + Math.floor(i / 4) * 70;
      return `<rect x="${x}" y="${y}" width="74" height="54" rx="8" fill="${i === 5 ? "#f0b429" : "#f6ecd8"}" stroke="#2a2118"/>`;
    }).join("")}
    <rect x="520" y="160" width="210" height="220" rx="18" fill="#1e3a34" stroke="#2a2118" stroke-width="3"/>
    <circle cx="625" cy="250" r="36" fill="none" stroke="#f0b429" stroke-width="10"/>
    <rect x="615" y="280" width="20" height="70" fill="#f0b429"/>
    <text x="560" y="200" font-family="sans-serif" font-size="20" fill="#f4f7f1">今日の鍵</text>
    `,
  ),
  "recipe.svg": frame(
    "#fde7ef",
    "レシピの置き手紙",
    `
    <rect x="150" y="90" width="500" height="340" rx="8" fill="#fffef8" stroke="#2a2118" stroke-width="3" transform="rotate(-2 400 250)"/>
    <text x="200" y="170" font-family="sans-serif" font-size="32" fill="#e15b8a">おきてがみ</text>
    <rect x="200" y="200" width="360" height="14" fill="#f3d2de"/>
    <rect x="200" y="230" width="320" height="14" fill="#f3d2de"/>
    <rect x="200" y="260" width="340" height="14" fill="#f3d2de"/>
    <rect x="200" y="310" width="160" height="50" rx="10" fill="#f0b429" stroke="#2a2118"/>
    <text x="224" y="342" font-family="sans-serif" font-size="20" fill="#2a2118">りょうり</text>
    `,
  ),
};

for (const [name, svg] of Object.entries(arts)) {
  writeFileSync(`public/seed/${name}`, svg);
}

writeFileSync(
  "src/app/icon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="6" fill="#f6ecd8"/>
  <rect x="4" y="7" width="24" height="16" rx="2" fill="#1c3b34" stroke="#e2c48a" stroke-width="2"/>
  <path d="M6 27 h4 l2-3 h8 l2 3 h4" fill="none" stroke="#e23b2f" stroke-width="2"/>
</svg>
`,
);

console.log("wrote seed art");
