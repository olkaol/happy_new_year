function createQuest01(data, hooks) {
  function fresh() {
    return {
      explored: [],
      gallery: [...data.gallery.layout.initial],
      wires: Array(data.resonator.layout.starts.length).fill(null),
      done: {},
      galleryAttempts: 0,
      wireAttempts: 0,
      queue: ["intro"],
    };
  }
  let state = (hooks.save.quest01 ??= fresh());
  function commit() {
    for (const [key, values] of Object.entries(data.config.events)) {
      for (const event of values) {
        const index = hooks.save.events.indexOf(event);
        if (state[key] && index < 0) hooks.save.events.push(event);
        if (!state[key] && index >= 0) hooks.save.events.splice(index, 1);
      }
    }
    hooks.apply(hooks.save.events, state.quest1Complete);
    hooks.checkpoint();
  }
  function queue(id) {
    if (!state.done[id] && !state.queue.includes(id)) state.queue.push(id);
  }
  function finish(id) {
    state.done[id] = true;
    state.queue = state.queue.filter((entry) => entry !== id);
    if (id === "investigate") state.galleryOpened = true;
    if (id === "diagnosis") state.diagnosed = true;
    if (id === "access") state.workshopAccessGranted = true;
    if (id === "final") {
      state.quest1Complete = true;
      state.completedAt ??= Date.now();
      queue("reward");
      queue("summary");
      queue("rest");
    }
    commit();
  }
  function explore(id, action) {
    const entry = data.config.exploration[action];
    if (!entry || !state.done.intro || state.galleryOpened) return false;
    const energy =
      action === "work"
        ? data.rewards.work_reward
        : data.rewards.exploration[action];
    hooks.energy(energy);
    hooks.notice(entry.text);
    if (!state.explored.includes(id)) state.explored.push(id);
    if (state.explored.length >= 2) queue("investigate");
    commit();
    return true;
  }
  function diagnose() {
    if (
      state.bookNoteRead &&
      state.wireKitCollected &&
      state.resonatorInspected
    )
      queue("diagnosis");
    commit();
  }
  function goal() {
    if (state.quest1Complete) return "complete";
    if (state.repairedResonator) return "return";
    if (state.workshopAccessGranted) return "workshop";
    if (state.diagnosed) return "admin";
    if (state.gallerySolved) return "secret";
    if (state.galleryNoteRead) return "arrange";
    if (state.galleryOpened) return "gallery";
    return "exploration";
  }
  const stages = [
    "intro",
    "exploration",
    "gallery",
    "arrange",
    "secret",
    "admin",
    "workshop",
    "repair",
    "return",
    "complete",
  ];
  function jump(id) {
    const index = stages.indexOf(id);
    state = hooks.save.quest01 = fresh();
    if (index >= 1) {
      state.done.intro = true;
      state.queue = [];
    }
    if (index >= 2) {
      state.explored = ["cat_78", "iguana_4"];
      state.galleryOpened = state.done.investigate = true;
    }
    if (index >= 3) {
      state.galleryNoteRead = true;
      state.galleryMode = "puzzle";
    }
    if (index >= 4) {
      state.gallerySolved = state.done.discovery = true;
      state.gallery = [...data.gallery.layout.solution];
    }
    if (index >= 5) {
      Object.assign(state, {
        bookNoteRead: true,
        wireKitCollected: true,
        resonatorInspected: true,
        diagnosed: true,
        secretEntered: true,
      });
      state.done.secret = state.done.diagnosis = true;
    }
    if (index >= 6) state.workshopAccessGranted = state.done.access = true;
    if (index >= 7) state.journalRead = state.grantSeen = true;
    if (index >= 8) {
      state.repairedResonator = state.done.repaired = true;
      state.wireKitCollected = false;
      state.wires = data.resonator.layout.starts.map((wire) => wire.target - 1);
    }
    if (index >= 9) {
      state.sourceRestored = state.quest1Complete = true;
      state.done.final = state.done.rest = true;
    }
    commit();
  }
  return {
    get state() {
      return state;
    },
    data,
    commit,
    queue,
    finish,
    explore,
    diagnose,
    goal,
    stages,
    jump,
  };
}
