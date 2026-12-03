// BLSC model catalog plugin for OpenCode V2 (>= 2.x, tested on 2.4.3).
//
// The local catalog.json is the source of truth. The plugin registers exactly
// the models listed there, with no timer and no network access during startup.
//
// Manual maintenance:
//   /blsc-sync                 dry-run: show present/missing, price and attribute drift
//   /blsc-sync update          apply: update existing models + prices, delete missing
//   /blsc-sync update GLM-5.5  apply: same, and manually add GLM-5.5
//
// Additions are never automatic. A model must be named explicitly, belong to one
// of the allowed families, be chat-like, and pass a minimal probe.

import { readFile, writeFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BlscRpc } from "./rpc.js";

const ID = "blsc";
const DEFAULT_BASE_URL = "https://llmapi.blsc.cn/v1";
const DEFAULT_MODELS_URL = "https://llmapi.blsc.cn/v1/models";
const DEFAULT_CHAT_URL = "https://llmapi.blsc.cn/v1/chat/completions";
const CATALOG_PATH = process.env.BLSC_CATALOG_PATH || fileURLToPath(new URL("./catalog.json", import.meta.url));
const MODELS_URL = process.env.BLSC_MODELS_URL || DEFAULT_MODELS_URL;
const CHAT_URL = process.env.BLSC_CHAT_URL || DEFAULT_CHAT_URL;
const ALLOWED_FAMILIES = ["Qwen", "GLM", "DeepSeek", "Kimi", "MiniMax", "Hunyuan"];

let activeCatalog = null;
let activeKey = "";

function log(...args) {
  console.log("[blsc]", ...args);
}

async function readCatalog() {
  const raw = await readFile(CATALOG_PATH, "utf8");
  const catalog = JSON.parse(raw);
  if (!catalog || typeof catalog !== "object") throw new Error("catalog.json is not an object");
  if (!catalog.models || typeof catalog.models !== "object") throw new Error("catalog.json has no models");
  if (!catalog.groups || typeof catalog.groups !== "object") throw new Error("catalog.json has no groups");
  return catalog;
}

async function writeCatalog(catalog) {
  const tmp = `${CATALOG_PATH}.tmp-${process.pid}`;
  await writeFile(tmp, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  await rename(tmp, CATALOG_PATH);
}

async function resolveApiKey(ctx, catalog) {
  const direct = process.env.BLSC_API_KEY;
  if (direct) return direct.trim();

  // OpenCode stores a manually connected key as an integration credential.
  // Prefer that over any local file.
  try {
    const connection = await ctx?.integration?.connection?.active?.(ID);
    if (connection) {
      const credential = await ctx.integration.connection.resolve(connection);
      if (credential?.type === "key" && credential.key) return credential.key;
    }
  } catch (e) {
    log(`could not resolve the ${ID} integration credential: ${e?.message ?? e}`);
  }

  // Compatibility fallback for automation. No key file is read.
  return "";
}

function authHeaders(key) {
  return {
    authorization: `Bearer ${key}`,
    accept: "application/json",
  };
}

async function fetchJson(url, init = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let body;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    if (!res.ok) {
      const detail = typeof body === "string" ? body.slice(0, 300) : JSON.stringify(body).slice(0, 300);
      throw new Error(`${res.status} ${res.statusText}: ${detail}`);
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveModels(key) {
  const body = await fetchJson(MODELS_URL, { headers: authHeaders(key) });
  const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body?.models) ? body.models : [];
  const models = rows.filter((m) => m && typeof m.id === "string" && m.id.length > 0);
  if (models.length === 0) throw new Error("model list was empty");
  return models;
}

function familyOf(modelID) {
  if (/^Qwen/i.test(modelID)) return "Qwen";
  if (/^GLM/i.test(modelID)) return "GLM";
  if (/^DeepSeek/i.test(modelID)) return "DeepSeek";
  if (/^Kimi/i.test(modelID)) return "Kimi";
  if (/^MiniMax/i.test(modelID)) return "MiniMax";
  if (/^Hy\d/i.test(modelID)) return "Hunyuan";
  return null;
}

function isChatLike(live) {
  const mode = String(live?.mode || "").trim().toLowerCase();
  if (mode && mode !== "chat") return false;
  const id = String(live?.id || "");
  if (/Embedding|Rerank|OCR|ASR|T2V|I2V|Hailuo|Seedream|CogView|WanX/i.test(id)) return false;
  return true;
}

async function probeModel(key, modelID) {
  try {
    const body = await fetchJson(
      CHAT_URL,
      {
        method: "POST",
        headers: { ...authHeaders(key), "content-type": "application/json" },
        body: JSON.stringify({
          model: modelID,
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
          max_tokens: 16,
          stream: false,
        }),
      },
      30000,
    );
    const ok = Array.isArray(body?.choices) && body.choices.length > 0;
    return ok ? { ok: true } : { ok: false, error: "response has no choices" };
  } catch (e) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

function toModelInfo(id, m) {
  const cap = m.capabilities || {};
  return {
    id,
    modelID: id,
    providerID: ID,
    family: m.group,
    name: m.name || id,
    capabilities: {
      tools: cap.tools !== false,
      input: Array.isArray(cap.input) && cap.input.length ? cap.input : ["text"],
      output: Array.isArray(cap.output) && cap.output.length ? cap.output : ["text"],
    },
    variants: Array.isArray(m.variants) ? m.variants : [],
    time: { released: 0 },
    cost: Array.isArray(m.cost) ? m.cost : [],
    status: "active",
    enabled: m.enabled !== false,
    limit: {
      context: Number(m.limit?.context) || 131072,
      output: Number(m.limit?.output) || 32768,
    },
  };
}

function catalogModelInfos(catalog) {
  return Object.entries(catalog.models).map(([id, m]) => toModelInfo(id, m));
}

function parseArgs(raw) {
  let text = String(raw || "").trim();
  text = text.replace(/^\/?blsc-sync\b/i, "").trim();
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  let apply = false;
  if (tokens[0] && tokens[0].toLowerCase() === "update") {
    apply = true;
    tokens.shift();
  }
  return { apply, addIDs: [...new Set(tokens)] };
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function costEqual(a, b) {
  if (!a || !b) return false;
  return (
    Math.abs(Number(a.input) - Number(b.input)) < 1e-9 &&
    Math.abs(Number(a.output) - Number(b.output)) < 1e-9 &&
    Math.abs(Number(a.cache?.read || 0) - Number(b.cache?.read || 0)) < 1e-9 &&
    Math.abs(Number(a.cache?.write || 0) - Number(b.cache?.write || 0)) < 1e-9
  );
}

function fmtCost(c) {
  if (!c) return "[]";
  return `${c.input} / ${c.output} / ${c.cache?.read ?? 0} / ${c.cache?.write ?? 0}`;
}

async function fetchPricing(catalog) {
  const module = await import("./pricing.mjs");
  return module.fetchPricing(catalog);
}

async function syncCommand({ apply, addIDs, reload, ctx }) {
  const catalog = await readCatalog();
  const key = await resolveApiKey(ctx, catalog);
  if (!key) {
    return [
      "BLSC sync",
      "",
      "error: no BLSC API key was found.",
      "Connect BLSC manually in OpenCode, or set BLSC_API_KEY in the server process.",
    ].join("\n");
  }

  const live = await fetchLiveModels(key);
  const liveMap = new Map(live.map((m) => [m.id, m]));
  const now = new Date().toISOString();

  const currentIDs = Object.keys(catalog.models);
  const present = [];
  const missing = [];
  for (const id of currentIDs) {
    if (liveMap.has(id)) present.push(id);
    else missing.push(id);
  }

  const errors = [];
  const additions = [];
  for (const id of addIDs) {
    if (catalog.models[id]) {
      errors.push(`${id}: already in catalog`);
      continue;
    }
    const lm = liveMap.get(id);
    if (!lm) {
      errors.push(`${id}: not in /v1/models`);
      continue;
    }
    const family = familyOf(id);
    if (!family || !ALLOWED_FAMILIES.includes(family)) {
      errors.push(`${id}: family is not allowed`);
      continue;
    }
    if (!isChatLike(lm)) {
      errors.push(`${id}: not chat-like (mode=${lm.mode || "empty"})`);
      continue;
    }
    const probe = await probeModel(key, id);
    if (!probe.ok) {
      errors.push(`${id}: probe failed: ${probe.error}`);
      continue;
    }
    additions.push({ id, live: lm, family });
  }

  const next = JSON.parse(JSON.stringify(catalog));
  const priceChanges = [];
  const attrChanges = [];
  let pricing = null;
  try {
    pricing = await fetchPricing(catalog);
  } catch (e) {
    pricing = { ok: {}, errors: { all: e?.message ?? String(e) }, prices: {} };
  }

  const priceFor = (family, id) => {
    const raw = pricing?.prices?.[family]?.[id];
    if (!raw) return null;
    return importCost(raw, catalog.sync?.cnyPerUsd || 6.8);
  };

  // Import normalized USD cost from the pricing module.
  function importCost(raw, cnyPerUsd) {
    const div = raw.currency === "USD" ? 1 : cnyPerUsd;
    const round = (n) => Math.round((n / div) * 1e6) / 1e6;
    return {
      input: round(raw.input),
      output: round(raw.output),
      cache: { read: round(raw.cacheRead || 0), write: round(raw.cacheWrite || 0) },
    };
  }

  for (const id of currentIDs) {
    const m = next.models[id];
    if (!m) continue;
    const lm = liveMap.get(id);
    if (lm) {
      m.available = true;
      m.lastSeen = now;
      m.liveMode = lm.mode ?? null;
      m.liveMaxInput = lm.max_input_tokens ?? null;
      m.liveMaxOutput = lm.max_output_tokens ?? null;
      if (lm.mode && m.mode !== lm.mode) {
        attrChanges.push(`${id}: mode ${m.mode || "(none)"} -> ${lm.mode}`);
        m.mode = lm.mode;
      }
      if (lm.max_input_tokens && m.limit && !m.limit.context) {
        m.limit.context = lm.max_input_tokens;
        attrChanges.push(`${id}: limit.context set from live ${lm.max_input_tokens}`);
      }
    } else {
      m.available = false;
      m.missingSince = m.missingSince || now;
    }

    const family = m.group;
    const cost = priceFor(family, id);
    if (cost && !costEqual(m.cost?.[0], cost)) {
      priceChanges.push(`${id}: ${fmtCost(m.cost?.[0])} -> ${fmtCost(cost)}`);
      m.cost = [cost];
      m.costStatus = "official";
      m.costCheckedAt = today();
    }
  }

  for (const family of Object.keys(pricing?.ok || {})) {
    if (pricing.ok[family]) continue;
    for (const [id, m] of Object.entries(next.models)) {
      if (m.group === family && m.costStatus === "official") m.costStatus = "stale";
    }
  }

  for (const a of additions) {
    const cost = priceFor(a.family, a.id);
    next.models[a.id] = {
      group: a.family,
      name: a.id,
      capabilities: { tools: true, input: ["text"], output: ["text"] },
      limit: {
        context: Number(a.live.max_input_tokens) || 131072,
        output: 32768,
      },
      variants: [],
      cost: cost ? [cost] : [],
      costStatus: cost ? "official" : "stale",
      costCheckedAt: cost ? today() : null,
      available: true,
      lastSeen: now,
      liveMode: a.live.mode ?? null,
      liveMaxInput: a.live.max_input_tokens ?? null,
      liveMaxOutput: a.live.max_output_tokens ?? null,
    };
    next.groups[a.family].models.push(a.id);
  }

  if (apply) {
    for (const id of missing) {
      delete next.models[id];
      for (const group of Object.values(next.groups)) {
        group.models = group.models.filter((x) => x !== id);
      }
    }
    next.lastSync = now;
    await writeCatalog(next);
    activeCatalog = next;
    if (typeof reload === "function") await reload();
  }

  const lines = [];
  lines.push(apply ? "BLSC sync update" : "BLSC sync (dry-run)");
  lines.push("");
  lines.push(`current: ${currentIDs.length}`);
  lines.push(`present: ${present.length}`);
  lines.push(`missing: ${missing.length}`);
  if (apply && missing.length) {
    lines.push("");
    lines.push("removed:");
    for (const id of missing) lines.push(`  - ${id}`);
  } else if (missing.length) {
    lines.push("");
    lines.push("will remove on update:");
    for (const id of missing) lines.push(`  - ${id}`);
  }

  if (priceChanges.length) {
    lines.push("");
    lines.push("price changes:");
    for (const x of priceChanges) lines.push(`  - ${x}`);
  } else {
    lines.push("");
    lines.push("price changes: none");
  }

  if (attrChanges.length) {
    lines.push("");
    lines.push("attribute drift:");
    for (const x of attrChanges) lines.push(`  - ${x}`);
  }

  if (addIDs.length) {
    lines.push("");
    lines.push(apply ? "added:" : "will add:");
    for (const a of additions) lines.push(`  - ${a.id} (${a.family})`);
    if (!additions.length) lines.push("  (none)");
  } else if (apply) {
    lines.push("");
    lines.push("warning: no model specified; existing models were updated, nothing was added.");
  }

  if (errors.length) {
    lines.push("");
    lines.push("errors:");
    for (const x of errors) lines.push(`  - ${x}`);
  }

  const failedFamilies = Object.entries(pricing?.ok || {}).filter(([, ok]) => !ok).map(([f]) => f);
  if (failedFamilies.length) {
    lines.push("");
    lines.push(`pricing sources failed: ${failedFamilies.join(", ")} (kept existing costs)`);
    for (const f of failedFamilies) {
      if (pricing?.errors?.[f]) lines.push(`  - ${f}: ${pricing.errors[f]}`);
    }
  }

  lines.push("");
  lines.push(`lastSync: ${apply ? next.lastSync : catalog.lastSync || "(never)"}`);
  return lines.join("\n");
}

export default {
  id: "blsc.models",

  async setup(ctx) {
    try {
      activeCatalog = await readCatalog();
    } catch (e) {
      log("catalog load failed:", e?.message ?? e);
      return;
    }

    const catalog = activeCatalog;
    activeKey = await resolveApiKey(ctx, catalog);
    await ctx.provider.transform((editor) => {
      const models = catalogModelInfos(activeCatalog || catalog);
      if (editor.get(ID)) {
        editor.models.set(ID, models);
        if (activeKey) {
          editor.update(ID, (provider) => {
            provider.settings = { ...(provider.settings || {}), apiKey: activeKey };
          });
        }
      } else {
        editor.add({
          info: {
            id: ID,
            name: "BLSC",
            activation: "enabled",
            package: "@opencode/ai/providers/openai-compatible",
            settings: {
              baseURL: (activeCatalog || catalog).baseURL || DEFAULT_BASE_URL,
              apiKey: activeKey || process.env.BLSC_API_KEY || "{env:BLSC_API_KEY}",
            },
          },
          models,
        });
      }
    });

    if (ctx.rpc?.register) {
      await ctx.rpc.register(BlscRpc, {
        sync: async (input) => {
          const { apply, models } = input;
          const text = await syncCommand({
            apply,
            addIDs: models,
            ctx,
            reload: async () => {
              await ctx.provider.reload();
              await ctx.model.reload();
            },
          });
          return { text };
        },
      });
    } else {
      log("ctx.rpc.register is unavailable; the TUI command cannot call the server");
    }

    log(`loaded ${Object.keys(activeCatalog.models).length} models from catalog.json`);
  },
};

export const __test = {
  readCatalog,
  writeCatalog,
  fetchLiveModels,
  fetchPricing,
  familyOf,
  isChatLike,
  parseArgs,
  syncCommand,
  toModelInfo,
  catalogModelInfos,
};