async function getAutoDayAndPercent() {
  const { firstInstall } = await chrome.storage.local.get("firstInstall");
  const start = firstInstall || Date.now();
  const days = Math.floor((Date.now() - start) / 86400000) + 1;
  const percent = Math.min(days, 100);
  return { days, percent };
}

function showStatus(text) {
  const el = document.getElementById("status");
  el.textContent = text;
  clearTimeout(showStatus._t);
  showStatus._t = setTimeout(() => {
    el.textContent = "";
  }, 2000);
}

async function reloadActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.reload(tab.id);
}

const manualRow = document.getElementById("manualRow");
const manualSlider = document.getElementById("manualSlider");
const manualValue = document.getElementById("manualValue");
const manualToggle = document.getElementById("manualToggle");

function setManualRowEnabled(isManual) {
  manualRow.style.opacity = isManual ? "1" : "0.4";
  manualSlider.disabled = !isManual;
}

async function render() {
  const { days, percent } = await getAutoDayAndPercent();
  const { enabled, manualPercentEnabled, manualPercent } =
    await chrome.storage.local.get([
      "enabled",
      "manualPercentEnabled",
      "manualPercent",
    ]);

  document.getElementById("enabledToggle").checked = enabled !== false;

  manualToggle.checked = manualPercentEnabled === true;
  setManualRowEnabled(manualPercentEnabled === true);

  if (manualPercentEnabled === true) {
    const value = manualPercent || percent;
    manualSlider.value = value;
    manualValue.textContent = value + "%";
    document.getElementById("percent").textContent = value + "%";
    document.getElementById("dayLabel").textContent = `день ${days} (вручную)`;
  } else {
    manualSlider.value = percent;
    manualValue.textContent = percent + "%";
    document.getElementById("percent").textContent = percent + "%";
    document.getElementById("dayLabel").textContent = `день ${days}`;
  }
}

document
  .getElementById("enabledToggle")
  .addEventListener("change", async (e) => {
    await chrome.storage.local.set({ enabled: e.target.checked });
    showStatus(
      e.target.checked
        ? "Включено, обновляю страницу…"
        : "Выключено, обновляю страницу…",
    );
    await reloadActiveTab();
  });

manualToggle.addEventListener("change", async (e) => {
  const isManual = e.target.checked;
  setManualRowEnabled(isManual);

  if (isManual) {
    const { percent } = await getAutoDayAndPercent();
    const current = Number(manualSlider.value) || percent;
    await chrome.storage.local.set({
      manualPercentEnabled: true,
      manualPercent: current,
    });
  } else {
    await chrome.storage.local.set({ manualPercentEnabled: false });
  }

  showStatus("Обновляю страницу…");
  await render();
  await reloadActiveTab();
});

manualSlider.addEventListener("input", () => {
  manualValue.textContent = manualSlider.value + "%";
  document.getElementById("percent").textContent = manualSlider.value + "%";
});

manualSlider.addEventListener("change", async () => {
  const value = Number(manualSlider.value);
  await chrome.storage.local.set({ manualPercent: value });
  showStatus("Обновляю страницу…");
  await reloadActiveTab();
});

document.getElementById("resetBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ firstInstall: Date.now() });
  showStatus("Прогресс сброшен, обновляю страницу…");
  await render();
  await reloadActiveTab();
});

render();
