function setArcadeKeys(v) {
  for (let i = 0; i < 3; i++) $("arcade" + i).disabled = !v;
}
function arcadeReveal() {
  if (arcadePhase !== "show" || activityType !== "arcade") return;
  arcadePhase = "play";
  $("arcadePattern").textContent = Array(CFG.arcade.length).fill("•").join(" ");
  $("arcadeResult").textContent = "Повтори комбинацию";
  setArcadeKeys(true);
}
function arcadeBegin() {
  if (activityType !== "arcade") return;
  clearTimeout(arcadeTimer);
  arcadeSeq = Array.from({ length: CFG.arcade.length }, () =>
    Math.floor(Math.random() * 3),
  );
  arcadeProgress = 0;
  arcadePhase = "show";
  $("arcadePattern").textContent = arcadeSeq.map((i) => symbols[i]).join(" ");
  $("arcadeResult").textContent = "Запоминай!";
  $("arcadeBegin").disabled = true;
  setArcadeKeys(false);
  arcadeTimer = setTimeout(arcadeReveal, CFG.arcade.show_ms);
}
function arcadeChoose(i) {
  if (arcadePhase !== "play") return;
  if (i !== arcadeSeq[arcadeProgress]) {
    gameAudio.effect("error");
    arcadePhase = "done";
    $("arcadeResult").textContent = "Почти! Попробуй еще раз.";
    $("arcadeBegin").disabled = false;
    setArcadeKeys(false);
    return;
  }
  arcadeProgress++;
  $("arcadePattern").textContent = Array.from(
    { length: CFG.arcade.length },
    (_, j) => (j < arcadeProgress ? "✓" : "•"),
  ).join(" ");
  if (arcadeProgress === CFG.arcade.length) {
    gameAudio.effect("success");
    arcadePhase = "done";
    const ok = awardActivity("arcade", CFG.arcade.reward);
    $("arcadeResult").textContent = ok
      ? "Комбинация верная! + " + CFG.arcade.reward + " энергии."
      : "Комбинация верная! Энергия доступна чуть позже.";
    $("arcadeBegin").disabled = false;
    setArcadeKeys(false);
  }
}
$("arcadeBegin").onclick = arcadeBegin;
for (let i = 0; i < 3; i++) $("arcade" + i).onclick = () => arcadeChoose(i);
