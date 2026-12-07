// =========================================================
// Generated product artwork
// When a product has no image_url in the database, draw one from its
// title + description + category instead of showing an unrelated photo.
// Returns an SVG data URL, so it works in <img src> with no extra files.
// =========================================================

// Keyword -> icon. The first match in the title wins, then the description, then the category.
const KEYWORDS = [
  [/bracelet|necklace|pendant|jewel|gold|silver|diamond|gem/, "💎"],
  [/\bring|earring/, "💍"],
  [/watch|clock/, "⌚"],
  [/novel|book|guide|story|poetry|cookbook/, "📚"],
  [/notebook|journal|planner|pen|pencil|stationery/, "📓"],
  [/headphone|earbud|earphone|audio|headset/, "🎧"],
  [/speaker|sound/, "🔊"],
  [/phone|mobile|smartphone/, "📱"],
  [/laptop|computer|keyboard|mouse|monitor/, "💻"],
  [/camera|lens|photo/, "📷"],
  [/cable|charger|adapter|usb|plug|power/, "🔌"],
  [/tv|television|screen/, "📺"],
  [/game|console|controller/, "🎮"],
  [/sneaker|shoe|boot|sandal|slipper|heel|footwear/, "👟"],
  [/dress|skirt|gown/, "👗"],
  [/jacket|coat|hoodie|sweater/, "🧥"],
  [/shirt|tee|t-shirt|top|blouse|apparel/, "👕"],
  [/jeans|pants|trouser|shorts/, "👖"],
  [/hat|cap|beanie/, "🧢"],
  [/sock/, "🧦"],
  [/scarf|glove/, "🧣"],
  [/backpack|bag|purse|wallet|tote|luggage|suitcase|travel/, "🎒"],
  [/sunglass|glasses|eyewear/, "🕶️"],
  [/perfume|fragrance|cologne|scent/, "🌸"],
  [/lipstick|makeup|mascara|cosmetic|nail/, "💄"],
  [/cream|lotion|soap|shampoo|serum|skin/, "🧴"],
  [/chair|sofa|couch|stool|bench/, "🪑"],
  [/bed|pillow|blanket|sheet/, "🛏️"],
  [/lamp|light|bulb|candle/, "💡"],
  [/mug|cup|kettle|teapot/, "☕"],
  [/pan|pot|kitchen|knife|plate|bowl|cook/, "🍳"],
  [/plant|seed|flower|rose|garden|hose|soil|pot plant/, "🌱"],
  [/tool|drill|hammer|wrench|saw/, "🛠️"],
  [/toy|plush|teddy|doll|puzzle|lego|block/, "🧸"],
  [/ball|football|soccer|basketball/, "⚽"],
  [/bike|bicycle|cycling/, "🚲"],
  [/yoga|fitness|gym|dumbbell|weight|sport|running/, "🏋️"],
  [/baby|infant|diaper|bottle|stroller/, "🍼"],
  [/coffee|espresso/, "☕"],
  [/tea\b/, "🍵"],
  [/chocolate|candy|sweet|cookie|cake|knafeh|dessert/, "🍫"],
  [/fruit|apple|banana|orange/, "🍎"],
  [/rice|pasta|flour|snack|food|grocery|oil|spice/, "🛒"],
  [/pet|dog|cat/, "🐾"],
  [/car|auto|tire/, "🚗"]
];

const CATEGORY_ICONS = {
  apparel: "👕", baby: "🍼", beauty: "💄", books: "📚", electronics: "🎧",
  footwear: "👟", garden: "🌱", grocery: "🛒", home: "🏠", jewelry: "💍",
  sports: "⚽", toys: "🧸", accessories: "🕶️", fashion: "👗", stationery: "📓"
};

// Emerald / tangerine family palettes (Vendra brand) — picked per category
const PALETTES = [
  ["#E8F4EE", "#C9E6D8", "#0F5C45"],
  ["#FFF1E3", "#FFD9B3", "#C4620E"],
  ["#EAF0FB", "#CCDBF5", "#2D4F8F"],
  ["#F6ECF7", "#E6CDEA", "#7A3C86"],
  ["#FFF7DD", "#F7E3A1", "#8A6A00"],
  ["#E9F6F6", "#C6E7E7", "#1C6D6D"],
  ["#FBEDEE", "#F2CDD1", "#9A2E3B"]
];

function hash(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

function pickIcon(title, description, category) {
  const sources = [title, description, category].map(s => String(s || "").toLowerCase());
  for (const text of sources) {
    for (const [re, icon] of KEYWORDS) if (re.test(text)) return icon;
  }
  return CATEGORY_ICONS[String(category || "").toLowerCase()] || "🛍️";
}

const escapeXml = s =>
  String(s).replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));

const cache = new Map();

export function productArt({ id, title, name, description, category } = {}) {
  const label = title || name || "Product";
  const key = `${id}|${label}|${category}`;
  if (cache.has(key)) return cache.get(key);

  const icon = pickIcon(label, description, category);
  const [bg1, bg2, ink] = PALETTES[hash(String(category || label)) % PALETTES.length];
  const seed = hash(`${id}${label}`);
  // two soft decorative circles placed from the product id, so items differ a little
  const cx1 = 90 + (seed % 140), cy1 = 80 + ((seed >> 3) % 120);
  const cx2 = 380 + ((seed >> 5) % 140), cy2 = 380 + ((seed >> 7) % 120);
  const cat = escapeXml(String(category || "Vendra").toUpperCase().slice(0, 24));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#g)"/>
<circle cx="${cx1}" cy="${cy1}" r="120" fill="#ffffff" opacity="0.35"/>
<circle cx="${cx2}" cy="${cy2}" r="160" fill="${ink}" opacity="0.07"/>
<circle cx="300" cy="280" r="150" fill="#ffffff" opacity="0.75"/>
<text x="300" y="282" font-size="150" text-anchor="middle" dominant-baseline="central" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${icon}</text>
<text x="300" y="520" font-size="26" font-weight="700" letter-spacing="5" text-anchor="middle" fill="${ink}" font-family="system-ui,'Segoe UI',sans-serif">${cat}</text>
</svg>`;

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

// Simple store badge (initials) for stores without a logo_url
export function storeArt({ id, name } = {}) {
  const label = String(name || "Store");
  const initials = escapeXml(label.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase());
  const [bg1, bg2, ink] = PALETTES[hash(`${id}${label}`) % PALETTES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#g)"/>
<circle cx="300" cy="280" r="150" fill="#ffffff" opacity="0.8"/>
<text x="300" y="285" font-size="120" font-weight="800" text-anchor="middle" dominant-baseline="central" fill="${ink}" font-family="system-ui,'Segoe UI',sans-serif">${initials}</text>
<text x="300" y="520" font-size="40" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">🏬</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
