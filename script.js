const tracks = [
  { title:"Neon Rush", artist:"Echo Originals", genre:"EDM / Electro", duration:150, bpm:124, melody:[659.25,783.99,987.77,783.99,659.25,587.33,659.25,783.99,880,783.99,659.25,587.33,523.25,587.33,659.25,783.99], bass:[82.41,82.41,98,98,73.42,73.42,110,110], chords:[[261.63,329.63,392],[220,261.63,329.63],[246.94,293.66,369.99],[196,246.94,293.66]], wave:"sawtooth", symbol:"ϟ", theme:"art-one", thumb:"thumb-one" },
  { title:"Skyline", artist:"Echo Originals", genre:"Melodic House", duration:162, bpm:116, melody:[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,987.77,880,783.99,659.25,587.33], bass:[65.41,65.41,77.78,77.78,87.31,87.31,73.42,73.42], chords:[[261.63,329.63,392],[293.66,349.23,440],[220,261.63,329.63],[246.94,293.66,369.99]], wave:"triangle", symbol:"✦", theme:"art-two", thumb:"thumb-two" },
  { title:"Afterglow", artist:"Echo Originals", genre:"Future Bass", duration:156, bpm:108, melody:[587.33,698.46,880,1046.5,880,698.46,659.25,783.99,987.77,1174.66,987.77,783.99,698.46,659.25,587.33,523.25], bass:[73.42,73.42,87.31,87.31,65.41,65.41,98,98], chords:[[293.66,349.23,440],[261.63,329.63,392],[220,261.63,329.63],[246.94,293.66,369.99]], wave:"sine", symbol:"☼", theme:"art-three", thumb:"thumb-three" }
];

const $ = (id) => document.getElementById(id);
const state = { context:null, master:null, noiseBuffer:null, nodes:[], timer:null, startedAt:0, offset:0, playing:false, current:0, volume:0.7, muted:false, autoplay:true, shuffle:false, repeat:false, nextSubstep:0, liked:[false,false,false] };
const formatTime = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  return Math.floor(safe / 60) + ":" + String(safe % 60).padStart(2, "0");
};
let toastTimer;
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
}
function track() { return tracks[state.current]; }
function elapsed() {
  return state.playing ? Math.min(track().duration, state.offset + (performance.now() - state.startedAt) / 1000) : state.offset;
}
function renderPlaylist() {
  $("playlistList").innerHTML = tracks.map((item, index) =>
    '<button class="playlist-item ' + (index === state.current ? "active" : "") + '" data-track="' + index + '" type="button" aria-label="Play ' + item.title + '" aria-current="' + (index === state.current) + '">' +
    '<span class="track-thumb ' + item.thumb + '">' + item.symbol + '</span><span><span class="song-title">' + item.title + '</span><span class="song-artist">' + item.genre + ' · ' + item.artist + '</span></span>' +
    '<span class="song-duration">' + formatTime(item.duration) + '</span><span class="track-state">' + (index === state.current && state.playing ? "♫" : "·") + '</span></button>'
  ).join("");
}
function renderTrack() {
  const item = track();
  $("trackTitle").textContent = item.title;
  $("trackArtist").textContent = item.artist + " · " + item.genre;
  $("duration").textContent = formatTime(item.duration);
  $("albumArt").className = "album-art " + item.theme;
  $("artSymbol").textContent = item.symbol;
  $("artNumber").textContent = String(state.current + 1).padStart(2, "0");
  $("likeButton").classList.toggle("active", state.liked[state.current]);
  $("likeButton").textContent = state.liked[state.current] ? "♥" : "♡";
  $("likeButton").setAttribute("aria-pressed", String(state.liked[state.current]));
  renderPlaylist();
  updateProgress();
}
function updateProgress() {
  const percent = Math.min(100, elapsed() / track().duration * 100);
  $("seekBar").value = percent;
  $("seekBar").style.setProperty("--progress", percent + "%");
  $("currentTime").textContent = formatTime(elapsed());
  $("playIcon").textContent = state.playing ? "Ⅱ" : "▶";
  $("playButton").setAttribute("aria-label", state.playing ? "Pause" : "Play");
  $("playingIndicator").classList.toggle("is-playing", state.playing);
  $("volumeBar").value = state.muted ? 0 : state.volume * 100;
  $("volumeBar").style.setProperty("--progress", (state.muted ? 0 : state.volume * 100) + "%");
  $("muteButton").textContent = state.muted ? "Muted" : Math.round(state.volume * 100) + "%";
  $("volumeIcon").textContent = state.muted || state.volume === 0 ? "♪̸" : "♪";
}
function ensureAudio() {
  if (!state.context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) { showToast("Audio is not supported. Try Chrome or Edge."); return false; }
    state.context = new AudioContextClass();
    state.master = state.context.createGain();
    state.master.gain.value = state.muted ? 0 : state.volume;
    state.master.connect(state.context.destination);
    state.noiseBuffer = state.context.createBuffer(1, Math.floor(state.context.sampleRate * 0.2), state.context.sampleRate);
    const data = state.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return true;
}
function registerNode(node) {
  state.nodes.push(node);
  node.addEventListener("ended", () => { state.nodes = state.nodes.filter((item) => item !== node); }, { once:true });
}
function stopAudio() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  state.nodes.forEach((node) => { try { node.stop(); } catch (_) {} });
  state.nodes = [];
}
function tone(frequency, when, duration, options) {
  const oscillator = state.context.createOscillator();
  const envelope = state.context.createGain();
  oscillator.type = options.wave || "sine";
  oscillator.frequency.setValueAtTime(frequency, when);
  if (options.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, when + duration);
  envelope.gain.setValueAtTime(0.0001, when);
  envelope.gain.exponentialRampToValueAtTime(options.volume || 0.08, when + Math.min(0.018, duration / 4));
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  oscillator.connect(envelope);
  envelope.connect(state.master);
  oscillator.start(when);
  oscillator.stop(when + duration + 0.01);
  registerNode(oscillator);
}
function noise(when, duration, volume, filterType, frequency) {
  const source = state.context.createBufferSource();
  const filter = state.context.createBiquadFilter();
  const envelope = state.context.createGain();
  source.buffer = state.noiseBuffer;
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, when);
  envelope.gain.setValueAtTime(volume, when);
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(state.master);
  source.start(when);
  source.stop(when + duration + 0.01);
  registerNode(source);
}
function scheduleSubstep(step, when) {
  const item = track();
  const beat = 60 / item.bpm;
  const beatIndex = Math.floor(step / 2);
  const halfBeat = step % 2;
  const barBeat = beatIndex % 4;
  if (halfBeat === 0) {
    tone(item.bass[beatIndex % item.bass.length], when, beat * 0.82, { wave:"triangle", volume:0.12 });
    if (barBeat === 0 || barBeat === 2) tone(145, when, 0.16, { endFrequency:48, volume:0.34 });
    else noise(when, 0.15, 0.12, "bandpass", 1800);
    tone(item.melody[beatIndex % item.melody.length], when, beat * 0.48, { wave:item.wave, volume:0.055 });
    if (barBeat === 0) {
      const chord = item.chords[Math.floor(beatIndex / 4) % item.chords.length];
      chord.forEach((frequency) => tone(frequency, when, beat * 3.6, { wave:"sine", volume:0.018 }));
    }
  }
  noise(when, 0.045, halfBeat === 0 ? 0.035 : 0.022, "highpass", 7200);
}
function scheduleAudio() {
  const item = track();
  const subdivision = (60 / item.bpm) / 2;
  const now = elapsed();
  const lastStep = Math.floor(Math.min(item.duration, now + 0.14) / subdivision);
  while (state.nextSubstep <= lastStep) {
    const noteTime = state.nextSubstep * subdivision;
    if (noteTime >= state.offset && noteTime < item.duration) {
      const when = state.context.currentTime + Math.max(0, noteTime - now);
      scheduleSubstep(state.nextSubstep, when);
    }
    state.nextSubstep++;
  }
}
async function play() {
  if (!ensureAudio()) return;
  try { await state.context.resume(); }
  catch (_) { showToast("Could not start audio. Check browser audio settings."); return; }
  if (state.offset >= track().duration) state.offset = 0;
  state.playing = true;
  state.startedAt = performance.now();
  state.nextSubstep = Math.floor(state.offset / ((60 / track().bpm) / 2));
  state.master.gain.setTargetAtTime(state.muted ? 0 : state.volume, state.context.currentTime, 0.025);
  stopAudio();
  scheduleAudio();
  state.timer = setInterval(() => {
    if (!state.playing) return;
    if (elapsed() >= track().duration) {
      stopAudio();
      state.playing = false;
      state.offset = 0;
      if (state.repeat) play();
      else if (state.autoplay) changeTrack(1, true);
      else { updateProgress(); renderPlaylist(); }
      return;
    }
    scheduleAudio();
    updateProgress();
    renderPlaylist();
  }, 25);
  updateProgress();
  renderPlaylist();
}
function pause() {
  if (!state.playing) return;
  state.offset = elapsed();
  state.playing = false;
  stopAudio();
  updateProgress();
  renderPlaylist();
}
function togglePlay() { if (state.playing) pause(); else play(); }
function changeTrack(direction, forcePlay) {
  let next;
  if (state.shuffle && tracks.length > 1) {
    do { next = Math.floor(Math.random() * tracks.length); } while (next === state.current);
  } else next = (state.current + direction + tracks.length) % tracks.length;
  const resume = state.playing || Boolean(forcePlay);
  stopAudio();
  state.playing = false;
  state.offset = 0;
  state.current = next;
  renderTrack();
  if (resume) play();
}
function selectTrack(index) {
  if (!Number.isInteger(index) || index < 0 || index >= tracks.length) return;
  if (index === state.current) { togglePlay(); return; }
  stopAudio();
  state.playing = false;
  state.current = index;
  state.offset = 0;
  renderTrack();
  play();
}

$("playButton").addEventListener("click", togglePlay);
$("previousButton").addEventListener("click", () => {
  if (elapsed() > 3) {
    const resume = state.playing;
    if (resume) pause();
    state.offset = 0;
    if (resume) play(); else updateProgress();
  } else changeTrack(-1);
});
$("nextButton").addEventListener("click", () => changeTrack(1));
$("playlistList").addEventListener("click", (event) => {
  const item = event.target.closest("[data-track]");
  if (item) selectTrack(Number(item.dataset.track));
});
$("seekBar").addEventListener("input", (event) => {
  const value = Number(event.target.value);
  $("currentTime").textContent = formatTime(track().duration * value / 100);
  event.target.style.setProperty("--progress", value + "%");
});
$("seekBar").addEventListener("change", (event) => {
  const resume = state.playing;
  if (resume) pause();
  state.offset = track().duration * Number(event.target.value) / 100;
  if (resume) play(); else updateProgress();
});
$("volumeBar").addEventListener("input", (event) => {
  state.volume = Number(event.target.value) / 100;
  state.muted = state.volume === 0;
  if (state.master) state.master.gain.setTargetAtTime(state.muted ? 0 : state.volume, state.context.currentTime, 0.025);
  updateProgress();
});
$("muteButton").addEventListener("click", () => {
  if (state.muted && state.volume === 0) state.volume = 0.7;
  state.muted = !state.muted;
  if (state.master) state.master.gain.setTargetAtTime(state.muted ? 0 : state.volume, state.context.currentTime, 0.025);
  updateProgress();
});
$("likeButton").addEventListener("click", () => {
  state.liked[state.current] = !state.liked[state.current];
  $("likeButton").classList.toggle("active", state.liked[state.current]);
  $("likeButton").textContent = state.liked[state.current] ? "♥" : "♡";
  $("likeButton").setAttribute("aria-pressed", String(state.liked[state.current]));
  showToast(state.liked[state.current] ? "Added to favourites" : "Removed from favourites");
});
$("shuffleButton").addEventListener("click", () => {
  state.shuffle = !state.shuffle;
  $("shuffleButton").classList.toggle("active", state.shuffle);
  $("shuffleButton").setAttribute("aria-pressed", String(state.shuffle));
  showToast(state.shuffle ? "Shuffle enabled" : "Shuffle disabled");
});
$("repeatButton").addEventListener("click", () => {
  state.repeat = !state.repeat;
  $("repeatButton").classList.toggle("active", state.repeat);
  $("repeatButton").setAttribute("aria-pressed", String(state.repeat));
  $("repeatButton").setAttribute("aria-label", state.repeat ? "Repeat on" : "Repeat off");
  showToast(state.repeat ? "Repeat enabled" : "Repeat disabled");
});
$("autoplayButton").addEventListener("click", () => {
  state.autoplay = !state.autoplay;
  $("autoplayButton").setAttribute("aria-pressed", String(state.autoplay));
  $("autoplayButton").innerHTML = '<span class="autoplay-dot"></span> Autoplay ' + (state.autoplay ? "on" : "off");
});
$("themeHint").addEventListener("click", () => showToast("Echo Player · Original EDM-inspired tracks created for this project"));
document.addEventListener("keydown", (event) => {
  const active = document.activeElement;
  const tag = active && active.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || (active && active.isContentEditable);
  if (event.code === "Space" && !typing && tag !== "BUTTON") { event.preventDefault(); togglePlay(); }
  else if (event.code === "ArrowRight" && event.altKey) { event.preventDefault(); changeTrack(1); }
  else if (event.code === "ArrowLeft" && event.altKey) { event.preventDefault(); changeTrack(-1); }
});
renderTrack();
updateProgress();
