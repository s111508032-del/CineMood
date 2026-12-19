// ===== Cloudflare Worker 代理設定（前端不含任何 API Key） =====
// 部署完 Cloudflare Worker 後，請將下方網址替換成你自己的 *.workers.dev 網址（結尾不要加斜線 /）
const TMDB_PROXY_URL = "https://cinemood.s111508032.workers.dev";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const TMDB_CACHE_KEY = "cinemood_tmdb_cache_v1";

// ===== 儲存 Key =====
const STORAGE_KEYS = {
  WATCHED: "cinemood_watched_v3",
  HISTORY: "cinemood_history_v3"
};

// ===== 台灣農曆節日國曆日期對照表（除夕至初六、端午、中秋）=====
const TAIWAN_LUNAR_HOLIDAYS = {
  2025: { cnyStart: "01-28", cnyEnd: "02-03", dragonboat: "05-31", midautumn: "10-06" },
  2026: { cnyStart: "02-16", cnyEnd: "02-22", dragonboat: "06-19", midautumn: "09-25" },
  2027: { cnyStart: "02-05", cnyEnd: "02-11", dragonboat: "06-09", midautumn: "09-15" },
  2028: { cnyStart: "01-25", cnyEnd: "01-31", dragonboat: "05-28", midautumn: "10-03" },
  2029: { cnyStart: "02-12", cnyEnd: "02-18", dragonboat: "06-16", midautumn: "09-22" },
  2030: { cnyStart: "02-02", cnyEnd: "02-08", dragonboat: "06-05", midautumn: "09-12" }
};

// ===== 哈利波特全系列 8 部電影台灣上映週年紀念日 =====
const HP_ANNIVERSARIES = {
  "11-16": "哈利波特：神秘的魔法石 週年",
  "11-15": "哈利波特：消失的密室 週年",
  "06-04": "哈利波特：阿茲卡班的逃犯 週年",
  "11-18": "哈利波特：火盃的考驗 週年",
  "07-11": "哈利波特：鳳凰會的密令 週年",
  "07-15": "哈利波特：混血王子的背叛 週年",
  "11-19": "哈利波特：死神的聖物Ⅰ 週年",
  "07-14": "哈利波特：死神的聖物Ⅱ 週年"
};

const THEME_LABELS = {
  default: "✨ 日常復古淺色",
  newyear: "🎆 跨年新年主題 (12/27–1/7)",
  cny: "🧧 農曆過年主題",
  dragonboat: "🐉 端午節主題 (前後三天)",
  midautumn: "🌕 中秋節主題 (前後三天)",
  halloween: "🎃 萬聖節主題 (10/27–11/3)",
  hp: "⚡ 哈利波特電影週年主題",
  christmas: "🎄 聖誕節主題 (12/01–12/26)"
};

// ===== 各節日濃厚氛圍裝飾元素 =====
const FESTIVE_DECOR_CONFIG = {
  default: { garland: "", corners: [], particles: [] },
  christmas: { garland: "", corners: [], particles: ["❄", "❅", "❆", "·", "•"] },
  newyear: { garland: "", corners: [], particles: ["✦", "✧", "·", "•"] },
  cny: { garland: "", corners: [], particles: ["·", "•", "✦"] },
  dragonboat: { garland: "", corners: [], particles: ["·", "•", "✧"] },
  midautumn: { garland: "", corners: [], particles: ["✦", "✧", "·"] },
  halloween: { garland: "", corners: [], particles: ["·", "•", "✦"] },
  hp: { garland: "", corners: [], particles: ["✦", "✧", "·", "•"] }
};

function renderFestiveDecor(themeKey) {
  const container = document.getElementById("festive-decor");
  if (!container) return;
  container.innerHTML = "";
  const cfg = FESTIVE_DECOR_CONFIG[themeKey] || FESTIVE_DECOR_CONFIG.default;

  if (cfg.garland) {
    const g = document.createElement("div");
    g.className = "decor-garland";
    g.textContent = cfg.garland;
    container.appendChild(g);
  }

  cfg.corners.forEach(c => {
    const el = document.createElement("div");
    el.className = `decor-corner ${c.pos}`;
    el.textContent = c.text;
    container.appendChild(el);
  });

  if (cfg.particles.length > 0) {
    const total = 18;
    for (let i = 0; i < total; i++) {
      const p = document.createElement("span");
      p.className = "decor-float";
      p.textContent = cfg.particles[i % cfg.particles.length];
      p.style.left = `${(i * 5.7 + Math.random() * 4) % 98}%`;
      p.style.fontSize = `${14 + Math.random() * 14}px`;
      p.style.animationDuration = `${8 + Math.random() * 9}s`;
      p.style.animationDelay = `${-Math.random() * 12}s`;
      container.appendChild(p);
    }
  }
}

function isWithinDays(targetDate, year, mmdd, daysBeforeAfter) {
  const [m, d] = mmdd.split("-").map(Number);
  const festivalDate = new Date(year, m - 1, d);
  const current = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  const diffDays = Math.abs((current - festivalDate) / (1000 * 60 * 60 * 24));
  return diffDays <= daysBeforeAfter;
}

function detectTodayTheme(date = new Date()) {
  const year = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const mmdd = `${mm}-${dd}`;

  if (mmdd >= "12-27" || mmdd <= "01-07") return { key: "newyear", extra: "" };
  if (mmdd >= "12-01" && mmdd <= "12-26") return { key: "christmas", extra: "" };
  if (mmdd >= "10-27" && mmdd <= "11-03") return { key: "halloween", extra: "" };
  if (HP_ANNIVERSARIES[mmdd]) return { key: "hp", extra: HP_ANNIVERSARIES[mmdd] };

  const lunar = TAIWAN_LUNAR_HOLIDAYS[year];
  if (lunar) {
    if (mmdd >= lunar.cnyStart && mmdd <= lunar.cnyEnd) return { key: "cny", extra: "" };
    if (isWithinDays(date, year, lunar.dragonboat, 3)) return { key: "dragonboat", extra: "" };
    if (isWithinDays(date, year, lunar.midautumn, 3)) return { key: "midautumn", extra: "" };
  }

  return { key: "default", extra: "" };
}

function applyTheme(themeKey) {
  let target = themeKey;
  let extra = "";
  if (themeKey === "auto") {
    const detected = detectTodayTheme();
    target = detected.key;
    extra = detected.extra;
  }
  document.body.className = `theme-${target}`;
  renderFestiveDecor(target);
  const badge = document.getElementById("theme-badge");
  if (badge) {
    const label = extra ? `⚡ ${extra}` : (THEME_LABELS[target] || THEME_LABELS.default);
    badge.textContent = `目前主題：${label}`;
  }
}

// ===== 內建電影資料庫（自動帶入簡介與主題曲）=====
const MOVIE_DB = [
  {
    id: "m1",
    title: "The Secret Life of Walter Mitty",
    country: "美國",
    genre: "冒險",
    year: 2013,
    themeSong: "Dirty Paws — Of Monsters and Men",
    moods: ["無聊", "焦慮", "熱血", "放鬆"],
    weathers: ["晴天", "微涼"],
    holidays: ["週末", "生日", "無"],
    color: "linear-gradient(155deg, #4b6572, #2c3e49)",
    desc: "一位總是活在白日夢中的雜誌底片管理員，為了尋找遺失的底片，踏上橫跨冰島與喜馬拉雅山的真實冒險。"
  },
  {
    id: "m2",
    title: "About Time",
    country: "英國",
    genre: "愛情",
    year: 2013,
    themeSong: "How Long Will I Love You — Ellie Goulding",
    moods: ["開心", "難過", "孤單", "放鬆"],
    weathers: ["雨天", "陰天", "微涼"],
    holidays: ["情人節", "聖誕節", "生日", "週末"],
    color: "linear-gradient(155deg, #9c5b53, #5c2e2a)",
    desc: "擁有穿越時空能力的男子，逐漸明白真正重要的不是改變過去，而是珍惜每一個平凡的當下。"
  },
  {
    id: "m3",
    title: "神隱少女",
    country: "日本",
    genre: "動畫",
    year: 2001,
    themeSong: "いつも何度でも（永遠同在）— 木村弓",
    moods: ["孤單", "放鬆", "焦慮", "無聊"],
    weathers: ["雨天", "陰天", "微涼"],
    holidays: ["無", "週末", "農曆新年", "端午節"],
    color: "linear-gradient(155deg, #4c705f, #263f34)",
    desc: "少女千尋誤闖神靈異世界，為了救出父母，她在湯屋工作並學會勇敢與成長。"
  },
  {
    id: "m4",
    title: "Interstellar",
    country: "美國",
    genre: "科幻",
    year: 2014,
    themeSong: "Cornfield Chase — Hans Zimmer",
    moods: ["無聊", "熱血", "孤單"],
    weathers: ["寒冷", "陰天", "晴天"],
    holidays: ["週末", "無", "中秋節"],
    color: "linear-gradient(155deg, #3c424c, #1d2026)",
    desc: "在地球面臨存亡危機之際，一群探險家穿越蟲洞尋找人類的新家園，愛是唯一能超越時間與維度的力量。"
  },
  {
    id: "m5",
    title: "寄生上流",
    country: "韓國",
    genre: "懸疑",
    year: 2019,
    themeSong: "소주 한 잔（一杯燒酒）— 鄭在日 / 崔宇植",
    moods: ["無聊", "焦慮"],
    weathers: ["雨天", "陰天"],
    holidays: ["無", "週末", "萬聖節"],
    color: "linear-gradient(155deg, #524d47, #272421)",
    desc: "貧困的一家人以巧妙手段滲透進富裕家庭生活，卻引發一連串荒誕又震撼的連鎖事件。"
  },
  {
    id: "m6",
    title: "海街日記",
    country: "日本",
    genre: "劇情",
    year: 2015,
    themeSong: "海の見える街 / OST — 菅野洋子",
    moods: ["放鬆", "難過", "孤單", "開心"],
    weathers: ["晴天", "微涼", "雨天"],
    holidays: ["週末", "農曆新年", "端午節", "無"],
    color: "linear-gradient(155deg, #5d7b74, #334a45)",
    desc: "三姊妹在鎌倉的老屋中，迎來了同父異母的妹妹，四季流轉間編織出溫柔治癒的日常。"
  },
  {
    id: "m7",
    title: "陽光普照",
    country: "台灣",
    genre: "劇情",
    year: 2019,
    themeSong: "遠行 — 林生祥",
    moods: ["難過", "焦慮", "孤單"],
    weathers: ["晴天", "陰天", "雨天"],
    holidays: ["農曆新年", "中秋節", "無"],
    color: "linear-gradient(155deg, #a87b44, #5c3f1d)",
    desc: "透過一個平凡家庭面臨的裂痕與修復，深刻描繪親情裡的壓力、沉默與溫柔的光。"
  },
  {
    id: "m8",
    title: "The Grand Budapest Hotel",
    country: "德國",
    genre: "喜劇",
    year: 2014,
    themeSong: "Mr. Moustafa — Alexandre Desplat",
    moods: ["開心", "無聊", "放鬆"],
    weathers: ["寒冷", "晴天", "微涼"],
    holidays: ["聖誕節", "週末", "無"],
    color: "linear-gradient(155deg, #9d6872, #5c323b)",
    desc: "色彩繽紛又充滿復古幽默感的故事，講述傳奇飯店門房與年輕門童捲入名畫失竊案的奇遇。"
  },
  {
    id: "m9",
    title: "Amélie",
    country: "法國",
    genre: "喜劇",
    year: 2001,
    themeSong: "Comptine d'un autre été — Yann Tiersen",
    moods: ["開心", "孤單", "放鬆"],
    weathers: ["晴天", "微涼"],
    holidays: ["情人節", "生日", "週末"],
    color: "linear-gradient(155deg, #a1443a, #5c201a)",
    desc: "古靈精怪的巴黎女孩艾蜜莉，決定偷偷為身邊的人製造小幸福，也因此遇見了自己的愛情。"
  },
  {
    id: "m10",
    title: "Cinema Paradiso",
    country: "義大利",
    genre: "劇情",
    year: 1988,
    themeSong: "Love Theme — Ennio Morricone",
    moods: ["難過", "放鬆", "孤單"],
    weathers: ["雨天", "微涼", "寒冷"],
    holidays: ["聖誕節", "生日", "中秋節", "無"],
    color: "linear-gradient(155deg, #9c8248, #4d3e1e)",
    desc: "一段跨越數十年的忘年之交與對電影的熱愛，獻給所有懷念青春與夢想的人。"
  },
  {
    id: "m11",
    title: "Coco",
    country: "美國",
    genre: "動畫",
    year: 2017,
    themeSong: "Remember Me — Miguel & Natalia Lafourcade",
    moods: ["開心", "難過", "熱血"],
    weathers: ["微涼", "晴天", "寒冷"],
    holidays: ["農曆新年", "聖誕節", "生日", "萬聖節", "週末"],
    color: "linear-gradient(155deg, #b86635, #5e2c11)",
    desc: "熱愛音樂的男孩誤闖亡靈世界，在追尋夢想的途中，發現家族與被遺忘的愛才是永恆。"
  },
  {
    id: "m12",
    title: "Harry Potter and the Philosopher's Stone",
    country: "英國",
    genre: "冒險",
    year: 2001,
    themeSong: "Hedwig's Theme — John Williams",
    moods: ["開心", "無聊", "放鬆", "熱血"],
    weathers: ["微涼", "寒冷", "雨天"],
    holidays: ["萬聖節", "聖誕節", "週末", "無"],
    color: "linear-gradient(155deg, #6e2b26, #381310)",
    desc: "11歲的哈利波特收到來自霍格華茲魔法與巫術學院的錄取通知書，從此踏入充滿奇蹟與友情的魔法世界。"
  }
];

const DEFAULT_WATCHED = [
  {
    id: "w1",
    title: "海街日記",
    country: "日本",
    genre: "劇情",
    rating: 5,
    cover: "",
    themeSong: "海の見える街 / OST — 菅野洋子",
    desc: "三姊妹在鎌倉的老屋中，迎來了同父異母的妹妹，四季流轉間編織出溫柔治癒的日常。",
    color: "linear-gradient(155deg, #5d7b74, #334a45)"
  },
  {
    id: "w2",
    title: "The Secret Life of Walter Mitty",
    country: "美國",
    genre: "冒險",
    rating: 5,
    cover: "",
    themeSong: "Dirty Paws — Of Monsters and Men",
    desc: "一位總是活在白日夢中的底片管理員，為了尋找遺失底片而踏上橫跨冰島的真實冒險。",
    color: "linear-gradient(155deg, #4b6572, #2c3e49)"
  },
  {
    id: "w3",
    title: "陽光普照",
    country: "台灣",
    genre: "劇情",
    rating: 4,
    cover: "",
    themeSong: "遠行 — 林生祥",
    desc: "透過一個平凡家庭面臨的裂痕與修復，深刻描繪親情裡的壓力、沉默與溫柔的光。",
    color: "linear-gradient(155deg, #a87b44, #5c3f1d)"
  },
  {
    id: "w4",
    title: "About Time",
    country: "英國",
    genre: "愛情",
    rating: 5,
    cover: "",
    themeSong: "How Long Will I Love You — Ellie Goulding",
    desc: "擁有穿越時空能力的男子，逐漸明白真正重要的是珍惜每一個平凡的當下。",
    color: "linear-gradient(155deg, #9c5b53, #5c2e2a)"
  }
];

const POSTER_GRADIENTS = [
  "linear-gradient(155deg, #5d7b74, #334a45)",
  "linear-gradient(155deg, #4b6572, #2c3e49)",
  "linear-gradient(155deg, #9c5b53, #5c2e2a)",
  "linear-gradient(155deg, #a87b44, #5c3f1d)",
  "linear-gradient(155deg, #9c8248, #4d3e1e)",
  "linear-gradient(155deg, #6e2b26, #381310)"
];

// ===== TMDB 自動抓取海報與簡介（含 localStorage 快取）=====
function getTmdbCache() {
  try {
    return JSON.parse(localStorage.getItem(TMDB_CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

function setTmdbCache(cache) {
  try {
    localStorage.setItem(TMDB_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

async function fetchMovieFromTMDB(title) {
  if (!TMDB_PROXY_URL || TMDB_PROXY_URL.includes("YOUR-SUBDOMAIN") || !title) return null;
  const key = title.trim().toLowerCase();
  const cache = getTmdbCache();
  if (cache[key] && cache[key].poster) return cache[key];

  const trySearch = async (lang) => {
    const url = `${TMDB_PROXY_URL}/search/movie?query=${encodeURIComponent(title)}&language=${lang}&page=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return (data.results && data.results.find(r => r.poster_path)) || (data.results && data.results[0]) || null;
  };

  try {
    let movie = await trySearch("zh-TW");
    if (!movie || !movie.poster_path) {
      const enMovie = await trySearch("en-US");
      if (enMovie && enMovie.poster_path) movie = enMovie;
    }
    if (!movie) return null;

    const info = {
      poster: movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : "",
      overview: movie.overview || "",
      year: movie.release_date ? Number(movie.release_date.slice(0, 4)) : null
    };
    if (info.poster) {
      cache[key] = info;
      setTmdbCache(cache);
    }
    return info;
  } catch (err) {
    console.warn("TMDB fetch failed:", err);
    return null;
  }
}

async function hydrateWatchedPosters() {
  let updated = false;
  for (const m of watchedMovies) {
    if (!m.cover) {
      const info = await fetchMovieFromTMDB(m.title);
      if (info && info.poster) {
        m.cover = info.poster;
        if ((!m.desc || m.desc.includes("尚未填寫")) && info.overview) {
          m.desc = info.overview;
        }
        updated = true;
      }
    }
  }
  if (updated) {
    saveWatched();
    renderWatched();
  }
}

let watchedMovies = [];
let historyRecords = [];
let currentRec = null;
let lastCandidateIds = [];

document.addEventListener("DOMContentLoaded", () => {
  applyTheme("auto");
  populateMovieSuggestions();
  loadData();
  bindEvents();
  renderAll();
  // 背景自動幫尚未有封面的電影從 TMDB 補上官方海報
  hydrateWatchedPosters();
  hydrateAllRecommendationPosters();
});

function populateMovieSuggestions() {
  const dl = document.getElementById("movie-suggestions");
  if (!dl) return;
  dl.innerHTML = MOVIE_DB.map(m => `<option value="${escapeHtml(m.title)}">${escapeHtml(m.country)} · ${escapeHtml(m.genre)}</option>`).join("");
}

function findMovieInDB(title) {
  const normalized = title.trim().toLowerCase();
  return MOVIE_DB.find(m => m.title.toLowerCase() === normalized) || null;
}

function loadData() {
  const savedWatched = localStorage.getItem(STORAGE_KEYS.WATCHED);
  const savedHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);

  if (savedWatched) {
    watchedMovies = JSON.parse(savedWatched);
  } else {
    watchedMovies = [...DEFAULT_WATCHED];
    saveWatched();
  }

  historyRecords = savedHistory ? JSON.parse(savedHistory) : [];
}

function saveWatched() {
  localStorage.setItem(STORAGE_KEYS.WATCHED, JSON.stringify(watchedMovies));
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(historyRecords));
}

// ===== 事件綁定 =====
function bindEvents() {
  document.getElementById("theme-switcher")?.addEventListener("change", (e) => {
    applyTheme(e.target.value);
  });

  document.getElementById("w-title").addEventListener("change", (e) => {
    const matched = findMovieInDB(e.target.value);
    if (matched) {
      document.getElementById("w-country").value = matched.country;
      document.getElementById("w-genre").value = matched.genre;
    }
  });

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
      if (btn.dataset.tab === "stats") renderStats();
    });
  });

  document.getElementById("recommend-form").addEventListener("submit", (e) => {
    e.preventDefault();
    lastCandidateIds = [];
    generateRecommendation();
  });

  document.getElementById("btn-reroll").addEventListener("click", generateRecommendation);
  document.getElementById("btn-save-rec").addEventListener("click", saveCurrentRecommendation);
  document.getElementById("btn-open-rec-modal").addEventListener("click", () => {
    if (currentRec) openMovieModal(currentRec.movie);
  });
  document.getElementById("rec-postcard").addEventListener("click", () => {
    if (currentRec) openMovieModal(currentRec.movie);
  });

  document.getElementById("watched-form").addEventListener("submit", addWatchedMovie);
  document.getElementById("watched-filter-genre").addEventListener("change", renderWatched);
  document.getElementById("watched-filter-country").addEventListener("change", renderWatched);
  document.getElementById("history-filter-mood").addEventListener("change", renderHistory);
  document.getElementById("history-filter-country").addEventListener("change", renderHistory);

  document.getElementById("btn-reset-data").addEventListener("click", () => {
    if (confirm("確定要清除所有看過片單與推薦紀錄，並恢復預設範例嗎？")) {
      localStorage.removeItem(STORAGE_KEYS.WATCHED);
      localStorage.removeItem(STORAGE_KEYS.HISTORY);
      loadData();
      renderAll();
      hydrateWatchedPosters();
      showToast("已重置並恢復預設範例");
    }
  });

  document.getElementById("modal-close").addEventListener("click", closeMovieModal);
  document.getElementById("movie-modal").addEventListener("click", (e) => {
    if (e.target.id === "movie-modal") closeMovieModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMovieModal();
  });
}

// ===== Modal：顯示簡介與主題曲 =====
function openMovieModal(movie) {
  const coverBox = document.getElementById("modal-cover");
  coverBox.style.background = movie.color || POSTER_GRADIENTS[0];
  coverBox.innerHTML = movie.cover
    ? `<img src="${escapeHtml(movie.cover)}" alt="${escapeHtml(movie.title)}" onerror="this.remove()">`
    : `<span class="postcard-stamp-overlay">${escapeHtml(movie.country)} · ${movie.year || "CLASSIC"}</span>`;

  document.getElementById("modal-meta").innerHTML = `
    <span class="tag">${escapeHtml(movie.country)}</span>
    <span class="tag">${escapeHtml(movie.genre)}</span>
    ${movie.year ? `<span class="tag">${movie.year}</span>` : ""}
  `;
  document.getElementById("modal-title").textContent = movie.title;
  document.getElementById("modal-desc").textContent = movie.desc || "系統將根據片名與類型為你典藏這張電影明信片。";

  const song = movie.themeSong || `${movie.title} Original Soundtrack`;
  document.getElementById("modal-song-text").textContent = song;

  const link = document.getElementById("modal-song-link");
  const query = movie.themeSong ? `${movie.title} ${movie.themeSong}` : `${movie.title} theme song`;
  link.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

  document.getElementById("movie-modal").classList.remove("hidden");
  document.getElementById("movie-modal").setAttribute("aria-hidden", "false");
}

function closeMovieModal() {
  document.getElementById("movie-modal").classList.add("hidden");
  document.getElementById("movie-modal").setAttribute("aria-hidden", "true");
}

// ===== 智慧推薦邏輯（同步抓取 TMDB 官方海報）=====

// ===== TMDB 動態片庫探索設定 =====
const TMDB_GENRE_MAP = {
  "劇情": 18,
  "愛情": 10749,
  "喜劇": 35,
  "科幻": 878,
  "動畫": 16,
  "懸疑": 9648,
  "冒險": 12
};

const TMDB_GENRE_ID_TO_NAME = {
  18: "劇情",
  10749: "愛情",
  35: "喜劇",
  878: "科幻",
  16: "動畫",
  9648: "懸疑",
  12: "冒險",
  28: "動作",
  53: "驚悚",
  14: "奇幻",
  80: "犯罪",
  10751: "家庭",
  27: "恐怖",
  99: "紀錄片",
  36: "歷史",
  10402: "音樂",
  10752: "戰爭"
};

const POSTCARD_COLORS = [
  "linear-gradient(155deg, #4b6572, #2c3e49)",
  "linear-gradient(155deg, #8b5a3c, #4a2e1d)",
  "linear-gradient(155deg, #5d7b74, #334a45)",
  "linear-gradient(155deg, #6b5b7b, #3a2f47)",
  "linear-gradient(155deg, #a87b44, #5c3f1d)",
  "linear-gradient(155deg, #5c6b73, #2d363b)"
];

async function discoverMovieFromTMDB(input) {
  if (!TMDB_PROXY_URL || TMDB_PROXY_URL.includes("YOUR-SUBDOMAIN")) return null;
  const genreId = TMDB_GENRE_MAP[input.genre] || null;
  const randomPage = Math.floor(Math.random() * 15) + 1;

  const params = new URLSearchParams({
    language: "zh-TW",
    sort_by: "popularity.desc",
    include_adult: "false",
    "vote_count.gte": "150",
    page: String(randomPage)
  });
  if (genreId) params.set("with_genres", String(genreId));

  try {
    const res = await fetch(`${TMDB_PROXY_URL}/discover/movie?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    let results = (data.results || []).filter(m => m.poster_path && m.title);
    if (results.length === 0) return null;

    // 過濾掉最近推薦過的電影
    const fresh = results.filter(m => !lastCandidateIds.includes(`tmdb_${m.id}`));
    const pool = fresh.length > 0 ? fresh : results;
    const picked = pool[Math.floor(Math.random() * pool.length)];

    const genreName = input.genre !== "不限"
      ? input.genre
      : (picked.genre_ids && TMDB_GENRE_ID_TO_NAME[picked.genre_ids[0]]) || "劇情";

    const year = picked.release_date ? Number(picked.release_date.slice(0, 4)) : "經典";
    const color = POSTCARD_COLORS[Math.floor(Math.random() * POSTCARD_COLORS.length)];

    return {
      id: `tmdb_${picked.id}`,
      title: picked.title,
      country: (picked.original_language || "國際").toUpperCase(),
      genre: genreName,
      year,
      cover: `${TMDB_IMAGE_BASE}${picked.poster_path}`,
      themeSong: "可於 YouTube / Spotify 搜尋電影原聲帶",
      desc: picked.overview || "這是一部在 TMDB 廣受歡迎的精選作品，點擊可查看更多電影資訊。",
      color
    };
  } catch (err) {
    console.warn("TMDB discover failed:", err);
    return null;
  }
}

async function generateRecommendation() {
  const input = {
    mood: document.getElementById("mood").value,
    weather: document.getElementById("weather").value,
    holiday: document.getElementById("holiday").value,
    genre: document.getElementById("genre").value,
    event: document.getElementById("event").value.trim(),
    favorite: document.getElementById("favorite").value.trim()
  };

  const recBtn = document.querySelector('#recommend-form button[type="submit"]');
  const rerollBtn = document.getElementById("btn-reroll");
  if (recBtn) { recBtn.disabled = true; recBtn.textContent = "正在從片庫挑選電影與海報..."; }
  if (rerollBtn) rerollBtn.disabled = true;

  // 1. 優先從 TMDB /discover/movie 動態抽取（自帶官方海報且片量龐大不重複）
  let pickedMovie = await discoverMovieFromTMDB(input);
  let reasonText = "";

  if (pickedMovie) {
    lastCandidateIds.push(pickedMovie.id);
    if (lastCandidateIds.length > 60) lastCandidateIds.shift();

    const reasonParts = [];
    if (input.genre !== "不限") reasonParts.push(`符合你偏好的「${input.genre}」類型`);
    reasonParts.push(`適合「${input.mood}」心情與「${input.weather}」氛圍`);
    if (input.holiday !== "無") reasonParts.push(`也很適合在「${input.holiday}」欣賞`);
    reasonText = `推薦原因：從 TMDB 片庫為你精選，${reasonParts.join("、")}。`;
  } else {
    // 2. 離線或 API 失敗時，退回原本的 12 部經典片庫
    const scored = MOVIE_DB.map(movie => {
      let score = 0;
      const reasons = [];
      if (movie.moods.includes(input.mood)) { score += 3; reasons.push(`適合「${input.mood}」的心情`); }
      if (movie.weathers.includes(input.weather)) { score += 2; reasons.push(`呼應「${input.weather}」的氛圍`); }
      if (input.holiday !== "無" && movie.holidays.includes(input.holiday)) { score += 2; reasons.push(`很適合在「${input.holiday}」觀看`); }
      if (input.genre !== "不限" && movie.genre === input.genre) { score += 4; reasons.push(`符合你偏好的「${input.genre}」類型`); }
      if (lastCandidateIds.includes(movie.id)) score -= 10;
      score += Math.random() * 1.5;
      return { movie, score, reasons };
    });
    scored.sort((a, b) => b.score - a.score);
    const picked = scored[0];
    pickedMovie = { ...picked.movie };
    lastCandidateIds.push(pickedMovie.id);
    if (lastCandidateIds.length >= MOVIE_DB.length - 1) lastCandidateIds = [];

    if (!pickedMovie.cover) {
      const info = await fetchMovieFromTMDB(pickedMovie.title);
      if (info && info.poster) pickedMovie.cover = info.poster;
    }
    reasonText = picked.reasons.length
      ? `推薦原因：這部片${picked.reasons.join("、")}。`
      : "推薦原因：根據你的當下狀態，這部經典作品或許能帶給你不同的驚喜。";
  }

  currentRec = {
    movie: pickedMovie,
    input,
    reasonText
  };

  renderRecommendationResult();

  if (recBtn) { recBtn.disabled = false; recBtn.textContent = "產生今日專屬明信片推薦"; }
  if (rerollBtn) rerollBtn.disabled = false;
}

function renderRecommendationResult() {
  if (!currentRec) return;
  const { movie, reasonText } = currentRec;
  const resultCard = document.getElementById("recommendation-result");

  const coverHtml = movie.cover
    ? `<div class="postcard-cover" style="background:${movie.color}"><img src="${escapeHtml(movie.cover)}" alt="${escapeHtml(movie.title)}" onerror="console.error('海報載入失敗:', this.src); this.style.display='none';"></div>`
    : `<div class="postcard-cover" style="background:${movie.color}">
         <span class="postcard-stamp-overlay">${escapeHtml(movie.country)} · ${movie.year}</span>
       </div>`;

  const card = document.getElementById("rec-postcard");
  card.innerHTML = `
    ${coverHtml}
    <div class="postcard-caption">
      <div class="postcard-title">${escapeHtml(movie.title)}</div>
      <div class="postcard-synopsis">${escapeHtml(movie.desc)}</div>
      <div class="postcard-footer">
        <span>點擊看主題曲 🎵</span>
        <span>${escapeHtml(movie.genre)}</span>
      </div>
    </div>
  `;

  document.getElementById("rec-title").textContent = movie.title;
  document.getElementById("rec-meta").innerHTML = `
    <span class="tag">${escapeHtml(movie.country)}</span>
    <span class="tag">${escapeHtml(movie.genre)}</span>
    <span class="tag">${movie.year}</span>
  `;
  document.getElementById("rec-reason").textContent = reasonText;
  document.getElementById("rec-desc").textContent = movie.desc;
  document.getElementById("rec-theme-song").textContent = `🎵 主題曲：${movie.themeSong}`;

  resultCard.classList.remove("hidden");
  resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function saveCurrentRecommendation() {
  if (!currentRec) return;
  const record = {
    id: "rec_" + Date.now(),
    date: new Date().toLocaleString("zh-TW", { hour12: false }),
    movieTitle: currentRec.movie.title,
    country: currentRec.movie.country,
    genre: currentRec.movie.genre,
    inputs: { ...currentRec.input }
  };

  historyRecords.unshift(record);
  saveHistory();
  updateCountryFilters();
  renderHistory();
  renderStats();
  showToast(`已儲存「${record.movieTitle}」的推薦紀錄！`);
}

// ===== 看過片單功能（自動帶入 TMDB 官方海報與簡介）=====
async function addWatchedMovie(e) {
  e.preventDefault();
  const title = document.getElementById("w-title").value.trim();
  const country = document.getElementById("w-country").value.trim();
  const genre = document.getElementById("w-genre").value;
  const rating = Number(document.getElementById("w-rating").value);
  let cover = document.getElementById("w-cover").value.trim();

  if (!title || !country) return;

  const btn = document.getElementById("btn-add-watched");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "正在搜尋海報...";
  }

  const matched = findMovieInDB(title);
  const tmdbInfo = !cover ? await fetchMovieFromTMDB(matched ? matched.title : title) : null;
  if (!cover && tmdbInfo && tmdbInfo.poster) {
    cover = tmdbInfo.poster;
  }

  const newMovie = {
    id: "w_" + Date.now(),
    title: matched ? matched.title : title,
    country,
    genre,
    rating,
    year: (matched && matched.year) || (tmdbInfo && tmdbInfo.year) || null,
    themeSong: matched ? matched.themeSong : `${title} Original Soundtrack`,
    desc: matched
      ? matched.desc
      : ((tmdbInfo && tmdbInfo.overview) || `一部來自${country}的${genre}電影，已收藏於你的專屬復古明信片片單中。`),
    cover,
    color: matched
      ? matched.color
      : POSTER_GRADIENTS[Math.floor(Math.random() * POSTER_GRADIENTS.length)]
  };

  watchedMovies.unshift(newMovie);
  saveWatched();
  e.target.reset();
  if (btn) {
    btn.disabled = false;
    btn.textContent = "加入看過片單";
  }

  updateCountryFilters();
  renderWatched();
  renderStats();
  showToast(`已將「${newMovie.title}」加入看過片單！`);
}

function deleteWatchedMovie(id, e) {
  e.stopPropagation();
  watchedMovies = watchedMovies.filter(m => m.id !== id);
  saveWatched();
  updateCountryFilters();
  renderWatched();
  renderStats();
  showToast("已移除該張電影明信片");
}

function deleteHistoryRecord(id) {
  historyRecords = historyRecords.filter(r => r.id !== id);
  saveHistory();
  updateCountryFilters();
  renderHistory();
  renderStats();
  showToast("已刪除該筆推薦紀錄");
}

// ===== 畫面渲染 =====
function renderAll() {
  updateCountryFilters();
  renderWatched();
  renderHistory();
  renderStats();
}

function updateCountryFilters() {
  const watchedCountries = [...new Set(watchedMovies.map(m => m.country))];
  const historyCountries = [...new Set(historyRecords.map(r => r.country))];
  fillSelectOptions("watched-filter-country", watchedCountries, "所有國家");
  fillSelectOptions("history-filter-country", historyCountries, "所有國家");
}

function fillSelectOptions(selectId, items, defaultLabel) {
  const select = document.getElementById(selectId);
  const currentVal = select.value;
  select.innerHTML = `<option value="全部">${defaultLabel}</option>` +
    items.map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
  if (items.includes(currentVal)) select.value = currentVal;
}

function renderWatched() {
  const genreFilter = document.getElementById("watched-filter-genre").value;
  const countryFilter = document.getElementById("watched-filter-country").value;
  const grid = document.getElementById("watched-grid");

  const filtered = watchedMovies.filter(m => {
    const matchGenre = genreFilter === "全部" || m.genre === genreFilter;
    const matchCountry = countryFilter === "全部" || m.country === countryFilter;
    return matchGenre && matchCountry;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">目前沒有符合條件的電影明信片。</div>`;
    return;
  }

  grid.innerHTML = filtered.map(m => {
    const coverHtml = m.cover
      ? `<div class="postcard-cover" style="background:${m.color}"><img src="${escapeHtml(m.cover)}" alt="${escapeHtml(m.title)}" onerror="console.error('海報載入失敗:', this.src); this.style.display='none';"></div>`
      : `<div class="postcard-cover" style="background:${m.color}">
           <span class="postcard-stamp-overlay">${escapeHtml(m.country)} · ${escapeHtml(m.genre)}</span>
         </div>`;

    return `
      <article class="postcard" onclick="openWatchedModal('${m.id}')" title="點擊查看簡介與主題曲">
        ${coverHtml}
        <div class="postcard-caption">
          <div class="postcard-title">${escapeHtml(m.title)}</div>
          <div class="postcard-synopsis">${escapeHtml(m.desc || "點擊查看完整簡介與電影主題曲。")}</div>
          <div class="postcard-footer">
            <span class="rating">${"★".repeat(m.rating)}</span>
            <button class="btn btn-danger btn-sm" onclick="deleteWatchedMovie('${m.id}', event)">刪除</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

window.openWatchedModal = function(id) {
  const movie = watchedMovies.find(m => m.id === id);
  if (movie) openMovieModal(movie);
};

function renderHistory() {
  const moodFilter = document.getElementById("history-filter-mood").value;
  const countryFilter = document.getElementById("history-filter-country").value;
  const list = document.getElementById("history-list");

  const filtered = historyRecords.filter(r => {
    const matchMood = moodFilter === "全部" || r.inputs.mood === moodFilter;
    const matchCountry = countryFilter === "全部" || r.country === countryFilter;
    return matchMood && matchCountry;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state">尚無推薦紀錄。快去「今日推薦」產生並儲存你的第一筆紀錄吧！</div>`;
    return;
  }

  list.innerHTML = filtered.map(r => `
    <div class="history-item">
      <div class="history-main">
        <div class="history-header">
          <span class="history-title">🎬 ${escapeHtml(r.movieTitle)}</span>
          <span class="tag">${escapeHtml(r.country)}</span>
          <span class="tag">${escapeHtml(r.genre)}</span>
          <span class="history-date">${escapeHtml(r.date)}</span>
        </div>
        <div class="history-inputs">
          <span class="tag">心情：${escapeHtml(r.inputs.mood)}</span>
          <span class="tag">天氣：${escapeHtml(r.inputs.weather)}</span>
          <span class="tag">節日：${escapeHtml(r.inputs.holiday)}</span>
          <span class="tag">偏好類型：${escapeHtml(r.inputs.genre)}</span>
        </div>
        ${r.inputs.event ? `<div class="history-note">發生的事：${escapeHtml(r.inputs.event)}</div>` : ""}
        ${r.inputs.favorite ? `<div class="history-note">喜歡的電影/小說：${escapeHtml(r.inputs.favorite)}</div>` : ""}
      </div>
      <div>
        <button class="btn btn-danger btn-sm" onclick="deleteHistoryRecord('${r.id}')">刪除</button>
      </div>
    </div>
  `).join("");
}

// ===== 統計計算與渲染 =====
function renderStats() {
  document.getElementById("stat-total-watched").textContent = watchedMovies.length;
  document.getElementById("stat-total-history").textContent = historyRecords.length;

  const allMovies = [
    ...watchedMovies.map(m => ({ country: m.country, genre: m.genre })),
    ...historyRecords.map(r => ({ country: r.country, genre: r.genre }))
  ];

  const countryCounts = countBy(allMovies, item => item.country);
  const genreCounts = countBy(allMovies, item => item.genre);
  const moodCounts = countBy(historyRecords, item => item.inputs.mood);
  const weatherCounts = countBy(historyRecords, item => item.inputs.weather);

  document.getElementById("stat-total-countries").textContent = Object.keys(countryCounts).length;

  renderBarChart("stat-country-chart", countryCounts, "尚無國家資料");
  renderBarChart("stat-genre-chart", genreCounts, "尚無類型資料");
  renderBarChart("stat-mood-chart", moodCounts, "尚無心情紀錄");
  renderBarChart("stat-weather-chart", weatherCounts, "尚無天氣紀錄");
}

function countBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const key = keyFn(item) || "未知";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function renderBarChart(containerId, countsObj, emptyText) {
  const container = document.getElementById(containerId);
  const entries = Object.entries(countsObj).sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    container.innerHTML = `<div class="empty-state">${emptyText}</div>`;
    return;
  }

  const maxVal = entries[0][1];
  const total = entries.reduce((sum, [, c]) => sum + c, 0);

  container.innerHTML = entries.map(([label, count]) => {
    const widthPct = Math.round((count / maxVal) * 100);
    const sharePct = Math.round((count / total) * 100);
    return `
      <div class="bar-row">
        <span class="bar-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${widthPct}%"></div>
        </div>
        <span class="bar-count">${count} (${sharePct}%)</span>
      </div>
    `;
  }).join("");
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add("hidden"), 2500);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


async function hydrateAllRecommendationPosters() {
  const cache = getTmdbCache();
  await Promise.all(
    MOVIE_DB.map(async (movie) => {
      const key = movie.title.trim().toLowerCase();
      if (!movie.cover && cache[key] && cache[key].poster) {
        movie.cover = cache[key].poster;
      }
      if (!movie.cover) {
        const info = await fetchMovieFromTMDB(movie.title);
        if (info && info.poster) {
          movie.cover = info.poster;
        }
      }
      if (currentRec && currentRec.movie && currentRec.movie.id === movie.id && movie.cover && !currentRec.movie.cover) {
        currentRec.movie.cover = movie.cover;
        renderRecommendationResult();
      }
    })
  );
  console.log("✅ 全部推薦電影海報已預先載入完成！");
}
