if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Show installation help only when requested, keeping the scanner unobstructed.
const banner = document.getElementById("installBanner");
if (banner) {
  let prompt;
  const hide = () => banner.classList.remove("show");
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
  });
  window.addEventListener("appinstalled", hide);
  document.getElementById("installClose").onclick = hide;
  document.getElementById("installLater").onclick = hide;
  window.addEventListener("pay-profile-install", async () => {
    if (prompt) {
      const pending = prompt;
      prompt = null;
      try {
        await pending.prompt();
        hide();
        return;
      } catch {}
    }
    const installed =
      matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    document.getElementById("installText").textContent = installed
      ? "Pay Profile is already running as an installed app."
      : /iphone|ipad|ipod/i.test(navigator.userAgent)
        ? "Tap Share, then choose Add to Home Screen."
        : "In your browser menu, choose Install app or Add to Home screen if available.";
    banner.classList.add("show");
    document.getElementById("installClose").focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });
}
