(() => {
  const section = document.querySelector("#interactive-editing");
  if (!section) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const examples = Array.from(section.querySelectorAll(".annotation-example"));
  const active = new WeakMap();

  // The mask isolates the user’s actual pen strokes and marked regions in each input.
  let maskReady;
  function loadMask() {
    if (!maskReady) {
      const mask = new Image();
      mask.src = "assets/interactive-edits/ink-mask.webp";
      maskReady = mask.decode();
    }
    return maskReady;
  }

  function clear(example) {
    active.delete(example);
    example.classList.remove("annotation-playing");
    example.querySelectorAll(".annotation-overlay").forEach(layer => layer.remove());
  }

  function overlay(source, kind) {
    const image = source.cloneNode(false);
    image.className = "annotation-overlay annotation-" + kind;
    image.alt = "";
    image.setAttribute("aria-hidden", "true");
    image.loading = "eager";
    return image;
  }

  async function play(example, animateInput = true) {
    clear(example);
    if (reducedMotion.matches) return;
    const run = {};
    active.set(example, run);
    const [input, result] = example.querySelectorAll(".annotation-image > img");
    try {
      await Promise.all([input.decode(), result.decode(), animateInput && loadMask()]);
      if (active.get(example) !== run || reducedMotion.matches) return;
      const before = overlay(input, "before");
      before.addEventListener("animationend", () => {
        if (active.get(example) === run) clear(example);
      }, {once: true});
      if (animateInput) input.after(overlay(input, "ink"));
      result.after(before);
      example.classList.add("annotation-playing");
    } catch {
      if (active.get(example) === run) clear(example);
    }
  }

  const visible = new Set();
  const seen = new WeakSet();
  const timers = new Map();
  function scheduleReplay(example) {
    clearInterval(timers.get(example));
    timers.delete(example);
    if (!visible.has(example) || document.hidden || reducedMotion.matches) {
      clear(example);
      return;
    }
    if (!seen.has(example)) {
      seen.add(example);
      play(example);
    }
    timers.set(example, setInterval(() => play(example, false), 5000));
  }

  const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= .35) visible.add(entry.target);
      else visible.delete(entry.target);
      scheduleReplay(entry.target);
    }
  }, {threshold: .35}) : null;

  for (const example of examples) {
    const replay = example.querySelector(".annotation-replay");
    replay.hidden = false;
    replay.addEventListener("click", () => {
      seen.add(example);
      scheduleReplay(example);
      play(example);
    });
    if (observer) observer.observe(example);
    else {
      visible.add(example);
      scheduleReplay(example);
    }
  }
  function refreshReplays() { examples.forEach(scheduleReplay); }
  document.addEventListener("visibilitychange", refreshReplays);
  reducedMotion.addEventListener("change", refreshReplays);
  // Keep the same view and zoom when comparing the two full-size images.
  const dialog = document.querySelector("#figure-view");
  const toggle = dialog.querySelector("#annotation-switch");
  const detailImage = dialog.querySelector(".figure-scroll img");
  const title = dialog.querySelector("#figure-label");
  let pair = [];
  let selected = 0;
  function updateToggle() {
    toggle.textContent = selected === 0 ? "Show edited result" : "Show annotated input";
  }
  section.addEventListener("click", event => {
    const button = event.target.closest(".annotation-image");
    if (!button) return;
    pair = Array.from(button.closest(".annotation-pair").querySelectorAll("figure"));
    selected = pair.indexOf(button.closest("figure"));
    updateToggle();
    toggle.hidden = false;
  });
  toggle.addEventListener("click", () => {
    selected = 1 - selected;
    const figure = pair[selected];
    const img = figure.querySelector("img");
    detailImage.src = img.currentSrc || img.src;
    detailImage.alt = img.alt;
    title.textContent = figure.dataset.title;
    updateToggle();
  });
  dialog.addEventListener("close", () => { toggle.hidden = true; });

})();
