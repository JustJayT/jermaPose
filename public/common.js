// Shared bits: YouTube links, times, the YouTube player, and cropped live previews.
const $ = id => document.getElementById(id);

function youtubeId(text) {
  const s = String(text || "").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith("http") ? s : "https://" + s);
    if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12);
    if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
    const m = u.pathname.match(/\/(?:live|shorts|embed|v)\/([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  } catch (e) { /* not a link */ }
  return null;
}

function fmtTime(t) {
  t = Math.max(0, Math.round(t * 10) / 10);
  const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = (t % 60).toFixed(1).padStart(4, "0");
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + s;
}

function parseTime(s) {
  const p = String(s).trim().split(":").map(Number);
  if (!p.length || p.some(x => !isFinite(x))) return null;
  return p.reduce((acc, x) => acc * 60 + x, 0);
}

let ytReady = null;
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise(resolve => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(window.YT); };
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s);
  });
  return ytReady;
}

// A tile showing just the cropped part of a clip: a still until you hover, then the video itself, muted, looping the clip.
function clipTile(clip, width) {
  const box = clip.box || [0, 0, 1, 1];
  const bw = (box[2] - box[0]) * 16, bh = (box[3] - box[1]) * 9;
  const aspect = Math.min(Math.max(bh / bw, 0.35), 2.2);
  const tile = document.createElement("div");
  tile.className = "tile";
  tile.style.width = width + "px"; tile.style.height = Math.round(width * aspect) + "px";
  // the whole 16:9 video, sized and shifted so the crop box fills the tile
  const fullW = width / (box[2] - box[0]), fullH = fullW * 9 / 16;
  const place = el => { el.style.width = fullW + "px"; el.style.height = fullH + "px"; el.style.left = (-box[0] * fullW) + "px";
                        el.style.top = (-box[1] * fullH + (width * aspect - (box[3] - box[1]) * fullH) / 2) + "px"; };
  const img = document.createElement("img");
  img.className = "full"; img.alt = ""; img.loading = "lazy";
  img.src = `https://i.ytimg.com/vi/${clip.video}/mqdefault.jpg`;
  place(img); tile.appendChild(img);
  const badge = document.createElement("div");
  badge.className = "badge"; badge.textContent = `${fmtTime(clip.start)}–${fmtTime(clip.end)}`;
  tile.appendChild(badge);
  let player = null, holder = null, timer = null;
  const stop = () => {
    clearInterval(timer); timer = null;
    if (player) { try { player.destroy(); } catch (e) {} player = null; }
    if (holder) { holder.remove(); holder = null; }
  };
  tile.addEventListener("mouseenter", () => {
    loadYT().then(YT => {
      if (!tile.matches(":hover") || player) return;
      holder = document.createElement("div"); holder.className = "full"; place(holder);
      const inner = document.createElement("div"); holder.appendChild(inner);
      tile.insertBefore(holder, badge);
      player = new YT.Player(inner, {
        videoId: clip.video, width: fullW, height: fullH,
        playerVars: { start: Math.floor(clip.start), autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, disablekb: 1, modestbranding: 1 },
        events: {
          onReady: e => { e.target.mute(); e.target.seekTo(clip.start, true); e.target.playVideo(); },
          onError: () => { stop(); const er = document.createElement("div"); er.className = "err";
                           er.textContent = "This video can't be played here (embedding is off)."; tile.appendChild(er); },
        },
      });
      timer = setInterval(() => {                       // loop just the clip
        try { if (player && player.getCurrentTime && player.getCurrentTime() >= clip.end) player.seekTo(clip.start, true); } catch (e) {}
      }, 200);
    });
  });
  tile.addEventListener("mouseleave", stop);
  return tile;
}

function store(key, value) {
  try { if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null"); localStorage.setItem(key, JSON.stringify(value)); }
  catch (e) { return null; }
}
