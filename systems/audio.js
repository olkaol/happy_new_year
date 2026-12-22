const key = "uks.floor.sound";
let settings = { volume: 0.2, muted: false };
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (Number.isFinite(saved?.volume))
    settings = { volume: Math.max(0, Math.min(1, saved.volume)), muted: saved.muted === true };
} catch {}

const background = new Audio();
const effect = new Audio();
const celebration = new Audio();
for (const audio of [background, effect, celebration]) audio.preload = "none";
background.loop = true;

let day = 1;
let unlocked = false;
let currentDay;
let musicGain = 0;
let fadeFrame;
let effectGain = 0.45;
function refresh() {
  const volume = settings.muted ? 0 : settings.volume;
  background.volume = volume * 0.25 * musicGain;
  effect.volume = volume * effectGain;
  celebration.volume = volume * 0.25;
  background.muted = effect.muted = celebration.muted = settings.muted;
}
function fade(to, complete = () => {}) {
  cancelAnimationFrame(fadeFrame);
  const from = musicGain;
  const start = performance.now();
  function frame(now) {
    const progress = Math.max(0, Math.min(1, (now - start) / 420));
    musicGain = from + (to - from) * progress;
    refresh();
    if (progress === 1) complete();
    else fadeFrame = requestAnimationFrame(frame);
  }
  fadeFrame = requestAnimationFrame(frame);
}
function play(audio, file) {
  audio.dataset.track = file;
  audio.src = globalThis.bundledAudio?.[file] ?? "assets/audio/" + file + ".mp3";
  return audio.play().catch(() => {});
}
function updateMusic() {
  if (!unlocked || currentDay === day) return;
  const next = day;
  const start = () => {
    background.pause();
    currentDay = next;
    play(background, "quest" + next + "_music");
    fade(1);
  };
  if (background.paused) start();
  else fade(0, start);
}
for (const event of ["pointerdown", "keydown"])
  window.addEventListener(event, () => {
    if (unlocked) return;
    unlocked = true;
    updateMusic();
  }, { capture: true });

export const gameAudio = {
  day(next) {
    if (next === day) return;
    day = next;
    updateMusic();
  },
  effect(name) {
    if (!unlocked || settings.muted || settings.volume === 0) return;
    if (effect.dataset.track === name && !effect.paused) return;
    effectGain = name === "error" ? 0.26 : 0.45;
    refresh();
    effect.pause();
    return play(effect, name);
  },
  glow() {
    if (unlocked && !settings.muted && settings.volume > 0)
      play(celebration, "tree_glow");
  },
};

export function mountAudioControls() {
  const controls = document.createElement("section");
  controls.className = "audio-controls";
  controls.innerHTML = '<button type="button" aria-pressed="false"></button>' +
    '<label><span>Громкость</span><input type="range" min="0" max="100" aria-label="Громкость"></label>';
  const button = controls.querySelector("button");
  const slider = controls.querySelector("input");
  function display() {
    button.textContent = settings.muted ? "Включить звук" : "Выключить звук";
    button.setAttribute("aria-pressed", String(settings.muted));
    slider.value = Math.round(settings.volume * 100);
  }
  function save() {
    refresh();
    display();
    try { localStorage.setItem(key, JSON.stringify(settings)); } catch {}
  }
  button.onclick = () => {
    settings.muted = !settings.muted;
    save();
  };
  slider.oninput = () => {
    settings.volume = Number(slider.value) / 100;
    settings.muted = false;
    save();
  };
  display();
  refresh();
  document.body.append(controls);
}
