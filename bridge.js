const DEFAULT_THRESHOLDS = {
  trending: 1000,
  viral: 10000,
};
const DEFAULT_COLUMNS = [
  { id: 'rank',     visible: true  },
  { id: 'icon',     visible: true  },
  { id: 'handle',   visible: false },
  { id: 'preview',  visible: true  },
  { id: 'views',    visible: true  },
  { id: 'velocity', visible: true  },
];
const KNOWN_COLUMN_IDS = DEFAULT_COLUMNS.map((c) => c.id);
const CONTENT_MESSAGE_KEYS = [
  'contentViews',
  'contentLikes',
  'contentRetweets',
  'contentReplies',
  'contentBookmarks',
  'contentVelocity',
  'contentViralScore',
  'contentPosted',
  'contentLeaderboardTitle',
  'contentLeaderboardDragToMove',
  'contentLeaderboardBackToPrevious',
  'contentLeaderboardTotalViews',
  'contentCopyMdLabel',
  'contentCopyMdDone',
  'contentCopyMdAttribution',
  'contentCopyMdNoTweetFound',
  'contentCopyMdCopyFailed',
  'contentFallbackTweetLabel',
  'contentStarChartMenuLabel',
  'contentStarChartAttribution',
  'contentStarChartTitle',
  'contentStarChartLoading',
  'contentStarChartProgress',
  'contentStarChartRateLimited',
  'contentStarChartDone',
  'contentStarChartDoneTruncated',
  'contentStarChartError',
  'contentStarChartNoTweetFound',
  'contentStarChartModuleNotLoaded',
  'contentStarChartLegendRT',
  'contentStarChartLegendQuote',
  'contentStarChartLegendBoth',
  'contentStarChartClose',
  'contentStarChartStatRetweets',
  'contentStarChartStatQuotes',
  'contentStarChartStatSupporters',
  'contentStarChartStatSpan',
  'contentStarChartSearchPlaceholder',
  'contentStarChartRiverTitle',
  'contentStarChartRiverEmpty',
  'contentStarChartEmpty',
  'contentStarChartReset',
  'contentStarChartHeroEyebrow',
  'contentStarChartHeroTitle',
  'contentStarChartTitleLabel',
  'contentStarChartStatsSectionTitle',
  'contentStarChartPeopleSectionTitle',
  'contentStarChartFilterAll',
  'contentStarChartFilterRetweet',
  'contentStarChartFilterQuote',
  'contentStarChartFilterBoth',
  'contentStarChartRiverPrev',
  'contentStarChartRiverNext',
];

const DEFAULT_FEATURES = {
  featureVelocityLeaderboard: false,
  featureCopyAsMarkdown: true,
  featureStarChart: true,
  leaderboardCount: 10,
  leaderboardColumns: DEFAULT_COLUMNS,
  featureGrokReply: false,
  grokCommentPrompt: '[post]\n\nWrite 10 replies to this post. Put each reply in its own code block.',
  grokPromptTemplates: [
    { id: 'default', name: 'Reply ideas', prompt: '[post]\n\nWrite 10 replies to this post. Put each reply in its own code block.' },
    { id: 'short', name: 'Short and friendly', prompt: '[post]\n\nWrite 10 short, natural replies to this post that sound like a real person, in the language of the post. Put each reply in its own code block.' },
    { id: 'sharp', name: 'Clear opinion', prompt: '[post]\n\nWrite 10 replies to this post that take a clear position and add information, without attacking anyone. Put each reply in its own code block.' },
  ],
  grokArticlePromptTemplates: [
    { id: 'article-default', name: 'Reply to an article', prompt: 'Here is a long post from X:\n\n[post]\n\nWrite 10 replies. Each one answers a specific point or argument in the text (agree, question or add to it), avoids empty praise and sounds natural. Put each reply in its own code block.' },
    { id: 'article-deep', name: 'Deeper discussion', prompt: 'Here is a long post:\n\n[post]\n\nPick the 3 to 5 points most worth discussing and write 1 or 2 informative replies to each (a further thought, a counterexample or a question). Put each reply in its own code block.' },
  ],
  grokSelectedPromptId: 'default',
  grokSelectedArticlePromptId: 'article-default',
  grokTemporaryChat: true,
};
const STORAGE_DEFAULTS = { ...DEFAULT_THRESHOLDS, ...DEFAULT_FEATURES };

function normalizeLeaderboardCount(v) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return 10;
  return Math.max(1, Math.min(50, n));
}

function normalizeLeaderboardColumns(raw) {
  if (!Array.isArray(raw)) return DEFAULT_COLUMNS.map((c) => ({ ...c }));
  const seen = new Set();
  const out = [];
  for (const c of raw) {
    if (!c || typeof c.id !== 'string') continue;
    if (!KNOWN_COLUMN_IDS.includes(c.id)) continue;
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    out.push({ id: c.id, visible: !!c.visible });
  }
  // Append any columns the user's stored config is missing (forward compat)
  for (const def of DEFAULT_COLUMNS) {
    if (!seen.has(def.id)) out.push({ ...def });
  }
  return out;
}

function normalizeGrokPromptTemplates(raw, legacyPrompt) {
  const source = Array.isArray(raw) && raw.length
    ? raw
    : [{ id: 'default', name: 'Reply ideas', prompt: legacyPrompt || DEFAULT_FEATURES.grokCommentPrompt }];
  const seen = new Set();
  const out = [];
  for (const item of source) {
    const prompt = String(item?.prompt || '').trim();
    if (!prompt) continue;
    const id = String(item?.id || `tpl-${out.length + 1}`).trim() || `tpl-${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name: String(item?.name || `Template ${out.length + 1}`).trim() || `Template ${out.length + 1}`,
      prompt,
    });
  }
  return out.length ? out : DEFAULT_FEATURES.grokPromptTemplates.map((tpl) => ({ ...tpl }));
}

function normalizeThresholds(raw) {
  const trending = Number.parseInt(raw?.trending, 10);
  const viral = Number.parseInt(raw?.viral, 10);
  const next = {
    trending: Number.isFinite(trending) && trending > 0 ? trending : DEFAULT_THRESHOLDS.trending,
    viral: Number.isFinite(viral) && viral > 0 ? viral : DEFAULT_THRESHOLDS.viral,
  };
  if (next.viral <= next.trending) {
    next.viral = Math.max(next.trending + 1, DEFAULT_THRESHOLDS.viral);
  }
  return next;
}

function getLocalizedMessages() {
  const out = {};
  for (const key of CONTENT_MESSAGE_KEYS) {
    try {
      out[key] = chrome.i18n.getMessage(key) || key;
    } catch (_) {
      out[key] = key;
    }
  }
  return out;
}

function pushSettings(raw) {
  window.postMessage({
    type: 'XVM_SETTINGS_UPDATE',
    thresholds: normalizeThresholds(raw),
    featureVelocityLeaderboard: !!raw?.featureVelocityLeaderboard,
    featureCopyAsMarkdown: raw?.featureCopyAsMarkdown !== false,
    featureStarChart: raw?.featureStarChart !== false,
    leaderboardCount: normalizeLeaderboardCount(raw?.leaderboardCount),
    leaderboardColumns: normalizeLeaderboardColumns(raw?.leaderboardColumns),
    messages: getLocalizedMessages(),
  }, '*');
}

// Guard all chrome.* calls against extension context invalidation
// (happens when extension is reloaded while page is still open)
function safeChromeCall(fn) {
  try {
    if (chrome?.runtime?.id) fn();
  } catch (e) {}
}

safeChromeCall(() => {
  chrome.storage.sync.get(STORAGE_DEFAULTS, (items) => {
    pushSettings(items);
  });
});

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const type = event.data?.type;

  if (type === 'XVM_REQUEST_SETTINGS') {
    safeChromeCall(() => {
      chrome.storage.sync.get(STORAGE_DEFAULTS, (items) => {
        pushSettings(items);
      });
    });
    return;
  }

  if (type === 'XVM_LB_POS_REQUEST') {
    safeChromeCall(() => {
      chrome.storage.local.get({ xvmLeaderboardPos: null }, (items) => {
        if (items.xvmLeaderboardPos) {
          window.postMessage({ type: 'XVM_LB_POS_LOAD', pos: items.xvmLeaderboardPos }, '*');
        }
      });
    });
    return;
  }

  if (type === 'XVM_LB_SIZE_REQUEST') {
    safeChromeCall(() => {
      chrome.storage.local.get({ xvmLeaderboardWidth: null }, (items) => {
        if (Number.isFinite(items.xvmLeaderboardWidth)) {
          window.postMessage({ type: 'XVM_LB_SIZE_LOAD', width: items.xvmLeaderboardWidth }, '*');
        }
      });
    });
    return;
  }

  if (type === 'XVM_LB_POS_SAVE' && event.data.pos) {
    safeChromeCall(() => {
      chrome.storage.local.set({ xvmLeaderboardPos: event.data.pos });
    });
    return;
  }

  if (type === 'XVM_LB_SIZE_SAVE' && Number.isFinite(event.data.width)) {
    safeChromeCall(() => {
      chrome.storage.local.set({ xvmLeaderboardWidth: event.data.width });
    });
    return;
  }

  if (type === 'XVM_LB_HEIGHT_REQUEST') {
    safeChromeCall(() => {
      chrome.storage.local.get({ xvmLeaderboardHeight: null }, (items) => {
        if (Number.isFinite(items.xvmLeaderboardHeight)) {
          window.postMessage({ type: 'XVM_LB_HEIGHT_LOAD', height: items.xvmLeaderboardHeight }, '*');
        }
      });
    });
    return;
  }

  if (type === 'XVM_LB_HEIGHT_SAVE' && Number.isFinite(event.data.height)) {
    safeChromeCall(() => {
      chrome.storage.local.set({ xvmLeaderboardHeight: event.data.height });
    });
    return;
  }

  if (type === 'XVM_SC_TEMPLATES_REQUEST') {
    const ops = ['Retweeters', 'SearchTimeline', '_global'];
    const defaults = {};
    for (const op of ops) defaults[`xvmStarChartTemplate_${op}`] = null;
    safeChromeCall(() => {
      chrome.storage.local.get(defaults, (items) => {
        const templates = {};
        for (const op of ops) {
          const v = items[`xvmStarChartTemplate_${op}`];
          if (v) templates[op] = v;
        }
        window.postMessage({
          type: 'XVM_SC_TEMPLATES_LOAD',
          templates,
        }, '*');
      });
    });
    return;
  }

  if (type === 'XVM_SC_TEMPLATE_CAPTURE' && event.data.op && event.data.template) {
    const storageKey = `xvmStarChartTemplate_${event.data.op}`;
    safeChromeCall(() => {
      chrome.storage.local.get({ [storageKey]: {} }, (items) => {
        const cur = items[storageKey] || {};
        const next = { ...cur, ...event.data.template, capturedAt: Date.now() };
        chrome.storage.local.set({ [storageKey]: next });
      });
    });
    return;
  }

  if (type === 'XVM_GROK_SETTINGS_REQUEST') {
    safeChromeCall(() => {
      chrome.storage.sync.get({
        featureGrokReply: DEFAULT_FEATURES.featureGrokReply,
        grokCommentPrompt: DEFAULT_FEATURES.grokCommentPrompt,
        grokPromptTemplates: DEFAULT_FEATURES.grokPromptTemplates,
        grokArticlePromptTemplates: DEFAULT_FEATURES.grokArticlePromptTemplates,
        grokSelectedPromptId: DEFAULT_FEATURES.grokSelectedPromptId,
        grokSelectedArticlePromptId: DEFAULT_FEATURES.grokSelectedArticlePromptId,
        grokTemporaryChat: DEFAULT_FEATURES.grokTemporaryChat,
      }, (syncItems) => {
        chrome.storage.local.get({ xvmGrokCapturedTxId: null }, (localItems) => {
          const promptTemplates = normalizeGrokPromptTemplates(syncItems.grokPromptTemplates, syncItems.grokCommentPrompt);
          const articlePromptTemplates = normalizeGrokPromptTemplates(syncItems.grokArticlePromptTemplates) ;
          window.postMessage({
            type: 'XVM_GROK_SETTINGS_LOAD',
            enabled: syncItems.featureGrokReply === true,
            promptTemplate: promptTemplates[0]?.prompt || DEFAULT_FEATURES.grokCommentPrompt,
            promptTemplates,
            articlePromptTemplates: articlePromptTemplates.length ? articlePromptTemplates : DEFAULT_FEATURES.grokArticlePromptTemplates,
            selectedPromptId: syncItems.grokSelectedPromptId || promptTemplates[0]?.id || 'default',
            selectedArticlePromptId: syncItems.grokSelectedArticlePromptId || (articlePromptTemplates[0]?.id) || DEFAULT_FEATURES.grokSelectedArticlePromptId,
            temporaryChat: syncItems.grokTemporaryChat !== false,
            capturedTxId: localItems.xvmGrokCapturedTxId,
          }, '*');
        });
      });
    });
    return;
  }

  // Persist a tx-id observed on a real X-UI add_response.json POST.
  // Stored as { txId, capturedAt } in chrome.storage.local. Used as fallback
  // when self-generated tx-ids fail signature validation (e.g. after X
  // redeploys their bundle and our algorithm port is briefly out of date).
  if (type === 'XVM_GROK_CAPTURE_SET' && typeof event.data.txId === 'string' && event.data.txId.length > 16) {
    safeChromeCall(() => chrome.storage.sync.get({ featureGrokReply: false }, (items) => {
      if (items.featureGrokReply !== true) return; // Keep nothing for a helper that is off.
      chrome.storage.local.set({
        xvmGrokCapturedTxId: { txId: event.data.txId, capturedAt: Date.now() },
      });
    }));
    return;
  }

  if (type === 'XVM_GROK_CAPTURE_CLEAR') {
    safeChromeCall(() => chrome.storage.local.remove('xvmGrokCapturedTxId'));
    return;
  }
});

// One-time cleanup of legacy captured template (no longer used after self-gen
// rollout). Idempotent flag avoids the IPC on every page load.
safeChromeCall(() => {
  chrome.storage.local.get({ xvmLegacyGrokTemplateCleared: false }, (items) => {
    if (items.xvmLegacyGrokTemplateCleared) return;
    chrome.storage.local.remove('xvmGrokEndpointTemplate', () => {
      chrome.storage.local.set({ xvmLegacyGrokTemplateCleared: true });
    });
  });
});

safeChromeCall(() => {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    const grokTouched = changes.featureGrokReply || changes.grokCommentPrompt || changes.grokPromptTemplates || changes.grokArticlePromptTemplates || changes.grokSelectedPromptId || changes.grokSelectedArticlePromptId || changes.grokTemporaryChat;
    if (!changes.trending && !changes.viral && !changes.featureVelocityLeaderboard && !changes.featureCopyAsMarkdown && !changes.featureStarChart && !changes.leaderboardCount && !changes.leaderboardColumns && !grokTouched) return;

    safeChromeCall(() => {
      chrome.storage.sync.get(STORAGE_DEFAULTS, (items) => {
        pushSettings(items);
      });
      if (changes.featureGrokReply && changes.featureGrokReply.newValue !== true) chrome.storage.local.remove('xvmGrokCapturedTxId');
      if (grokTouched) {
        chrome.storage.sync.get({
          featureGrokReply: DEFAULT_FEATURES.featureGrokReply,
          grokCommentPrompt: DEFAULT_FEATURES.grokCommentPrompt,
          grokPromptTemplates: DEFAULT_FEATURES.grokPromptTemplates,
          grokArticlePromptTemplates: DEFAULT_FEATURES.grokArticlePromptTemplates,
          grokSelectedPromptId: DEFAULT_FEATURES.grokSelectedPromptId,
          grokSelectedArticlePromptId: DEFAULT_FEATURES.grokSelectedArticlePromptId,
          grokTemporaryChat: DEFAULT_FEATURES.grokTemporaryChat,
        }, (items) => {
          const promptTemplates = normalizeGrokPromptTemplates(items.grokPromptTemplates, items.grokCommentPrompt);
          const articlePromptTemplates = normalizeGrokPromptTemplates(items.grokArticlePromptTemplates);
          window.postMessage({
            type: 'XVM_GROK_SETTINGS_LOAD',
            enabled: items.featureGrokReply === true,
            promptTemplate: promptTemplates[0]?.prompt || DEFAULT_FEATURES.grokCommentPrompt,
            promptTemplates,
            articlePromptTemplates: articlePromptTemplates.length ? articlePromptTemplates : DEFAULT_FEATURES.grokArticlePromptTemplates,
            selectedPromptId: items.grokSelectedPromptId || promptTemplates[0]?.id || 'default',
            selectedArticlePromptId: items.grokSelectedArticlePromptId || articlePromptTemplates[0]?.id || DEFAULT_FEATURES.grokSelectedArticlePromptId,
            temporaryChat: items.grokTemporaryChat !== false,
          }, '*');
        });
      }
    });
  });
});

