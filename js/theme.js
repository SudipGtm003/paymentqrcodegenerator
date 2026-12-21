// Run before the stylesheet so a saved dark theme is applied before first paint.
(() => {
  const key = "payProfile.theme";
  const root = document.documentElement;
  function apply(mode) {
    const dark = mode === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="color-scheme"]').content =
      root.dataset.theme;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      const mobile = meta.media.includes("max-width");
      meta.content = mobile
        ? dark
          ? "#073f39"
          : "#007564"
        : dark
          ? "#131f32"
          : "#ffffff";
    });
  }
  let initial = "light";
  try {
    initial = localStorage.getItem(key);
  } catch {}
  apply(initial);
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) apply(e.newValue);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".themeToggle")) return;
    apply(root.dataset.theme === "dark" ? "light" : "dark");
    try {
      localStorage.setItem(key, root.dataset.theme);
    } catch {}
  });
})();
