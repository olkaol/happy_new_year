const windowBackgrounds = new Map();

function windowAsset(source, image) {
  const asset = { source, pending: true };
  asset.ready = image.decode().catch(() => {}).then(() => {
    asset.pending = false;
  });
  return asset;
}

// Keep the modal open for input and quest sequencing while its current view loads.
function prepareWindowAssets(root, signal) {
  const images = new WeakMap();
  const renders = new Set();
  const watchedBackgrounds = new WeakSet();
  const artSelector = 'img[src], .sf-paper, .sf-book, .sf-grant-slip, [style*="background-image"]';
  const status = document.createElement("div");
  status.className = "window-loading-status";
  status.setAttribute("role", "status");
  status.textContent = "Загружаем окно…";
  status.hidden = true;
  root.append(status);
  let loading = false;
  let focusedControl;

  function setLoading(next) {
    if (loading === next) return;
    loading = next;
    if (loading)
      focusedControl = root.contains(document.activeElement) ? document.activeElement : null;
    status.hidden = !loading;
    root.toggleAttribute("data-window-loading", loading);
    if (loading) root.setAttribute("aria-busy", "true");
    else {
      root.removeAttribute("aria-busy");
      if (!signal.aborted && document.activeElement === document.body && focusedControl?.isConnected)
        focusedControl.focus({ preventScroll: true });
    }
  }

  function scan() {
    if (signal.aborted) return;
    let pending = renders.size > 0;
    for (const element of root.querySelectorAll(artSelector)) {
      if (element.closest("[hidden], .hidden")) continue;
      if (element instanceof HTMLImageElement) {
        if (!element.getAttribute("src")) continue;
        const source = element.src;
        let asset = images.get(element);
        if (asset?.source !== source) {
          asset = windowAsset(source, element);
          images.set(element, asset);
          asset.ready.then(scan);
        }
        pending ||= asset.pending;
      } else {
        const match = getComputedStyle(element).backgroundImage.match(/^url\("(.*)"\)$/);
        if (!match) continue;
        const source = match[1];
        let asset = windowBackgrounds.get(source);
        if (!asset) {
          const image = new Image();
          image.src = source;
          asset = windowAsset(source, image);
          windowBackgrounds.set(source, asset);
        }
        if (asset.pending && !watchedBackgrounds.has(asset)) {
          watchedBackgrounds.add(asset);
          asset.ready.then(scan);
        }
        pending ||= asset.pending;
      }
    }
    setLoading(pending);
  }

  function wait(task) {
    if (signal.aborted) return;
    renders.add(task);
    setLoading(true);
    function done() {
      renders.delete(task);
      scan();
    }
    task.then(done, done);
  }

  const observer = new MutationObserver((mutations) => {
    if (mutations.some(({ type, target, addedNodes, removedNodes }) => {
      if (target === status) return false;
      if (type === "attributes")
        return target.matches(artSelector) || target.querySelector(artSelector);
      return [...addedNodes, ...removedNodes].some((node) =>
        node instanceof Element && (node.matches(artSelector) || node.querySelector(artSelector))
      );
    })) scan();
  });
  observer.observe(root, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ["src", "hidden", "class", "style"],
  });
  signal.addEventListener("abort", () => {
    observer.disconnect();
    status.remove();
    setLoading(false);
  }, { once: true });
  queueMicrotask(scan);
  return { wait };
}
