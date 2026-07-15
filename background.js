chrome.runtime.onInstalled.addListener(async () => {
  const { firstInstall } = await chrome.storage.local.get("firstInstall");
  if (!firstInstall) {
    await chrome.storage.local.set({ firstInstall: Date.now(), enabled: true });
    ("[LEW] firstInstall сохранён:", new Date().toISOString());
  }
});
