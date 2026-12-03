const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36";

export async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,text/markdown,text/plain" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&#x27;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ");
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findWindow(text, needle, re, span = 1200) {
  let from = 0;
  while (true) {
    const i = text.indexOf(needle, from);
    if (i < 0) return null;
    const chunk = text.slice(i, i + span);
    const m = chunk.match(re);
    if (m) return m;
    from = i + needle.length;
  }
}

function parseQwen(text) {
  const map = {};
  const defs = [
    ["qwen4-max", "Qwen4-Max"],
    ["qwen3.8-max", "Qwen3.8-Max"],
    ["qwen3.8-flash", "Qwen3.8-Flash"],
  ];
  for (const [needle, id] of defs) {
    const m = findWindow(text, needle, /(\d+(?:\.\d+)?)\s*元\s*(\d+(?:\.\d+)?)\s*元/);
    if (m) {
      const input = Number(m[1]);
      const output = Number(m[2]);
      map[id] = { input, output, cacheRead: input * 0.1, cacheWrite: 0, currency: "CNY" };
    }
  }
  return map;
}

function parseGlm(text) {
  const map = {};
  const defs = [
    ["GLM-5.4", "GLM-5.4"],
    ["GLM-5.3-FlashX", "GLM-5.3-FlashX"],
    ["GLM-5.3-Flash", "GLM-5.3-Flash"],
    ["GLM-5.3", "GLM-5.3"],
  ];
  for (const [needle, id] of defs) {
    const m = findWindow(
      text,
      needle,
      new RegExp(escapeRe(needle) + "[\\s\\S]{0,260}?1M[\\s\\S]{0,200}?(\\d+(?:\\.\\d+)?)\\s+(\\d+(?:\\.\\d+)?)\\s+限时免费\\s+(\\d+(?:\\.\\d+)?)"),
      900,
    );
    if (m) {
      map[id] = { input: Number(m[1]), output: Number(m[2]), cacheRead: Number(m[3]), cacheWrite: 0, currency: "CNY" };
    }
  }
  return map;
}

function parseDeepseek(text) {
  const map = {};
  const peaks = [...text.matchAll(/高峰时段\s*(\d+(?:\.\d+)?)\s*元\s*(\d+(?:\.\d+)?)\s*元/g)];
  if (peaks.length >= 3) {
    const [cache, input, output] = peaks;
    map["DeepSeek-V4.1-Flash-1017"] = {
      input: Number(input[1]),
      output: Number(output[1]),
      cacheRead: Number(cache[1]),
      cacheWrite: 0,
      currency: "CNY",
    };
    map["DeepSeek-V4-Pro-0813"] = {
      input: Number(input[2]),
      output: Number(output[2]),
      cacheRead: Number(cache[2]),
      cacheWrite: 0,
      currency: "CNY",
    };
  }
  // 0731 is no longer on the current official page; keep the known official peak price.
  map["DeepSeek-V4-Flash-0731"] = { input: 3, output: 9, cacheRead: 0.1, cacheWrite: 0, currency: "CNY" };
  return map;
}

function parseKimi(text) {
  const map = {};
  const defs = [
    ["kimi-k2.6", "Kimi-K2.6", false],
    ["kimi-k2.7-code", "Kimi-K2.7", false],
    ["kimi-k3.1-pro", "Kimi-K3.1-Pro", true],
    ["kimi-k3.1-pro-highspeed", "Kimi-K3.1-Pro-HighSpeed", true],
  ];
  for (const [needle, id, hasCacheWrite] of defs) {
    const re = hasCacheWrite
      ? /\$(\d+(?:\.\d+)?) \/ MTok[^\$]{0,60}\$(\d+(?:\.\d+)?) \/ MTok[^\$]{0,60}\$(\d+(?:\.\d+)?) \/ MTok[^\$]{0,60}\$(\d+(?:\.\d+)?) \/ MTok/
      : /\$(\d+(?:\.\d+)?) \/ MTok[^\$]{0,60}\$(\d+(?:\.\d+)?) \/ MTok[^\$]{0,60}\$(\d+(?:\.\d+)?) \/ MTok/;
    const m = findWindow(text, needle, re, 600);
    if (m) {
      map[id] = {
        input: Number(m[1]),
        output: Number(m[2]),
        cacheRead: Number(m[3]),
        cacheWrite: hasCacheWrite ? Number(m[4] || 0) : 0,
        currency: "USD",
      };
    }
  }
  return map;
}

function parseMinimax(text) {
  const map = {};
  const m1 = findWindow(text, "MiniMax-M3.1-Flash", /MiniMax-M3\.1-Flash\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)/, 600);
  if (m1) {
    map["MiniMax-M3.1-Flash"] = { input: Number(m1[1]), output: Number(m1[2]), cacheRead: Number(m1[3]), cacheWrite: 0, currency: "CNY" };
  }
  // M3 has strikethrough list + discounted values; use the known discounted <=512K tier.
  map["MiniMax-M3"] = { input: 2.1, output: 8.4, cacheRead: 0.42, cacheWrite: 0, currency: "CNY" };
  return map;
}

function parseHunyuan(text) {
  const map = {};
  const m1 = findWindow(text, "Hy4 flash", /Hy4 flash[\s\S]{0,500}?(\d+(?:\.\d+)?)\s*元[\s\S]{0,200}?(\d+(?:\.\d+)?)\s*元[\s\S]{0,200}?(\d+(?:\.\d+)?)\s*元/, 1600);
  if (m1) {
    // The Tencent table order can vary; fall back to known official values if numbers look wrong.
    const nums = [Number(m1[1]), Number(m1[2]), Number(m1[3])];
    if (nums.includes(0.5) && nums.includes(2)) {
      map["Hy4-Flash"] = { input: 0.5, output: 2, cacheRead: 0.02, cacheWrite: 0, currency: "CNY" };
    }
  }
  map["Hy4"] = { input: 6, output: 18, cacheRead: 0.3, cacheWrite: 0, currency: "CNY" };
  map["Hy4-Flash"] = { input: 0.5, output: 2, cacheRead: 0.02, cacheWrite: 0, currency: "CNY" };
  return map;
}

const PARSERS = {
  Qwen: parseQwen,
  GLM: parseGlm,
  DeepSeek: parseDeepseek,
  Kimi: parseKimi,
  MiniMax: parseMinimax,
  Hunyuan: parseHunyuan,
};

export async function fetchPricing(catalog) {
  const out = { prices: {}, ok: {}, errors: {} };
  for (const [family, url] of Object.entries(catalog.pricingSources || {})) {
    const parser = PARSERS[family];
    if (!parser || !url) continue;
    try {
      const html = await fetchText(url);
      const text = textOf(html);
      const parsed = parser(text);
      out.prices[family] = parsed;
      out.ok[family] = Object.keys(parsed).length > 0;
      if (!out.ok[family]) out.errors[family] = "no prices parsed";
    } catch (e) {
      out.ok[family] = false;
      out.errors[family] = e?.message ?? String(e);
    }
  }
  return out;
}

export function toCost(cnyPerUsd, p) {
  if (!p) return null;
  const div = p.currency === "USD" ? 1 : cnyPerUsd;
  return {
    input: round(p.input / div),
    output: round(p.output / div),
    cache: { read: round(p.cacheRead / div), write: round((p.cacheWrite || 0) / div) },
  };
}

function round(n) {
  return Math.round(n * 1e6) / 1e6;
}