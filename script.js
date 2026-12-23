const tracks = [
  { title: "Golden Hour", artist: "Echo Collective", duration: 120, bpm: 92, notes: [392,440,523.25,587.33,523.25,440,349.23,392,440,523.25,659.25,587.33,523.25,440,392,349.23], wave: "sine", symbol: "✳", theme: "art-one", thumb: "thumb-one", color: "#f2a45f" },
  { title: "Coastal Drive", artist: "The Daydreamers", duration: 148, bpm: 104, notes: [261.63,329.63,392,493.88,392,329.63,293.66,349.23,440,523.25,440,349.23,261.63,329.63,392,440], wave: "triangle", symbol: "☼", theme: "art-two", thumb: "thumb-two", color: "#6cc9b4" },
  { title: "Midnight Bloom", artist: "Nova Lane", duration: 136, bpm: 84, notes: [293.66,349.23,440,587.33,523.25,440,349.23,293.66,261.63,349.23,392,523.25,440,392,349.23,293.66], wave: "sine", symbol: "✺", theme: "art-three", thumb: "thumb-three", color: "#c6a6f2" }
];

const $ = (id) => document.getElementById(id);
const audioState = { context: null, master: null, activeNodes: [], timer: null, startedAt: 0, offset: 0, playing: false, current: 0, volume: 0.7, muted: false, autoplay: true, shuffle: false, repeat: false, seeking: false, nextStep: 0, liked: false };
const formatTime = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};
let toastTimer;

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function currentTrack() { return tracks[audioState.current]; }
function elapsedTime() {
  return audioState.playing ? Math.min(currentTrack().duration, audioState.offset + (performance.now() - audioState.startedAt) / 1000) : audioState.offset;
}

function renderPlaylist() {
  $("playlistList").innerHTML = tracks.map((track, index) => `
    <button class="playlist-item ${index === audioState.current ? "active" : ""}" data-track="${index}" type="button" aria-label="Play ${track.title}" aria-current="${index === audioState.current ? "true" : "false"}">
      <span class="track-thumb ${track.thumb}">${track.symbol}</span>
      <span><span class="song-title">${track.title}</span><span class="song-artist">${track.artist}</span></span>
      <span class="song-duration">${formatTime(track.duration)}</span>
      <span class="track-state">${index === audioState.current && audioState.playing ? "♫" : "·"}</span>
    </button>`).join("");
}

function renderTrack() {
  const track = currentTrack();
  $("trackTitle").textContent = track.title;
  $("trackArtist").textContent = track.artist;
  $("duration").textContent = formatTime(track.duration);
  $("albumArt").className = `album-art ${track.theme}`;
  $("artSymbol").textContent = track.symbol;
  $("artNumber").textContent = String(audioState.current + 1).padStart(2, "0");
  $("likeButton").classList.toggle("active", audioState.liked);
  $("likeButton").textContent = audioState.liked ? "♥" : "♡";
  $("likeButton").setAttribute("aria-pressed", String(audioState.liked));
  renderPlaylist();
  updateProgress();
}

function updateProgress() {
  const track = currentTrack();
  const elapsed = elapsedTime();
  const percent = (elapsed / track.duration) * 100;
  $("seekBar").value = percent;
  $("seekBar").style.setProperty("--progress", `${percent}%`);
  $("currentTime").textContent = formatTime(elapsed);
  $("playIcon").textContent = audioState.playing ? "Ⅱ" : "▶";
  $("playButton").setAttribute("aria-label", audioState.playing ? "Pause" : "Play");
  $("playingIndicator").classList.toggle("is-playing", audioState.playing);
  $("volumeBar").value = audioState.muted ? 0 : audioState.volume * 100;
  $("volumeBar").style.setProperty("--progress", `${audioState.muted ? 0 : audioState.volume * 100}%`);
  $("muteButton").textContent = audioState.muted ? "Muted" : `${Math.round(audioState.volume * 100)}%`;
  $("volumeIcon").textContent = audioState.muted || audioState.volume === 0 ? "♪̸" : "♪";
}

function ensureAudio() {
  if (!audioState.context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      showToast("Audio playback is not supported in this browser.");
      return false;
    }
    audioState.context = new AudioContextClass();
    audioState.master = audioState.context.createGain();
    audioState.master.gain.value = audioState.volume;
    audioState.master.connect(audioState.context.destination);
  }
  return true;
}

function stopScheduledAudio() {
  if (audioState.timer) clearInterval(audioState.timer);
  audioState.timer = null;
  audioState.activeNodes.forEach((item) => {
    try { item.node.stop(); } catch (_) {}
  });
  audioState.activeNodes = [];
}

function scheduleNotes() {
  const ctx = audioState.context;
  const track = currentTrack();
  const beat = 60 / track.bpm;
  const loopLength = track.notes.length * beat;
  const nowElapsed = elapsedTime();
  const lookAhead = 0.22;
  const endAt = Math.min(track.duration, nowElapsed + lookAhead);
  const firstStep = Math.max(Math.floor(nowElapsed / beat), audioState.nextStep);
  const lastStep = Math.floor(endAt / beat);

  for (let step = firstStep; step <= lastStep; step++) {
    const noteTime = step * beat;
    if (noteTime < audioState.offset || noteTime >= track.duration) continue;
    const when = ctx.currentTime + Math.max(0, noteTime - nowElapsed);
    const frequency = track.notes[step % track.notes.length];
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = track.wave;
    oscillator.frequency.setValueAtTime(frequency, when);
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(0.13, when + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + beat * 0.78);
    oscillator.connect(envelope);
    envelope.connect(audioState.master);
    oscillator.start(when);
    oscillator.stop(when + beat * 0.8);
    audioState.activeNodes.push({ node: oscillator, endTime: when + beat * 0.8 });
  }
  if (firstStep <= lastStep) audioState.nextStep = lastStep + 1;
  audioState.activeNodes = audioState.activeNodes.filter((item) => item.endTime > ctx.currentTime);
}

async function play() {
  if (!ensureAudio()) return;
  try { await audioState.context.resume(); } catch (_) { showToast("Could not start audio. Check your browser settings."); return; }
  if (audioState.offset >= currentTrack().duration) audioState.offset = 0;
  audioState.playing = true;
  audioState.startedAt = performance.now();
  audioState.nextStep = Math.floor(audioState.offset / (60 / currentTrack().bpm));
  audioState.master.gain.setTargetAtTime(audioState.muted ? 0 : audioState.volume, audioState.context.currentTime, 0.03);
  stopScheduledAudio();
  scheduleNotes();
  audioState.timer = setInterval(() => {
    if (!audioState.playing) return;
    if (elapsedTime() >= currentTrack().duration) {
      stopScheduledAudio();
      audioState.playing = false;
      audioState.offset = 0;
      if (audioState.repeat) play();
      else if (audioState.autoplay) changeTrack(1, true);
      else updateProgress();
      renderPlaylist();
      return;
    }
    scheduleNotes();
    updateProgress();
    renderPlaylist();
  }, 100);
  updateProgress();
  renderPlaylist();
}

function pause() {
  if (!audioState.playing) return;
  audioState.offset = elapsedTime();
  audioState.playing = false;
  stopScheduledAudio();
  updateProgress();
  renderPlaylist();
}

function togglePlay() { audioState.playing ? pause() : play(); }

function changeTrack(direction, forcePlay = false) {
  let next;
  if (audioState.shuffle && tracks.length > 1) {
    do { next = Math.floor(Math.random() * tracks.length); } while (next === audioState.current);
  } else {
    next = (audioState.current + direction + tracks.length) % tracks.length;
  }
  const wasPlaying = audioState.playing || forcePlay;
  stopScheduledAudio();
  audioState.playing = false;
  audioState.offset = 0;
  audioState.current = next;
  renderTrack();
  if (wasPlaying) play();
}

function selectTrack(index) {
  if (index === audioState.current) { togglePlay(); return; }
  stopScheduledAudio();
  audioState.playing = false;
  audioState.current = index;
  audioState.offset = 0;
  renderTrack();
  play();
}

$("playButton").addEventListener("click", togglePlay);
$("previousButton").addEventListener("click", () => {
  if (elapsedTime() > 3) { audioState.offset = 0; if (audioState.playing) { pause(); play(); } else updateProgress(); }
  else changeTrack(-1);
});
$("nextButton").addEventListener("click", () => changeTrack(1));
$("playlistList").addEventListener("click", (event) => {
  const item = event.target.closest("[data-track]");
  if (item) selectTrack(Number(item.dataset.track));
});
$("seekBar").addEventListener("input", (event) => {
  audioState.seeking = true;
  const value = Number(event.target.value);
  $("currentTime").textContent = formatTime(currentTrack().duration * value / 100);
  event.target.style.setProperty("--progress", `${value}%`);
});
$("seekBar").addEventListener("change", (event) => {
  audioState.offset = currentTrack().duration * Number(event.target.value) / 100;
  audioState.seeking = false;
  if (audioState.playing) { pause(); play(); } else updateProgress();
});
$("volumeBar").addEventListener("input", (event) => {
  audioState.volume = Number(event.target.value) / 100;
  audioState.muted = audioState.volume === 0;
  if (audioState.master) audioState.master.gain.setTargetAtTime(audioState.muted ? 0 : audioState.volume, audioState.context.currentTime, 0.03);
  updateProgress();
});
$("muteButton").addEventListener("click", () => {
  audioState.muted = !audioState.muted;
  if (audioState.master) audioState.master.gain.setTargetAtTime(audioState.muted ? 0 : audioState.volume, audioState.context.currentTime, 0.03);
  updateProgress();
});
$("likeButton").addEventListener("click", () => {
  audioState.liked = !audioState.liked;
  $("likeButton").classList.toggle("active", audioState.liked);
  $("likeButton").textContent = audioState.liked ? "♥" : "♡";
  $("likeButton").setAttribute("aria-pressed", String(audioState.liked));
  showToast(audioState.liked ? "Added to favourites" : "Removed from favourites");
});
$("shuffleButton").addEventListener("click", () => {
  audioState.shuffle = !audioState.shuffle;
  $("shuffleButton").classList.toggle("active", audioState.shuffle);
  $("shuffleButton").setAttribute("aria-pressed", String(audioState.shuffle));
  showToast(audioState.shuffle ? "Shuffle enabled" : "Shuffle disabled");
});
$("repeatButton").addEventListener("click", () => {
  audioState.repeat = !audioState.repeat;
  $("repeatButton").classList.toggle("active", audioState.repeat);
  $("repeatButton").setAttribute("aria-pressed", String(audioState.repeat));
  $("repeatButton").setAttribute("aria-label", audioState.repeat ? "Repeat on" : "Repeat off");
  showToast(audioState.repeat ? "Repeat enabled" : "Repeat disabled");
});
$("autoplayButton").addEventListener("click", () => {
  audioState.autoplay = !audioState.autoplay;
  $("autoplayButton").setAttribute("aria-pressed", String(audioState.autoplay));
  $("autoplayButton").innerHTML = `<span class="autoplay-dot"></span> Autoplay ${audioState.autoplay ? "on" : "off"}`;
});
$("themeHint").addEventListener("click", () => showToast("Echo Player • Original browser-generated instrumental tracks"));
document.addEventListener("keydown", (event) => {
  if (event.code === "Space" && !["INPUT","TEXTAREA","BUTTON"].includes(document.activeElement.tagName)) {
    event.preventDefault(); togglePlay();
  } else if (event.code === "ArrowRight" && event.altKey) changeTrack(1);
  else if (event.code === "ArrowLeft" && event.altKey) changeTrack(-1);
});

renderTrack();
updateProgress();