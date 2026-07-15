(function () {
  const SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEXTAREA",
    "INPUT",
    "SELECT",
    "IFRAME",
    "CODE",
    "PRE",
    "BUTTON",
  ]);

  function isSkippable(node) {
    let el = node.parentElement;
    while (el) {
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.isContentEditable) return true;
      if (el.classList && el.classList.contains("lew-replaced")) return true;
      el = el.parentElement;
    }
    return false;
  }

  function getTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim())
          return NodeFilter.FILTER_REJECT;
        if (isSkippable(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    return nodes;
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedFromString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h << 5) - h + str.charCodeAt(i);
      h |= 0;
    }
    return h;
  }

  function shuffleWithSeed(array, seed) {
    const rand = mulberry32(seed);
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  const WORD_RE = /[А-Яа-яЁё]+/g;

  function countTotalWords(textNodes) {
    let count = 0;
    textNodes.forEach((node) => {
      const matches = node.nodeValue.match(WORD_RE);
      if (matches) count += matches.length;
    });
    return count;
  }

  function buildStemIndex(dictionary) {
    const index = {};
    Object.keys(dictionary).forEach((key) => {
      const s = RuStemmer.stem(key);
      if (!index[s]) index[s] = key;
    });
    return index;
  }

  const STEM_INDEX = buildStemIndex(RU_EN_DICTIONARY);

  function findCandidates(textNodes, dictionary) {
    const candidates = [];
    let exactMatches = 0;
    let stemMatches = 0;
    textNodes.forEach((node) => {
      const text = node.nodeValue;
      let match;
      WORD_RE.lastIndex = 0;
      while ((match = WORD_RE.exec(text))) {
        const word = match[0];
        const lower = word.toLowerCase();
        let dictKey = null;

        if (dictionary[lower]) {
          dictKey = lower;
          exactMatches++;
        } else {
          const s = RuStemmer.stem(lower);
          if (STEM_INDEX[s]) {
            dictKey = STEM_INDEX[s];
            stemMatches++;
          }
        }

        if (dictKey) {
          candidates.push({ node, word, dictKey, index: match.index });
        }
      }
    });
    `[LEW] Точных совпадений: ${exactMatches}, по основе слова: ${stemMatches}`;
    return candidates;
  }

  function preserveCase(original, translation) {
    if (
      original[0] === original[0].toUpperCase() &&
      original[0] !== original[0].toLowerCase()
    ) {
      return translation.charAt(0).toUpperCase() + translation.slice(1);
    }
    return translation;
  }

  function applyReplacements(candidatesByNode, dictionary) {
    candidatesByNode.forEach((positions, node) => {
      positions.sort((a, b) => a.index - b.index);
      const text = node.nodeValue;
      const frag = document.createDocumentFragment();
      let cursor = 0;
      positions.forEach(({ word, dictKey, index }) => {
        if (index > cursor) {
          frag.appendChild(document.createTextNode(text.slice(cursor, index)));
        }
        const span = document.createElement("span");
        span.className = "lew-replaced";
        span.title = word;
        span.textContent = preserveCase(word, dictionary[dictKey]);
        frag.appendChild(span);
        cursor = index + word.length;
      });
      if (cursor < text.length) {
        frag.appendChild(document.createTextNode(text.slice(cursor)));
      }
      if (node.parentNode) {
        node.parentNode.replaceChild(frag, node);
      }
    });
  }

  async function getPercentForToday() {
    const { firstInstall, manualPercentEnabled, manualPercent } =
      await chrome.storage.local.get([
        "firstInstall",
        "manualPercentEnabled",
        "manualPercent",
      ]);
    const start = firstInstall || Date.now();
    const days = Math.floor((Date.now() - start) / 86400000) + 1;

    if (manualPercentEnabled === true && typeof manualPercent === "number") {
      const percent = Math.min(Math.max(manualPercent, 0), 100);
      return { days, percent, manual: true };
    }

    return { days, percent: Math.min(days, 100), manual: false };
  }

  async function processPage(root) {
    const { enabled } = await chrome.storage.local.get("enabled");
    if (enabled === false) return;

    const { days, percent, manual } = await getPercentForToday();
    const textNodes = getTextNodes(root);
    const totalWords = countTotalWords(textNodes);
    const candidates = findCandidates(textNodes, RU_EN_DICTIONARY);

    `[LEW] День ${days}, целевой процент ${percent}% (${manual ? "вручную" : "авто"}), всего слов на странице: ${totalWords}, из них в словаре: ${candidates.length}`;

    if (!candidates.length) return;

    const todayKey = new Date().toISOString().slice(0, 10) + location.href;
    const seed = seedFromString(todayKey);
    const shuffled = shuffleWithSeed(candidates, seed);

    let targetCount = Math.ceil((totalWords * percent) / 100);
    targetCount = Math.min(targetCount, candidates.length);
    if (percent > 0 && candidates.length > 0) {
      targetCount = Math.max(targetCount, 1);
    }
    const toReplace = shuffled.slice(0, targetCount);

    `[LEW] Заменяем ${toReplace.length} слов из ${candidates.length}`;

    const byNode = new Map();
    toReplace.forEach((c) => {
      if (!byNode.has(c.node)) byNode.set(c.node, []);
      byNode.get(c.node).push(c);
    });

    applyReplacements(byNode, RU_EN_DICTIONARY);
  }

  processPage(document.body);

  let debounceTimer = null;
  let pendingNodes = [];
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((n) => {
        if (
          n.nodeType === Node.ELEMENT_NODE &&
          !n.classList?.contains("lew-replaced")
        ) {
          pendingNodes.push(n);
        }
      });
    });
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const nodes = pendingNodes;
      pendingNodes = [];
      nodes.forEach((n) => processPage(n));
    }, 500);
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
