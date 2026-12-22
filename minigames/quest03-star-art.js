function paintPersonalStar(asset, state) {
  const { colors: COLORS } = finalData.star;
  const base = document.createElement("canvas"),
    sprite = document.createElement("canvas");
  base.width = base.height = sprite.width = sprite.height = 320;
  function rect(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function rgbHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    let max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      d = max - min,
      l = (max + min) / 2,
      h = 0,
      s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      switch (max) {
        case r:
          h = ((g - b) / d + 6) % 6;
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        default:
          h = (r - g) / d + 4;
      }
      h *= 60;
    }
    return [h, s, l];
  }
  function hslRgb(h, s, l) {
    let c = (1 - Math.abs(2 * l - 1)) * s,
      x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
      m = l - c / 2,
      v =
        h < 60
          ? [c, x, 0]
          : h < 120
            ? [x, c, 0]
            : h < 180
              ? [0, c, x]
              : h < 240
                ? [0, x, c]
                : h < 300
                  ? [x, 0, c]
                  : [c, 0, x];
    return v.map((n) => Math.round((n + m) * 255));
  }
  function makeBase() {
    let c = base.getContext("2d", { willReadFrequently: true });
    c.clearRect(0, 0, 320, 320);
    c.imageSmoothingEnabled = false;
    c.drawImage(asset, 30, 17, 260, 260);
    let data = c.getImageData(0, 0, 320, 320),
      a = data.data,
      target = COLORS.find((x) => x.id === state.color).h;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      let [h, s, l] = rgbHsl(a[i], a[i + 1], a[i + 2]);
      if (h >= 140 && h <= 225 && s > 0.2) {
        let rgb = hslRgb((h - 176 + target + 360) % 360, s, l);
        a[i] = rgb[0];
        a[i + 1] = rgb[1];
        a[i + 2] = rgb[2];
      }
    }
    c.putImageData(data, 0, 0);
  }
  const anchors = [
    { x: 160, y: 170 },
    { x: 278, y: 136 },
    { x: 42, y: 136 },
  ];
  function chain(c, x, y) {
    rect(c, x - 1, y, 3, 14, "#855a35");
    rect(c, x, y, 1, 13, "#fff0b0");
    rect(c, x - 2, y + 2, 5, 3, "#d7ad64");
    rect(c, x - 2, y + 8, 5, 3, "#d7ad64");
  }
  function composition() {
    makeBase();
    let c = sprite.getContext("2d");
    c.clearRect(0, 0, 320, 320);
    c.imageSmoothingEnabled = false;
    c.drawImage(base, 0, 0);
    state.qualities.forEach((q, i) => {
      let a = anchors[i];
      if (i > 0) chain(c, a.x, a.y);
      drawStarQuality(c, finalData.star.icons.find((icon) => icon.id === q), a.x, a.y + (i === 0 ? 0 : 29), i === 0 ? 5 : 3);
    });
    return sprite;
  }

  return composition();
}


function drawStarQuality(ctx, icon, x, y, scale) {
  const width = Math.max(...icon.p.map((row) => row.length));
  const left = Math.round(x - width * scale / 2);
  const top = Math.round(y - icon.p.length * scale / 2);
  icon.p.forEach((row, rowIndex) => {
    [...row].forEach((key, columnIndex) => {
      if (!icon.colors[key]) return;
      ctx.fillStyle = icon.colors[key];
      ctx.fillRect(left + columnIndex * scale, top + rowIndex * scale, scale, scale);
    });
  });
}
