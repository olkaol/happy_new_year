const $ = (id) => document.getElementById(id);
const c = $("canvas"),
  ctx = c.getContext("2d", { alpha: false });
const images = {};
let ready = false;
const rooms = new Map(WORLD.rooms.map((r) => [r.id, r]));
let player = { x: WORLD.spawn[0], y: WORLD.spawn[1], dir: "front", frame: 0 };
let day1 = true,
  overview = false,
  zoom = 0.8,
  debug = false,
  showMarkers = false,
  activeRoom = "lobby",
  seated = null,
  selectedMarker = null,
  lastPrompt = "";
let cam = { x: player.x, y: player.y },
  keys = new Set(),
  last = 0,
  walk = 0,
  scale = 1,
  worldView = { x: 0, y: 0 };
const T = WORLD.tile,
  W = WORLD.gridWidth,
  H = WORLD.gridHeight;
const lists = WORLD.rooms.filter(
  (r) => !["main", "lower", "connector"].includes(r.id),
);
const standingActors = new Set([
  "robot",
  "colleague",
  "sysadmin",
  "ded_moroz",
  "ghost",
]);
const solidActors = WORLD.objects.filter(
  (actor) => standingActors.has(actor.asset) && actor.asset !== "ghost",
);
function actorFeet(actor) {
  const [x, y, w, h] = actor.draw;
  return { x: x + w / 2, y: y + (h * 61) / 64 };
}
const objectsById = new Map(WORLD.objects.map((o) => [o.id, o]));
const seatsById = new Map(WORLD.seats.map((s) => [s.id, s]));
const doorsById = new Map(WORLD.doors.map((d) => [d.id, d]));
const markerColors = {
  interaction: "#60d4ae",
  seat: "#6bbcf5",
  story: "#f2bf6e",
  decor: "#aaa4ba",
};
const stats = {
  sources: new Set(gameState.sources),
  energy: Number.isFinite(gameState.energy) ? Math.max(0, gameState.energy) : 0,
};
let statsOpen = false;
function statsValues() {
  return {
    atmosphere: Math.floor((stats.sources.size / 3) * 100),
    sources: stats.sources.size,
    energy: stats.energy,
  };
}
function drawStats() {
  const v = statsValues();
  $("atmosValue").textContent = v.atmosphere + "%";
  $("atmosBar").style.width = v.atmosphere + "%";
  $("sourceValue").textContent = v.sources + "/3";
  if ($("hudEnergy")) {
    $("hudEnergy").textContent = v.energy;
    updateCharmixHud();
  }
  for (let i = 0; i < 3; i++)
    $("source" + i).classList.toggle("on", i < v.sources);
}
function recordSource(id) {
  if (!id || stats.sources.has(id) || stats.sources.size >= 3) return false;
  stats.sources.add(id);
  drawStats();
  return true;
}
function changeEnergy(delta) {
  stats.energy = Math.max(0, stats.energy + delta);
  if (delta > 0) notify("+" + delta, "energy");
  checkpoint();
  drawStats();
  return stats.energy;
}
function openStats() {
  statsOpen = true;
  keys.clear();
  drawStats();
  $("statsAchievement").hidden = !canClaimAchievement();
  $("statsOverlay").classList.add("open");
  $("statsClose").focus();
}
function closeStats() {
  statsOpen = false;
  $("statsOverlay").classList.remove("open");
  keys.clear();
  c.focus();
}
$("statsClose").onclick = closeStats;
$("statsAchievement").onclick = () => {
  closeStats();
  openAchievement();
};
function visible(id) {
  const actor = objectsById.get(id)?.asset;
  if (actor === "sysadmin" && gameState.quest03?.arrivalDone) return true;
  if (actor === "sysadmin" && gameState.quest01?.workshopAccessGranted)
    return false;
  if (actor === "ded_moroz")
    return gameState.events.includes("ded_moroz_visible");
  return (
    !day1 ||
    !["sysadmin", "ghost", "ded_moroz"].includes(actor) ||
    gameState.events.includes(actor + "_visible")
  );
}
function checkpoint() {
  if (!ready || dev) return;
  const position = seated?.returnPoint ?? [player.x, player.y];
  Object.assign(gameState, {
    position,
    energy: stats.energy,
    sources: [...stats.sources],
  });
  saveGame();
}
window.addEventListener("pagehide", checkpoint);
document.addEventListener("visibilitychange", checkpoint);
setInterval(checkpoint, 2000);
