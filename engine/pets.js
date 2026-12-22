const catObject = WORLD.objects.find((o) => o.asset === "cat"),
  iguanaObject = WORLD.objects.find((o) => o.asset === "iguana");
const catMark = WORLD.markers.find((m) => m.id === catObject.id),
  igMark = WORLD.markers.find((m) => m.id === iguanaObject.id);
let cat = {
  x: 0,
  y: 0,
  leg: 0,
  point: 1,
  pause: 0,
  sleep: false,
  dir: "front",
  walk: 0,
  reaction: 0,
  cooldown: 0,
};
let iguanaReaction = 0,
  iguanaCooldown = 0,
  iguanaColor = "green";
function catRoute() {
  return WORLD.pet_routes[isBlockedRoom("rest") ? "day1" : "all"];
}
function syncCatMarker() {
  catMark.x = cat.x;
  catMark.y = cat.y - 16;
  catMark.room = regionAt(cat.x, cat.y) || "lobby";
}
function resetCat() {
  const p = catRoute()[0].points[0];
  cat = {
    x: p[0],
    y: p[1],
    leg: 0,
    point: 1,
    pause: 2,
    sleep: false,
    dir: "front",
    walk: 0,
    reaction: 0,
    cooldown: 0,
  };
  syncCatMarker();
}
function updateCat(dt) {
  cat.cooldown = Math.max(0, cat.cooldown - dt);
  iguanaCooldown = Math.max(0, iguanaCooldown - dt);
  iguanaReaction = Math.max(0, iguanaReaction - dt);
  if (cat.reaction > 0) {
    cat.reaction = Math.max(0, cat.reaction - dt);
    return;
  }
  const route = catRoute(),
    leg = route[cat.leg];
  if (cat.pause > 0) {
    cat.pause = Math.max(0, cat.pause - dt);
    if (cat.pause === 0) cat.sleep = false;
    return;
  }
  const goal = leg.points[cat.point];
  if (!goal) {
    cat.pause = leg.pause;
    cat.sleep = !!leg.sleep && !isBlockedRoom("rest");
    cat.leg = (cat.leg + 1) % route.length;
    cat.point = 1;
    syncCatMarker();
    return;
  }
  const dx = goal[0] - cat.x,
    dy = goal[1] - cat.y,
    d = Math.hypot(dx, dy),
    speed = WORLD.pet_speed_px_s * dt;
  if (d <= speed) {
    cat.x = goal[0];
    cat.y = goal[1];
    cat.point++;
  } else {
    cat.x += (dx / d) * speed;
    cat.y += (dy / d) * speed;
  }
  if (d > 0) {
    cat.dir =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "front"
          : "back";
    cat.walk += dt;
  }
  syncCatMarker();
}
function petCat() {
  if (cat.cooldown > 0) {
    message("Кот довольно мурлычет.");
    return;
  }
  cat.sleep = false;
  cat.reaction = 2;
  cat.cooldown = CFG.refreshSeconds;
  if (quest.explore(catObject.id, "pet_cat")) return;
  changeEnergy(CFG.refresh.cat);
  message("Кот мурлычет · +" + CFG.refresh.cat + " энергии");
}
function petIguana() {
  if (iguanaCooldown > 0) {
    message("Игуана довольна.");
    return;
  }
  iguanaReaction = 2;
  iguanaCooldown = CFG.refreshSeconds;
  const colors = ["green", "blue", "orange", "pink", "purple"];
  iguanaColor = colors[(colors.indexOf(iguanaColor) + 1) % colors.length];
  if (quest.explore(iguanaObject.id, "pet_iguana")) return;
  changeEnergy(CFG.refresh.iguana);
  message("Игуана меняет цвет · +" + CFG.refresh.iguana + " энергии");
}
