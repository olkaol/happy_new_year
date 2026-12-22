export async function makeAvatar(profile) {
  const data = await fetch("assets/motion.json").then((r) => r.json());
  const M = data.M;
  const MD = data.MD;
  const CD = data.CD,
    CM = data.CM;
  const H = data.H,
    HM = data.HM,
    HC = data.HC,
    HP = data.HP;
  const tones = data.tones,
    original = data.original;
  let dir,
    ctx,
    imgs = {},
    cache = {},
    hairCache = {};
  const {
    hair: style,
    hairColor,
    skinTone: tone,
    clothing: cloth,
    clothingColor: clothColor,
  } = profile;
  const rgb = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  function sprite(k) {
    let it = CM[cloth][k],
      ck = k + "|" + tone + "|" + cloth + "|" + clothColor;
    if (cache[ck]) return cache[ck];
    let can = document.createElement("canvas");
    can.width = can.height = 64;
    let g = can.getContext("2d", { willReadFrequently: true });
    g.drawImage(imgs[it.file], 0, 0);
    let a = g.getImageData(0, 0, 64, 64),
      t = rgb(tones[tone]),
      o = rgb(tones[original]),
      v = clothColor && it.recolor ? rgb(M.clothingColors[clothColor]) : null;
    function mask(f) {
      let q = document.createElement("canvas");
      q.width = q.height = 64;
      let z = q.getContext("2d");
      z.drawImage(imgs[f], 0, 0);
      return z.getImageData(0, 0, 64, 64).data;
    }
    let sk = mask(it.skin),
      fm = mask(it.fabric);
    for (let i = 0; i < a.data.length; i += 4) {
      if (sk[i + 3] && tone !== original) {
        for (let j = 0; j < 3; j++)
          a.data[i + j] = Math.min(
            255,
            Math.round((a.data[i + j] * t[j]) / o[j]),
          );
      } else if (v && fm[i + 3]) {
        let f = Math.max(0.3, Math.min(1.22, fm[i] / it.peak));
        for (let j = 0; j < 3; j++)
          a.data[i + j] = Math.min(255, Math.round(v[j] * f));
      }
    }
    g.putImageData(a, 0, 0);
    if (Object.keys(cache).length > 600) cache = {};
    return (cache[ck] = can);
  }
  function hairLayer(l) {
    const it = HM.styles[style][dir][l],
      key = it.file + hairColor;
    if (hairCache[key]) return hairCache[key];
    const src = imgs[it.file];
    if (hairColor === "Каштановый") return src;
    let cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    let g = cv.getContext("2d", { willReadFrequently: true });
    g.drawImage(src, 0, 0);
    let a = g.getImageData(0, 0, 64, 64);
    g.clearRect(0, 0, 64, 64);
    g.drawImage(imgs[it.mask], 0, 0);
    let mask = g.getImageData(0, 0, 64, 64).data,
      t = rgb(HC[hairColor]),
      f = [0.28, 0.45, 0.65, 0.82, 1, 1.19];
    for (let i = 0; i < a.data.length; i += 4) {
      if (!mask[i + 3]) continue;
      let k = HP.findIndex((p) => p.every((v, j) => v === a.data[i + j]));
      if (HM.accessoryStyles.includes(style)) {
        let shade = Math.max(0.35, Math.min(1.32, mask[i] / 78));
        for (let j = 0; j < 3; j++)
          a.data[i + j] = Math.min(255, Math.round(t[j] * shade));
      } else if (k >= 0)
        for (let j = 0; j < 3; j++)
          a.data[i + j] = Math.min(255, Math.round(t[j] * f[k]));
    }
    g.putImageData(a, 0, 0);
    return (hairCache[key] = cv);
  }
  function special() {
    return style === "cat_head" || style === "gingerbread_head";
  }
  function compose(name, state, frame, px, py) {
    if (special()) {
      ctx.drawImage(
        imgs[style.replace("_head", "") + "_" + name + ".png"],
        px,
        py,
      );
      return;
    }
    let dy = HM.headOffsetY[state][frame];
    if (style !== "none") ctx.drawImage(hairLayer("rear"), px, py + dy);
    ctx.drawImage(sprite(name), px, py);
    if (style !== "none") ctx.drawImage(hairLayer("over"), px, py + dy);
  }
  const sources = {};
  if (special()) {
    const prefix = style.replace("_head", "") + "_";
    for (const [file, url] of Object.entries(MD))
      if (file.startsWith(prefix)) sources[file] = url;
  } else {
    for (const item of Object.values(CM[cloth])) {
      for (const file of [item.file, item.skin, item.fabric]) sources[file] = CD[file];
    }
    if (style !== "none") {
      for (const layers of Object.values(HM.styles[style])) {
        for (const layer of Object.values(layers)) {
          sources[layer.file] = H[layer.file];
          if (hairColor !== "Каштановый") sources[layer.mask] = H[layer.mask];
        }
      }
    }
  }
  await Promise.all(Object.entries(sources).map(async ([key, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    imgs[key] = image;
  }));
  const buffer = document.createElement("canvas");
  buffer.width = buffer.height = 64;
  ctx = buffer.getContext("2d");
  return (target, player, seat, walking, time) => {
    dir = player.dir;
    const state = seat
      ? "idle"
      : walking
        ? "walk"
        : dir !== "back" && time % 5.2 > 5
          ? "blink"
          : "idle";
    const frame =
      state === "walk"
        ? player.frame
        : state === "idle" && !seat
          ? Math.floor(time * 3) % 4
          : 0;
    ctx.clearRect(0, 0, 64, 64);
    compose(dir + "_" + state + "_0" + frame, state, frame, 0, 0);
    const x = player.x - 64,
      y = player.y;
    if (!seat) target.drawImage(buffer, x, y - 120, 128, 128);
    else {
      // Preserve the v16 upper layers and fold the lower legs at the seat.
      const side = dir === "right" ? 1 : dir === "left" ? -1 : 0;
      const back = dir === "back";
      // Anchor the seat at the hips and tuck the rear-facing shins under it.
      target.drawImage(buffer, 0, 0, 64, 44, x, y - 88, 128, 88);
      target.drawImage(buffer, 0, 44, 64, 8, x + side * 5, y, 128, 8);
      target.drawImage(
        buffer,
        0,
        52,
        64,
        12,
        x + side * 10,
        y + 8,
        128,
        back ? 8 : 20,
      );
    }
  };
}
