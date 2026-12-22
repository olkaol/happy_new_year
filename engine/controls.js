const allAct = {
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
};
function isBlockedRoom(r) {
  return day1 && rooms.get(r)?.locked;
}
function regionAt(x, y) {
  const i = Math.floor(x / T),
    j = Math.floor(y / T);
  return i >= 0 && i < W && j >= 0 && j < H ? WORLD.region[j * W + i] : null;
}
resetCat();
function message(text) {
  notify(text);
}
function sync() {
  const r = regionAt(player.x, player.y);
  activeRoom = r || "lobby";
  if (dev) syncDevControls();
}
$("act").onclick = () => {
  interact();
  if (!activityType && !statsOpen) c.focus();
};
$("standBtn").onclick = () => {
  stand();
  c.focus();
};
document.addEventListener("keydown", (e) => {
  if (questDialog.open || finaleRunning || e.target?.matches?.(".audio-controls input")) return;
  if (activityType) {
    if (["INPUT", "TEXTAREA"].includes(e.target?.tagName)) return;
    if (e.code === "Escape" || e.code === "KeyE") {
      e.preventDefault();
      closeActivity();
    } else if (
      activityType === "movie_list" &&
      ["ArrowLeft", "ArrowRight"].includes(e.code)
    ) {
      e.preventDefault();
      switchFilm(e.code === "ArrowLeft" ? -1 : 1);
    }
    return;
  }
  if (statsOpen) {
    if (e.code === "Escape" || e.code === "KeyE") {
      e.preventDefault();
      closeStats();
    }
    return;
  }
  if (["INPUT", "SELECT"].includes(document.activeElement?.tagName)) return;
  if (e.code === "KeyF" && !e.repeat && seated) {
    e.preventDefault();
    stand();
    return;
  }
  if (e.code === "KeyE" && !e.repeat) {
    e.preventDefault();
    interact();
    return;
  }
  if (Object.values(allAct).flat().includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    if (overview) {
      overview = false;
      sync();
    }
  }
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const touchCodes = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};
for (const b of document.querySelectorAll(".dpad button")) {
  const code = touchCodes[b.dataset.dir];
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys.add(code);
    if (overview) {
      overview = false;
      sync();
    }
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(ev, () => keys.delete(code));
}
function resize() {
  const rect = c.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(rect.width * dpr);
  c.height = Math.round(rect.height * dpr);
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(resize).observe($("view"));
resize();
function officeImage(key) {
  if (!SOURCES[key]) return;
  if (!images[key]) {
    const image = new Image();
    image.src = SOURCES[key];
    images[key] = image;
  }
  return images[key];
}
function drawAsset(key, x, y, w, h) {
  const img = officeImage(key);
  if (img?.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h);
}
function blocked(x, y, pet = false) {
  const r = regionAt(x, y);
  if (!r || isBlockedRoom(r)) return true;
  const hx = 19,
    hy = 13;
  const points = [
    [x - hx, y - hy],
    [x + hx, y - hy],
    [x - hx, y + hy],
    [x + hx, y + hy],
  ];
  for (const [xx, yy] of points) {
    const reg = regionAt(xx, yy);
    if (!reg || isBlockedRoom(reg)) return true;
  }
  const intersects = ([rx, ry, rw, rh]) =>
    x + hx > rx && x - hx < rx + rw && y + hy > ry && y - hy < ry + rh;
  for (const o of WORLD.collisions)
    if (!(pet && o.player_only) && intersects(o.rect)) return true;
  if (!pet) {
    for (const actor of solidActors) {
      if (actor.room !== r || !visible(actor.id)) continue;
      const feet = actorFeet(actor);
      if (intersects([feet.x - 15, feet.y - 14, 30, 14])) return true;
    }
  }
  if (day1)
    for (const d of WORLD.doors)
      if (d.locked && intersects([d.x, d.y, d.w, d.h])) return true;
  return false;
}
function markerVisible(m) {
  if (
    m.action?.startsWith("charmix:") &&
    gameState.charmix?.includes(m.action.slice(8))
  )
    return false;
  if (m.action === "quest03_plan" && !gameState.quest03?.introDone)
    return false;
  if (m.action === "make_ornament" && gameState.quest03) return false;
  if (m.door) {
    const d = doorsById.get(m.id);
    return !(day1 && d.hidden);
  }
  return visible(m.id) && !isBlockedRoom(m.room);
}
function inspectMarker(m) {
  selectedMarker = m;
  if (!dev) return;
  if (!m) {
    $("inspect").textContent = "Включите метки и нажмите на объект.";
    return;
  }
  const cat = {
    seat: "Сиденье",
    interaction: "Действие",
    story: "Сюжет",
    decor: "Неинтерактивный объект",
  }[m.category];
  const status =
    m.status === "ready"
      ? "Работает в просмотрщике"
      : m.status === "planned"
        ? "Запланировано — механика еще не подключена"
        : m.status === "blocked"
          ? "Точка требует исправления"
          : "Декорация";
  const o = objectsById.get(m.id) || objectsById.get(m.parent_id);
  $("inspect").textContent =
    m.label + " · " + cat + " · " + status + (o ? " · " + o.asset : "");
}
function nearTarget() {
  if (overview || !ready || statsOpen || activityType) return null;
  if (seated) {
    if (seated.seat.secondary_action === "work")
      return {
        id: seated.id + "_work",
        category: "interaction",
        action: "work",
        label: quest.state.galleryOpened
          ? "Выполнить важную задачу (+" + CFG.work_reward + ")"
          : questData.config.exploration.work.label,
      };
    if (seated.seat.secondary_action === "movie_list")
      return {
        id: seated.id,
        category: "interaction",
        action: "movie_list",
        label: "Рецензии на фильмы",
      };
    if (seated.seat.kind === "sofa")
      return {
        id: seated.id,
        category: "interaction",
        action: "rest_sofa",
        label: questData.config.exploration.rest_sofa.label,
      };
    return { id: seated.id, category: "seat", label: "Встать" };
  }
  const r = regionAt(player.x, player.y);
  let best = null,
    score = Infinity;
  for (const s of WORLD.seats) {
    if (s.room !== r || isBlockedRoom(s.room) || !s.implemented) continue;
    const near = Math.min(
      ...s.approaches.map((p) => Math.hypot(p[0] - player.x, p[1] - player.y)),
    );
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if (near <= 27 && d <= 110 && d < score) {
      score = d;
      best = { id: s.id, category: "seat", label: "Сесть" };
    }
  }
  if (best) return best;
  for (const m of WORLD.markers) {
    if (
      m.category === "decor" ||
      m.category === "seat" ||
      m.seated_only ||
      !markerVisible(m)
    )
      continue;
    if (!m.door && m.room !== r) continue;
    if (m.door) {
      const door = doorsById.get(m.id);
      if (!day1 || !door.locked || door.hidden) continue;
    }
    const o = objectsById.get(m.id);
    let d;
    const dash = o?.asset === "dashboard";
    if (dash) {
      const front = o.y + o.h;
      if (
        player.x >= o.x - 20 &&
        player.x <= o.x + o.w + 20 &&
        player.y >= front &&
        player.y - front <= o.interaction_reach
      )
        return m;
      continue;
    }
    if (m.sub_action) {
      if (player.y < m.approach_y - 5 || player.y - m.approach_y > 70) continue;
      d = Math.hypot(m.approach_x - player.x, m.approach_y - player.y);
    } else if (m.id === catObject.id) {
      d = Math.hypot(cat.x - player.x, cat.y - player.y);
      if (d > 74) continue;
    } else if (o) {
      const parent = objectsById.get(o.parent_id) || o;
      d = Math.hypot(
        Math.max(parent.x - player.x, 0, player.x - parent.x - parent.w),
        Math.max(parent.y - player.y, 0, player.y - parent.y - parent.h),
      );
    } else d = Math.hypot(m.x - player.x, m.y - player.y);
    if (
      d <
        (m.door
          ? 82
          : m.sub_action
            ? 92
            : m.id === catObject.id
              ? 74
              : o?.interaction_reach || 54) &&
      d < score
    ) {
      best = m;
      score = d;
    }
  }
  return best;
}
function sit(s) {
  if (!s || !s.implemented || isBlockedRoom(s.room) || seated) return false;
  const d = Math.min(
    ...s.approaches.map((p) => Math.hypot(p[0] - player.x, p[1] - player.y)),
  );
  if (
    regionAt(player.x, player.y) !== s.room ||
    blocked(player.x, player.y) ||
    d > 27 ||
    Math.hypot(s.x - player.x, s.y - player.y) > 110
  )
    return false;
  seated = { id: s.id, seat: s, returnPoint: [player.x, player.y] };
  player.x = s.x;
  player.y = s.y;
  player.dir = s.direction;
  player.walking = false;
  player.frame = 0;
  keys.clear();
  sync();
  return true;
}
function stand() {
  if (!seated) return false;
  const s = seated;
  const options = [s.returnPoint, ...s.seat.approaches];
  const p = options.find((p) => !blocked(p[0], p[1]));
  if (!p) {
    message("Нет свободного места, чтобы встать.");
    return false;
  }
  player.x = p[0];
  player.y = p[1];
  player.frame = 0;
  seated = null;
  sync();
  return true;
}
const refreshCooldown = new Map();
let elapsed = 0;
function interact() {
  if (questDialog.open || finaleRunning) return;
  if (statsOpen) {
    closeStats();
    return;
  }
  if (activityType) {
    closeActivity();
    return;
  }
  if (seated) {
    if (seated.seat.secondary_action === "work") {
      if (explorationAction(seated.seat.parent_id, "work")) return;
      const ok = awardActivity(seated.seat.parent_id, CFG.work_reward);
      message(
        ok
          ? "Важная задача выполнена! +" + CFG.work_reward + " энергии."
          : "Задача выполнена. Следующая появится немного позже.",
      );
      return;
    }
    if (seated.seat.secondary_action === "movie_list") {
      openActivity("movie_list");
      return;
    }
    if (seated.seat.kind === "sofa") {
      const id = seated.seat.parent_id;
      if (!explorationAction(id, "rest_sofa")) {
        const entry = questData.config.exploration.rest_sofa;
        const rewarded = awardActivity(id, CFG.exploration.rest_sofa);
        message(rewarded ? entry.text : "Немного позже");
      }
      return;
    }
    stand();
    return;
  }
  const m = nearTarget();
  if (!m) {
    message("Подойдите ближе к объекту.");
    return;
  }
  if (m.category === "seat") {
    sit(seatsById.get(m.id));
    return;
  }
  inspectMarker(m);
  if (questAction(m.action)) return;
  if (m.action === "water_plant") {
    if (!explorationAction(m.id, m.action)) {
      const entry = questData.config.exploration.water_plant;
      if (awardActivity(m.id, CFG.exploration.water_plant)) message(entry.text);
      else message("Немного позже");
    }
    return;
  }
  if (
    ["movie_list", "scream_booth", "arcade"].includes(m.action) ||
    actions[m.action]
  ) {
    openActivity(m.action, objectsById.get(m.id));
    return;
  }
  if (m.action === "dashboard") {
    openStats();
    return;
  }
  if (m.action === "pet_cat") {
    gameAudio.effect("cat_purr");
    petCat();
    return;
  }
  if (m.action === "pet_iguana") {
    petIguana();
    return;
  }
  if (["coffee", "cookie", "water"].includes(m.action)) {
    if ((refreshCooldown.get(m.id) || 0) > elapsed) {
      message("Немного позже");
      return;
    }
    if (explorationAction(m.id, m.action)) return;
    const n = CFG.refresh[m.action];
    refreshCooldown.set(m.id, elapsed + CFG.refreshSeconds);
    changeEnergy(n);
    message(m.label + " · +" + n + " энергии");
    return;
  }
  if (m.door) message("Дверь закрыта. Откроется по сюжету.");
  else message(m.label);
}
function updatePrompt() {
  const m = nearTarget();
  const val = m
    ? "E · " +
      m.label +
      (dev && m.status === "planned" ? " (план)" : "") +
      (seated && m.label !== "Встать" ? " · F / движение — встать" : "")
    : "";
  $("standBtn").style.display = seated ? "inline-block" : "none";
  if (val !== lastPrompt) {
    lastPrompt = val;
    $("prompt").textContent = val;
    $("prompt").classList.toggle("show", !!val);
  }
}
c.addEventListener("pointerdown", (e) => {
  if (!showMarkers || !ready) return;
  const rect = c.getBoundingClientRect();
  const x =
      ((e.clientX - rect.left) * c.width) / rect.width / scale + worldView.x,
    y = ((e.clientY - rect.top) * c.height) / rect.height / scale + worldView.y;
  let best = null,
    d = 19 / scale;
  for (const m of WORLD.markers) {
    if (!markerVisible(m)) continue;
    const q = Math.hypot(m.x - x, m.y - y);
    if (q < d) {
      best = m;
      d = q;
    }
  }
  if (best) {
    inspectMarker(best);
    message(
      best.label +
        " · " +
        (best.status === "ready"
          ? "работает"
          : best.status === "planned"
            ? "в плане"
            : "декор"),
    );
  } else inspectMarker(null);
  c.focus();
});
function moving(dir) {
  return allAct[dir].some((k) => keys.has(k));
}
function step(dt) {
  if (statsOpen || activityType || questDialog.open || finaleRunning) return;
  elapsed += dt;
  updateCat(dt);
  let vx = (moving("right") ? 1 : 0) - (moving("left") ? 1 : 0),
    vy = (moving("down") ? 1 : 0) - (moving("up") ? 1 : 0);
  player.walking = false;
  if (!vx && !vy) {
    player.frame = 0;
    return;
  }
  if (seated) {
    stand();
    return;
  }
  const len = Math.hypot(vx, vy);
  vx /= len;
  vy /= len;
  if (Math.abs(vx) > Math.abs(vy)) player.dir = vx > 0 ? "right" : "left";
  else player.dir = vy > 0 ? "front" : "back";
  const speed = 253;
  let total = speed * dt,
    n = Math.max(1, Math.ceil(total / 5)),
    m = total / n;
  let moved = false;
  for (let i = 0; i < n; i++) {
    let nx = player.x + vx * m,
      ny = player.y + vy * m;
    if (vx !== 0 && !blocked(nx, player.y)) {
      player.x = nx;
      moved = true;
    }
    if (vy !== 0 && !blocked(player.x, ny)) {
      player.y = ny;
      moved = true;
    }
  }
  if (moved) {
    player.walking = true;
    walk += dt * 10;
    player.frame = Math.floor(walk) % 6;
  } else player.frame = 0;
  const r = regionAt(player.x, player.y);
  if (r !== activeRoom) sync();
}
