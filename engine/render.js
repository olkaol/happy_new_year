function render(dt) {
  const sw = c.width,
    sh = c.height;
  if (!sw || !sh || !ready) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#1c1c2c";
  ctx.fillRect(0, 0, sw, sh);
  if (overview) {
    scale = Math.min(sw / WORLD.width, sh / WORLD.height) * 0.96;
    worldView.x = (WORLD.width - sw / scale) / 2;
    worldView.y = (WORLD.height - sh / scale) / 2;
  } else {
    const defaultWorldWidth = 1100;
    scale = Math.min(sw / defaultWorldWidth, sh / 630) * zoom;
    const vw = sw / scale,
      vh = sh / scale;
    let targetX = player.x,
      targetY = player.y;
    cam.x += (targetX - cam.x) * Math.min(1, dt * 10);
    cam.y += (targetY - cam.y) * Math.min(1, dt * 10);
    worldView.x =
      vw > WORLD.width
        ? (WORLD.width - vw) / 2
        : Math.min(WORLD.width - vw, Math.max(0, cam.x - vw / 2));
    worldView.y =
      vh > WORLD.height
        ? (WORLD.height - vh) / 2
        : Math.min(WORLD.height - vh, Math.max(0, cam.y - vh / 2));
  }
  ctx.setTransform(
    scale,
    0,
    0,
    scale,
    -Math.round(worldView.x * scale),
    -Math.round(worldView.y * scale),
  );
  ctx.imageSmoothingEnabled = false;
  drawAsset("ground", 0, 0, WORLD.width, WORLD.height);
  if (day1) {
    ctx.fillStyle = "#1c1c2c";
    for (const r of WORLD.rooms) if (r.locked) ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  drawAsset("architecture", 0, 0, WORLD.width, WORLD.height);
  for (const d of WORLD.doors) {
    const close = day1 && d.locked;
    if (close && d.id === "party_main" && d.hidden) {
      ctx.fillStyle = "#1c1c2c";
      ctx.fillRect(...d.draw);
      continue;
    }
    drawAsset(close ? d.closed_asset : d.open_asset, ...d.draw);
    if (close && !d.hidden) {
      let [x, y, w, h] = d.draw;
      drawAsset(
        "assets/architecture/lock.png",
        x + w / 2 - 12,
        y + h / 2 - 12,
        24,
        24,
      );
    }
  }
  const seatParent = seated?.seat.parent_id;
  function depthOf(object) {
    if (seatParent && object.id === seatParent)
      return Math.min(object.depth, player.y);
    if (standingActors.has(object.asset)) return actorFeet(object).y;
    if (object.asset === "gifts") return object.draw[1] + object.draw[3];
    return object.depth;
  }
  const drawables = WORLD.objects
    .filter(
      (o) => visible(o.id) && o.id !== catObject.id && !isBlockedRoom(o.room),
    )
    .concat([
      {
        cat: true,
        depth: cat.sleep
          ? objectsById.get(WORLD.pet_home.cat_bed).depth + 0.01
          : cat.y,
        render_group: "cat_dynamic",
        render_order: 0,
      },
      {
        player: true,
        depth: player.y + (seated ? 0.001 : 0),
        render_group: "~player",
        render_order: 0,
      },
    ])
    .sort(
      (a, b) =>
        depthOf(a) - depthOf(b) ||
        a.render_group.localeCompare(b.render_group) ||
        a.render_order - b.render_order,
    );
  for (const o of drawables) {
    if (o.player) {
      if (!seated) {
        ctx.fillStyle = "rgba(15,13,26,.27)";
        ctx.beginPath();
        ctx.ellipse(player.x, player.y - 2, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      avatar(ctx, player, seated, player.walking, elapsed);
    } else if (o.cat) {
      if (!isBlockedRoom(regionAt(cat.x, cat.y))) {
        const frame =
          cat.reaction > 0
            ? "love"
            : cat.sleep
              ? "sleep"
              : cat.pause > 0
                ? "idle_" + cat.dir
                : "walk_" +
                  cat.dir +
                  "_" +
                  (Math.floor(cat.walk * 5) % 2 ? "a" : "b");
        drawAsset(
          "assets/characters/cat_" + frame + ".png",
          cat.x - 40,
          cat.y - 76,
          80,
          80,
        );
      }
    } else if (o.id === iguanaObject.id) {
      drawAsset(
        "assets/characters/iguana_" +
          (iguanaReaction > 0 ? "love" : iguanaColor) +
          ".png",
        ...o.draw,
      );
    } else {
      let pose = npcReaction[o.asset];
      let sprite = o.path;
      if (
        ["ghost", "sysadmin", "robot", "colleague", "ded_moroz"].includes(
          o.asset,
        )
      ) {
        let idle = "idle_front";
        if (o.asset === "colleague")
          idle =
            elapsed % 9 < 1 ? "thinking" : elapsed % 9 < 2 ? "happy" : idle;
        if (o.asset === "robot" && elapsed % 7 < 1) idle = "thinking";

        let frame =
          pose && pose.until > elapsed
            ? pose.pose
            : o.asset === "ghost"
              ? Math.floor(elapsed * 2) % 2
                ? "float_front"
                : "idle_front"
              : idle;
        const candidate = "assets/characters/" + o.asset + "_" + frame + ".png";
        if (SOURCES[candidate]) sprite = candidate;
      }
      let rect = [...o.draw];
      if (o.asset === "robot") rect[1] += Math.round(2 * Math.sin(elapsed * 2));
      if (o.asset === "ghost") rect[1] += Math.sin(elapsed * 2.7) * 3;
      if (o.asset === "ded_moroz" || o.asset === "sysadmin")
        rect[1] += Math.round(Math.sin(elapsed * 1.8) * 0.9);
      if (o.asset !== "bare_tree" || !renderFinalTree(ctx, o, rect))
        drawAsset(sprite, ...rect);
      if (
        o.id === "gallery_note_table_107" &&
        !quest.state.galleryNoteRead &&
        elapsed % 4 < 0.55
      ) {
        ctx.save();
        ctx.globalAlpha = Math.sin(((elapsed % 4) / 0.55) * Math.PI) * 0.8;
        ctx.fillStyle = "#ffeda4";
        ctx.fillRect(o.x + o.w / 2 - 2, o.y + 5, 4, 12);
        ctx.fillRect(o.x + o.w / 2 - 6, o.y + 9, 12, 4);
        ctx.restore();
      }
      if (o.asset === "cinema_screen") {
        let [x, y, w, h] = o.draw;
        ctx.fillStyle = "#19263d";
        ctx.fillRect(x + w * 0.16, y + h * 0.22, w * 0.68, h * 0.45);
        ctx.fillStyle = "#c2ecea";
        ctx.font = "bold " + Math.max(9, w * 0.065) + "px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          movies[filmIndex].title,
          x + w * 0.5,
          y + h * 0.37,
          w * 0.62,
        );
        ctx.font = "9px system-ui";
        ctx.fillText(
          filmIndex + 1 + " / " + movies.length,
          x + w * 0.5,
          y + h * 0.58,
          w * 0.6,
        );
      }
      if (o.asset === "bare_tree" && treeDecorated) {
        let [x, y, w, h] = o.draw;
        ctx.fillStyle = "#f9d97a";
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          ctx.arc(
            x + w * (0.3 + (i % 3) * 0.17),
            y + h * (0.25 + i * 0.065),
            4,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
      if (o.asset === "dashboard") {
        let [x, y, w, h] = o.draw;
        const v = statsValues();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold " + Math.max(9, w * 0.058) + "px system-ui";
        ctx.fillStyle = "#b9f1f0";
        ctx.fillText("СТАТИСТИКА ОФИСА", x + w * 0.5, y + h * 0.215, w * 0.8);
        ctx.font = "bold " + Math.max(9, w * 0.055) + "px system-ui";
        ctx.fillStyle = "#80d6d3";
        ctx.fillText(
          v.atmosphere + "%  ·  " + v.sources + "/3",
          x + w * 0.5,
          y + h * 0.355,
          w * 0.8,
        );
      }
    }
  }
  if (isBlockedRoom("celebration")) {
    const r = rooms.get("celebration");
    ctx.fillStyle = "#1c1c2c";
    ctx.fillRect(r.x, r.y - 64, r.w + 64, r.h + 128);
  }
  if (debug) {
    ctx.strokeStyle = "#ff777a";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#ff777a22";
    for (const co of WORLD.collisions) {
      if (co.room && isBlockedRoom(co.room)) continue;
      ctx.fillRect(...co.rect);
      ctx.strokeRect(...co.rect);
    }
    for (const d of WORLD.doors) {
      ctx.strokeStyle = day1 && d.locked ? "#ff6469" : "#8cffa5";
      ctx.fillStyle = day1 && d.locked ? "#ff64692c" : "#8cffa52c";
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeRect(d.x, d.y, d.w, d.h);
    }
    ctx.strokeStyle = "#77dfea";
    ctx.strokeRect(player.x - 19, player.y - 13, 38, 26);
  }
  renderCharmixes(ctx, elapsed);
  const target = currentStoryTarget();
  if (target && !overview && !questDialog.open && !statsOpen && !activityType) {
    const marker = WORLD.markers.find(
      (m) => m.action === target && m.room === activeRoom && markerVisible(m),
    );
    if (marker && Math.hypot(marker.x - player.x, marker.y - player.y) < 230) {
      const object = objectsById.get(marker.id);
      const x = marker.x,
        y = object ? object.draw[1] - 8 : marker.y - 14;
      const radius = 5 / Math.max(scale, 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
      ctx.fillStyle = "#eac38ad9";
      ctx.fill();
    }
  }
  if (showMarkers) {
    for (const m of WORLD.markers) {
      if (!markerVisible(m)) continue;
      const r = (m.category === "decor" ? 4.5 : 7.5) / Math.max(0.55, scale);
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
      ctx.lineWidth = 2 / Math.max(0.55, scale);
      ctx.strokeStyle = markerColors[m.category];
      ctx.fillStyle =
        m.status === "ready"
          ? markerColors[m.category]
          : m.category === "decor"
            ? "#88839b88"
            : "#262438c0";
      ctx.fill();
      ctx.stroke();
      if (selectedMarker?.id === m.id) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "#fff4d7";
        ctx.stroke();
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  updatePrompt();
}
function tick(t) {
  const dt = Math.min(0.04, (t - last) / 1000 || 0.016);
  last = t;
  if (ready) {
    step(dt);
    render(dt);
    questTick();
    tickQuest02();
    quest03Tick();
    tickCharmix();
  }
  requestAnimationFrame(tick);
}
async function boot() {
  const paths = new Set([
    "ground", "architecture", "assets/architecture/lock.png",
    ...WORLD.doors.flatMap((door) => [door.closed_asset, door.open_asset]),
    ...WORLD.objects.filter((object) => !isBlockedRoom(object.room) && visible(object.id)).map((object) => object.path),
  ]);
  if (gameState.quest03?.star) {
    await Promise.all(["decorated_tree.png", ...finalData.rewards.slice(0, 2).map((reward) => "rewards/" + reward.asset)]
      .map((path) => finalImage(path).decode()));
  }
  await Promise.all([...paths].filter((path) => SOURCES[path]).map((path) => officeImage(path).decode()));
  const pos = gameState.position;
  if (Array.isArray(pos) && pos.length === 2 && pos.every(Number.isFinite) && !blocked(...pos)) {
    [player.x, player.y] = pos;
    cam = { x: player.x, y: player.y };
  }
  ready = true;
  checkpoint();
  $("loading").style.display = "none";
  if (dev) $("status").textContent = "Карта загружена · " + WORLD.doors.length + " проходов";
  sync();
  resize();
  c.focus();
}
window.officeReady = boot().then(() => {
  render(0);
  requestAnimationFrame(tick);
});
