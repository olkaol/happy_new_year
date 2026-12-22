const key = "uks.floor.v1";
export function restore() {
  try {
    const save = JSON.parse(localStorage.getItem(key));
    if (
      save?.version === 1 &&
      save.profile?.version === 16 &&
      Array.isArray(save.events)
    )
      return save;
  } catch {}
}
export function persist(save) {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    console.warn("Сохранение недоступно");
  }
}

export function clearProgress() {
  localStorage.removeItem(key);
}
