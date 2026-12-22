const data = await fetch("assets/intro.json").then((r) => r.json());

const M = data.M;
const DATA = data.DATA;
const images = {},
  cache = new Map();
let h = "short_side",
  c = "basic_tshirt",
  s = M.skinDefault,
  hc = "Каштановый",
  cc = null,
  light = false,
  dir = "front";
const $ = (q) => document.querySelector(q);
const rgb = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
const canvas = () =>
  Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
const clamp = (v) => Math.min(255, Math.max(0, Math.round(v)));
let hairButtons = [],
  clothButtons = [],
  skinButtons = [],
  hairColorButtons = [],
  clothColorButtons = [];
function raw(path) {
  return images[path];
}
function pixels(path) {
  let x = canvas().getContext("2d", { willReadFrequently: true });
  x.drawImage(raw(path), 0, 0);
  return x.getImageData(0, 0, 64, 64);
}
function modified(path, key, fn) {
  let k = path + "|" + key;
  if (cache.has(k)) return cache.get(k);
  let can = canvas(),
    x = can.getContext("2d", { willReadFrequently: true });
  x.drawImage(raw(path), 0, 0);
  let a = x.getImageData(0, 0, 64, 64);
  fn(a.data);
  x.putImageData(a, 0, 0);
  cache.set(k, can);
  if (cache.size > 1200) cache.delete(cache.keys().next().value);
  return can;
}
function skin(path, mask, tone) {
  if (tone === M.skinDefault) return raw(path);
  const t = rgb(M.skinColors[tone]),
    o = rgb(M.skinColors[M.skinDefault]),
    p = pixels(mask).data;
  return modified(path, "skin" + tone, (d) => {
    for (let i = 0; i < d.length; i += 4)
      if (p[i + 3])
        for (let j = 0; j < 3; j++) d[i + j] = clamp((d[i + j] * t[j]) / o[j]);
  });
}
function hair(path, style, color) {
  if (style.special || color === "Каштановый") return raw(path);
  const t = rgb(M.colors[color]),
    f = [0.28, 0.45, 0.65, 0.82, 1, 1.19],
    mp = style.colorMasks[style.layers.indexOf(path)],
    p = pixels(mp).data;
  return modified(path, "hair" + color, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (!p[i + 3]) continue;
      let k = M.sourcePalette.findIndex((a) =>
        a.every((b, j) => b === d[i + j]),
      );
      if (M.hairMaskV2.styles.includes(style.id)) {
        const shade = Math.max(0.35, Math.min(1.32, p[i] / 78));
        for (let j = 0; j < 3; j++) d[i + j] = clamp(t[j] * shade);
      } else if (k >= 0)
        for (let j = 0; j < 3; j++) d[i + j] = clamp(t[j] * f[k]);
    }
  });
}
function clothing(item, tone, color) {
  const t = rgb(M.skinColors[tone]),
    o = rgb(M.skinColors[M.skinDefault]),
    p = pixels(item.skinMask).data,
    m = pixels(item.fabricMask).data,
    v = color && item.recolor ? rgb(M.clothingColors[color]) : null,
    peak = ["basic_tshirt", "shirt"].includes(item.id)
      ? 245
      : item.id === "sweater"
        ? 165
        : 100;
  return modified(item.file, "cloth" + tone + "|" + color, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (p[i + 3] && tone !== M.skinDefault)
        for (let j = 0; j < 3; j++) d[i + j] = clamp((d[i + j] * t[j]) / o[j]);
      else if (v && m[i + 3]) {
        let f = Math.max(0.3, Math.min(1.22, m[i] / peak));
        for (let j = 0; j < 3; j++) d[i + j] = clamp(v[j] * f);
      }
    }
  });
}
function draw(can, hid, cid, tone = s, ha = hc, co = cc) {
  const x = can.getContext("2d");
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, 64, 64);
  const hi = M.hair.find((i) => i.id === hid),
    cl = M.clothes.find((i) => i.id === cid);
  if (hid === "cat_head") {
    x.drawImage(raw("body/cat_full.png"), 0, 0);
    return;
  }
  if (hid === "gingerbread_head") {
    x.drawImage(raw("body/gingerbread_full.png"), 0, 0);
    return;
  }
  x.drawImage(hair(hi.layers[0], hi, ha), 0, 0);
  let k = hi.special ? "core_headless" : "core";
  x.drawImage(
    skin("body/" + k + ".png", "masks/" + k + "_skin.png", tone),
    0,
    0,
  );
  x.drawImage(clothing(cl, tone, co), 0, 0);
  x.drawImage(hair(hi.layers[1], hi, ha), 0, 0);
}
function setActive(buttons, value, disabled = false) {
  for (const [id, b] of buttons) {
    b.classList.toggle("active", id === value);
    b.setAttribute("aria-pressed", String(id === value));
    b.disabled = disabled;
  }
}
function update() {
  const hi = M.hair.find((i) => i.id === h),
    cl = M.clothes.find((i) => i.id === c),
    ginger = h === "gingerbread_head" || h === "cat_head";
  draw($("#hero"), h, c);
  for (const [id, b] of hairButtons) draw(b.querySelector("canvas"), id, c);
  for (const [id, b] of clothButtons) {
    const item = M.clothes.find((i) => i.id === id);
    draw(b.querySelector("canvas"), h, id, s, hc, item.recolor ? cc : null);
  }
  setActive(hairButtons, h);
  setActive(clothButtons, c, ginger);
  setActive(skinButtons, s, ginger);
  setActive(hairColorButtons, hc, !!hi.special);
  setActive(clothColorButtons, cc, !cl.recolor || ginger);
  $("#clothingSection").hidden = ginger;
  $("#specialNote").hidden = !ginger;
  $("#clothColorsSection").hidden = ginger;
  $("#clothHint").textContent = cl.recolor
    ? "Выбери цвет ткани или исходную расцветку."
    : "У этой вещи фиксированный цвет. Выбери футболку, рубашку, худи или обычный свитер для перекраски.";
}
function choice(group, id, label, action) {
  let b = document.createElement("button");
  b.className = "choice";
  b.dataset.id = id;
  b.setAttribute("aria-label", label);
  let can = canvas();
  b.append(can);
  b.onclick = action;
  $(group).append(b);
  return [id, b];
}
function swatch(group, id, color, action) {
  let b = document.createElement("button");
  b.className = "swatch";
  b.style.background = color;
  b.dataset.id = id || "original";
  b.title = id || "Исходный цвет";
  b.setAttribute("aria-label", id || "Исходный цвет");
  b.onclick = action;
  $(group).append(b);
  return [id, b];
}
async function start() {
  await Promise.all(
    Object.entries(DATA).map(
      ([p, url]) =>
        new Promise((resolve, reject) => {
          let im = new Image();
          im.onload = () => {
            images[p] = im;
            resolve();
          };
          im.onerror = () => reject(Error(p));
          im.src = url;
        }),
    ),
  );
  for (let i of M.hair)
    hairButtons.push(
      choice("#hairChoices", i.id, i.label, () => {
        h = i.id;
        update();
      }),
    );
  for (let i of M.clothes)
    clothButtons.push(
      choice("#clothesChoices", i.id, i.label, () => {
        c = i.id;
        cc = null;
        update();
      }),
    );
  for (let [n, v] of Object.entries(M.skinColors))
    skinButtons.push(
      swatch("#skinColors", n, v, () => {
        s = n;
        update();
      }),
    );
  for (let [n, v] of Object.entries(M.colors))
    hairColorButtons.push(
      swatch("#hairColors", n, v, () => {
        hc = n;
        update();
      }),
    );
  clothColorButtons.push(
    swatch(
      "#clothColors",
      null,
      "linear-gradient(135deg,#d9d4c8 50%,#58566a 50%)",
      () => {
        cc = null;
        update();
      },
    ),
  );
  for (let [n, v] of Object.entries(M.clothingColors))
    clothColorButtons.push(
      swatch("#clothColors", n, v, () => {
        cc = n;
        update();
      }),
    );
  update();
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
$("#random").onclick = () => {
  h = pick(M.hair).id;
  c = pick(M.clothes).id;
  s = pick(Object.keys(M.skinColors));
  hc = pick(Object.keys(M.colors));
  cc = pick([null, ...Object.keys(M.clothingColors)]);
  update();
};
function frontClothesSelection() {
  return c;
}

const E = data.E;
const el = (id) => document.getElementById(id);
let introPhase = "start";
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const delay = reduced ? 180 : 1100;
function phase(p) {
  introPhase = p;
  el("intro").dataset.phase = p;
  el("welcome").hidden = !["start", "opening"].includes(p);
  el("builder").hidden = p !== "customize";
  el("travel").hidden = p !== "travel";
  el("arrival").hidden = p !== "arrival";
}
function display(id, alt) {
  el("floorQuestion").hidden = true;
  el("floor").src = E[id];
  el("floor").alt = alt;
}
function callElevator() {
  if (introPhase !== "start") return;
  phase("opening");
  el("call").disabled = true;
  el("callImg").src = E.call_on;
  el("stageHint").textContent = "Лифт вызван…";

  later(() => {
    el("elevator").classList.add("open");

    later(() => {
      phase("customize");
      el("stageHint").textContent = "Собери своего персонажа.";
      el("name").focus({ preventScroll: true });
    }, delay);
  }, 350);
}
function finish() {
  if (introPhase !== "customize" || !window.builderReady) return;
  let name = el("name").value.trim();
  if (!name) {
    el("nameError").textContent = "Введи имя персонажа.";
    el("name").focus();
    return;
  }
  const profile = {
    version: 16,
    name,
    hair: h,
    clothing: c,
    skinTone: s,
    hairColor: hc,
    clothingColor: cc,
  };
  window.secretFloorProfile = profile;
  try {
    localStorage.setItem("uks.player.v16", JSON.stringify(profile));
  } catch (e) {}
  phase("travel");
  el("elevator").classList.remove("open");
  el("stageHint").textContent = "Двери закрываются…";
  el("nameError").textContent = "";

  later(() => {
    el("elevator").classList.add("shaking");
    display("floor_up", "Лифт движется");
    el("floorQuestion").hidden = false;
    el("travelText").hidden = false;
    el("stageHint").textContent = "Лифт движется…";
    later(
      () => {
        display("floor_tree", "Ёлочка на табло");

        el("stageHint").textContent = "Лифт остановился.";
        later(
          () => {
            el("elevator").classList.remove("shaking");
            el("intro").classList.add("elevator-dark");
            later(() => {
              window.dispatchEvent(new CustomEvent("uks:enterLobby", { detail: profile }));
            }, reduced ? 0 : 240);
          },
          reduced ? 250 : 800,
        );
      },
      reduced ? 300 : 1150,
    );
  }, delay);
}
function reset() {
  timers.forEach(clearTimeout);
  timers = [];
  phase("start");
  el("elevator").classList.remove("open", "shaking");
  display("floor_1", "Первый этаж");
  el("callImg").src = E.call_off;
  el("call").disabled = false;
  el("stageHint").textContent = "Нажми на кнопку вызова лифта.";
}
el("elevator").style.backgroundImage = `url(${E.scene_open})`;
el("leftDoor").src = E.door_left;
el("rightDoor").src = E.door_right;
display("floor_1", "Первый этаж");
el("callImg").src = E.call_off;
el("call").onclick = callElevator;
el("create").onclick = finish;
el("restart").onclick = reset;
el("name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") finish();
});
await Promise.all([
  start(),
  ...["scene_open", "door_left", "door_right", "floor_1", "call_off"].map((id) => {
    const image = new Image();
    image.src = E[id];
    return image.decode();
  }),
]);
window.builderReady = true;
el("create").disabled = false;
