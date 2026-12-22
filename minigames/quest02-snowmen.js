function renderHelperPair(parent, ids = []) {
  const row = ui.node("div", parent, "", "q2-helpers");
  for (let i = 0; i < 2; i++) {
    const slot = ui.node("div", row, "", "q2-card q2-helper");
    const recipe = quest02Data.snowmen.recipes.find(
      (entry) => entry.id === ids[i],
    );
    if (recipe) {
      quest02Image(slot, `snowmen/${recipe.id}.png`, recipe.name);
      ui.node("strong", slot, recipe.name);
    } else ui.text(slot, "Помощник " + (i + 1));
  }
  return row;
}
function openSnowWorkshop(state) {
  const { ingredients, recipes, pairs } = quest02Data.snowmen;
  state.helpers ??= [];
  state.snowIngredients ??= [];
  state.recipePage ??= 0;
  if (state.snowSlot === undefined)
    state.snowSlot = state.helpers.length === 2 ? null : state.helpers.length;
  const panel = ui.open("Мастерская снеговиков", false, "snow-workshop");
  let message = "";
  function render() {
    panel.replaceChildren();
    ui.text(panel, "Приготовь двух помощников Деда Мороза.");
    const row = renderHelperPair(panel, state.helpers);
    if (state.helpersDelivered) return;
    row.querySelectorAll(".q2-helper").forEach((slot, index) => {
      if (!state.helpers[index]) return;
      ui.button(slot, "Заменить", () => {
        state.snowSlot = index;
        state.snowPreview = null;
        state.snowIngredients = [];
        checkpoint();
        render();
      }).classList.add("secondary");
    });
    if (validHelpers(state) && state.snowSlot === null) {
      const pair = state.helpers.map((id) => recipes.find((r) => r.id === id));
      const key = pair
        .map((r) => r.role)
        .sort()
        .join("|");
      ui.text(panel, pairs[key]);
      if (pair.some((r) => r.ids.includes("empathy")))
        ui.text(panel, "В команде есть тот, кто замечает переживания детей");
      ui.button(panel, "Готово", () => {
        if (!validHelpers(state)) return;
        const newGoal = !state.twoHelpersReady ? "delivery" : null;
        advanceQuest02({ twoHelpersReady: true }, newGoal);
        ui.close();
      });
      return;
    }
    if (state.snowSlot === null) {
      ui.button(panel, "Приготовить второго", () => {
        state.snowSlot = 1;
        checkpoint();
        render();
      });
      return;
    }
    const grid = ui.node("div", panel, "", "q2-columns");
    const work = ui.node("div", grid, "", "q2-card");
    const heading = ui.node("div", work, "", "sf-between");
    ui.heading(heading, "Ингредиенты");
    ui.node("small", heading, `Выбрано ${state.snowIngredients.length}/3`);
    const preview = recipes.find((r) => r.id === state.snowPreview);
    if (preview) {
      const result = ui.node("div", work, "", "q2-snow-result");
      quest02Image(result, `snowmen/${preview.id}.png`, preview.name);
      ui.heading(result, preview.name);
      ui.text(result, preview.text);
      ui.button(result, "Оставить помощника", () => {
        if (matchingSnowman(state.snowIngredients, recipes)?.id !== preview.id)
          return;
        if (state.helpers[state.snowSlot] !== preview.id)
          state.twoHelpersReady = false;
        state.helpers[state.snowSlot] = preview.id;
        state.snowPreview = null;
        state.snowSlot = null;
        state.snowIngredients = [];
        checkpoint();
        render();
      });
      ui.button(result, "Переделать", () => {
        state.snowPreview = null;
        checkpoint();
        render();
      }).classList.add("secondary");
    } else {
      const picker = ui.node("div", work, "", "q2-ingredients");
      for (const ingredient of ingredients) {
        const pressed = state.snowIngredients.includes(ingredient.id);
        const b = ui.button(picker, "", () => {
          state.snowIngredients = pressed
            ? state.snowIngredients.filter((id) => id !== ingredient.id)
            : [...state.snowIngredients, ingredient.id];
          message = "";
          checkpoint();
          render();
        });
        b.classList.add("secondary");
        b.dataset.ingredient = ingredient.id;
        b.setAttribute("aria-pressed", pressed);
        b.disabled = !pressed && state.snowIngredients.length >= 3;
        quest02Image(b, `ingredients/${ingredient.id}.png`, "");
        ui.node("span", b, ingredient.qty + " " + ingredient.name);
      }
      const mixing = ui.node("div", work, "", "q2-mixing");
      quest02Image(mixing, "closeups/snow_table.png", "Стол со снежной массой", "q2-snow-table");
      const selected = ui.node("div", mixing);
      const slots = ui.node("div", selected, "", "q2-mixing-slots");
      for (let index = 0; index < 3; index++) {
        const id = state.snowIngredients[index];
        const slot = ui.node("div", slots);
        if (id) quest02Image(slot, `ingredients/${id}.png`, ingredients.find((item) => item.id === id).name);
        else slot.textContent = "＋";
      }
      const mix = ui.button(selected, "Смешать", () => {
        const recipe = matchingSnowman(state.snowIngredients, recipes);
        gameAudio.effect(recipe ? "success" : "error");
        if (recipe) {
          state.snowPreview = recipe.id;
          checkpoint();
        } else
          message =
            "Оу! Кажется, снежная масса не держит форму. Поищи другую комбинацию в книге рецептов";
        render();
      });
      mix.disabled = state.snowIngredients.length !== 3;
      if (message) {
        const feedback = ui.text(work, message, "q2-mail-hint");
        feedback.setAttribute("role", "status");
      }
    }
    const binding = ui.node("div", grid, "", "q2-card");
    ui.heading(binding, "Книга рецептов");
    const spread = ui.node("div", binding, "", "q2-recipe-spread");
    const first = Math.floor(state.recipePage / 2) * 2;
    for (const [offset, recipe] of recipes.slice(first, first + 2).entries()) {
      const leaf = ui.node("section", spread, "", "q2-recipe-leaf");
      ui.heading(leaf, `Рецепт ${first + offset + 1}`);
      ui.text(leaf, "Ингредиенты:");
      const list = ui.node("ul", leaf);
      for (const id of recipe.ids) {
        const item = ingredients.find((i) => i.id === id);
        ui.node("li", list, item.qty + " " + item.name);
      }
    }
    const nav = ui.node("nav", binding, "", "sf-between");
    function turn(delta) {
      state.recipePage = first + delta;
      checkpoint();
      render();
    }
    ui.button(nav, "Назад", () => turn(-2)).disabled = first === 0;
    ui.node("small", nav, `${first + 1}–${Math.min(first + 2, recipes.length)} / ${recipes.length}`);
    ui.button(nav, "Далее", () => turn(2)).disabled = first + 2 >= recipes.length;
    const helpers = ui.node("div", binding, "", "sf-between");
    ui.heading(helpers, "Помощники");
    ui.node("small", helpers, `${state.helpers.length}/2`);
    binding.append(row);
  }
  render();
}
