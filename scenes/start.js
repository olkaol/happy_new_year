import { gameAudio, mountAudioControls } from "../systems/audio.js";
import { makeAvatar } from "../engine/avatar.js";
import { restore, persist, clearProgress } from "../systems/state.js";
import { applyEvents } from "../systems/access.js";
const params = new URLSearchParams(location.search);
const dev = false;
const stored = restore();
const save =
  dev && stored
    ? params.has("fresh")
      ? { version: 1, profile: stored.profile, events: [] }
      : structuredClone(stored)
    : stored;
let savingEnabled = !dev;
window.gameAudio = gameAudio;
gameAudio.day(save?.quest03 ? 3 : save?.quest02 ? 2 : 1);
mountAudioControls();
function restartRun() {
  if (dev) {
    const next = new URL(location.href);
    next.searchParams.set("fresh", "1");
    if (location.href === next.href) location.reload();
    else location.href = next.href;
    return true;
  }
  savingEnabled = false;
  try {
    clearProgress();
    location.reload();
    return true;
  } catch {
    savingEnabled = true;
    return false;
  }
}
const load = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw Error(path);
  return /\.(html|css)$/.test(path) ? response.text() : response.json();
};
async function enter(state) {
  gameLoading.show();
    const [
      questConfig,
      html,
      WORLD,
      SOURCES,
      config,
      dialogues,
      avatar,
      story,
      gallery,
      resonator,
      rewards,
      films,
      gratitude,
      uiStyles,
      uiText,
      quest02Config,
      quest02Dialogues,
      quest02Mail,
      quest02Snowmen,
      finalData,
    ] = await Promise.all([
      load("content/quests/quest_01.json"),
      load("scenes/office.html"),
      load("world/office.json"),
      load("assets/office.json"),
      load("content/activities.json"),
      load("content/dialogues/npc.json"),
      makeAvatar(state.profile),
      load("content/dialogues/quest_01.json"),
      load("content/puzzles/gallery.json"),
      load("content/puzzles/resonator.json"),
      load("content/rewards.json"),
      load("content/films.json"),
      load("content/gratitude.json"),
      load("scenes/ui-kit.css"),
      load("content/ui/quest_01.json"),
      load("content/quests/quest_02.json"),
      load("content/dialogues/quest_02.json"),
      load("content/puzzles/quest02_mail.json"),
      load("content/puzzles/quest02_snowmen.json"),
      Promise.all(
        Object.entries({
          days: "day_progression",
          quest: "quests/quest_03",
          dialogues: "dialogues/quest_03",
          plan: "puzzles/quest03_plan",
          star: "puzzles/quest03_star",
          rewards: "final_rewards",
          charmix: "charmix",
        }).map(async ([key, file]) => [
          key,
          await load("content/" + file + ".json"),
        ]),
      ).then(Object.fromEntries),
    ]);
    const baseline = structuredClone(WORLD);
    assureExplorationMarkers(WORLD);
    WORLD.markers = WORLD.markers.filter(
      (marker) => !["meeting_tv", "rest_tv"].includes(marker.action),
    );
    const visitor = quest02Config.visitor;
    WORLD.objects.push(visitor);
    WORLD.markers.push({
      id: visitor.id,
      x: visitor.x + visitor.w / 2,
      y: visitor.depth,
      room: visitor.room,
      category: "interaction",
      action: "ded_moroz",
      label: quest02Config.goals.guest,
      status: "ready",
    });
    const computer = WORLD.objects.find((o) => o.id === "tech_desk_120");
    WORLD.markers.push({
      id: computer.id,
      x: computer.x + computer.w / 2,
      y: computer.y + computer.h,
      room: computer.room,
      category: "interaction",
      action: "quest02_computer",
      label: "Рабочий компьютер",
      status: "ready",
    });
    Object.assign(
      WORLD.markers.find((m) => m.id === "meeting_table_h_80"),
      {
        action: "quest03_plan",
        category: "story",
        label: "Лист с планом подготовки",
        status: "ready",
      },
    );
    for (const item of finalData.charmix.items)
      WORLD.markers.push({
        id: "charmix_" + item.id,
        action: "charmix:" + item.id,
        room: item.room,
        x: item.position[0],
        y: item.position[1],
        label: "Подобрать шармикс",
        category: "interaction",
        status: "ready",
      });
    const assetURL = (path) =>
      globalThis.questBundledAssets?.[path] ?? "assets/quest01/" + path;
    const finalAsset = (path) =>
      path === "rewards/achievement_support.png"
        ? assetURL("ui/achievement_support.png")
        : (globalThis.questBundledAssets?.["final/" + path] ??
          "assets/final/" + path);
    applyEvents(WORLD, state.events);
    Object.assign(window, {
      WORLD,
      finalData,
      finalAsset,
      quest02Data: {
        config: quest02Config,
        dialogues: quest02Dialogues,
        mail: quest02Mail,
        snowmen: quest02Snowmen,
      },
      quest02Asset: (path) =>
        globalThis.questBundledAssets?.["quest02/" + path] ??
        "assets/quest02/" + path,
      questData: {
        config: { ...questConfig, book: gratitude.book, gratitudes: gratitude.prototypePages },
        dialogues: story,
        gallery,
        resonator,
        rewards,
        uiText,
      },
      questAsset: (path) =>
        path.startsWith("final/") ? finalAsset(path.slice(6)) : assetURL(path),
      applyQuestEvents(world, events) {
        for (const [i, room] of world.rooms.entries())
          room.locked = baseline.rooms[i].locked;
        for (const [i, door] of world.doors.entries()) {
          door.locked = baseline.doors[i].locked;
          door.hidden = baseline.doors[i].hidden;
        }
        applyEvents(world, events);
      },
      SOURCES,
      config: {
        ...config,
        ...rewards,
        movies: films,
        gratitude_pages: gratitude.prototypePages,
      },
      dialogues,
      avatar,
      dev,
      restartRun,
      gameState: state,
      saveGame: () => {
        if (savingEnabled) persist(state);
      },
    });
    const office = new DOMParser().parseFromString(html, "text/html");
    const startup = document.getElementById("startup");
    const persistentHead = new Set(["game-release-base", "startup-style", "audio-styles", "game-icon"]);
    for (const node of [...document.head.childNodes])
      if (!persistentHead.has(node.id)) node.remove();
    document.head.append(...office.head.childNodes);
    document.body.replaceChildren(startup, ...office.body.childNodes);
    document.body.classList.toggle("play", !dev);
    mountAudioControls();
    const style = document.createElement("style");
    const art = [
      "note_landscape",
      "note_portrait",
      "gratitude_book",
      "experiment_journal",
    ];
    style.textContent =
      uiStyles +
      "\n:root{" +
      art
        .map((id) => `--sf-${id}:url("${questAsset("ui/" + id + ".png")}");`)
        .join("") +
      "}";
    document.head.append(style);
    for (const file of [
      "scenes/ui-kit",
      "scenes/window-assets",
      "scenes/progress",
      "engine/office",
      "scenes/activities",
      "minigames/arcade",
      "engine/pets",
      "engine/controls",
      "systems/quest01",
      "minigames/gallery",
      "minigames/resonator",
      "minigames/scream",
      "scenes/dialogue",
      "scenes/charmix",
      "scenes/quest01",
      "systems/quest02",
      "minigames/quest02-mail",
      "minigames/quest02-snowmen",
      "scenes/quest02",
      "systems/planning",
      "minigames/quest03-planning",
      "minigames/quest03-star-art",
      "minigames/quest03-star",
      "scenes/final-days",
      ...(dev ? ["development/office"] : []),
      "engine/render",
    ]) {
      if (file === "engine/render") {
        positionPartyGuests();
      }
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = file + ".js";
        script.onload = resolve;
        script.onerror = () => reject(Error(file));
        document.body.append(script);
      });
    }
    for (const id of ["statsClose", "activityClose"]) {
      const button = document.getElementById(id);
      button.textContent = "";
      appendIcon(button, "close");
    }
    await window.officeReady;
    gameLoading.done();
}
function assureExplorationMarkers(world) {
  for (const marker of world.markers) {
    if (
      marker.id.startsWith("plant_") &&
      !["celebration", "gallery"].includes(marker.room)
    ) {
      Object.assign(marker, {
        action: "water_plant",
        category: "interaction",
        label: "Полить растение",
        status: "ready",
      });
    }
  }
}
function fail(error) {
  console.error(error);
  gameLoading.error();
}
if (save) enter(save).catch(fail);
else {
  window.addEventListener(
    "uks:enterLobby",
    (e) => enter({ version: 1, profile: e.detail, events: [] }).catch(fail),
    { once: true },
  );
  import("./elevator.js").then(() => gameLoading.done()).catch(fail);
}
