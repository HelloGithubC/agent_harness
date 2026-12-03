const { Command, Plugin } = require("@opencode/plugin/gui");
const { Rpc } = require("@opencode/plugin/rpc");

const BlscRpc = Rpc.define({
  id: "blsc",
  methods: {
    sync: {
      input: {
        type: "object",
        properties: {
          apply: { type: "boolean" },
          models: { type: "array", items: { type: "string" } },
        },
        required: ["apply", "models"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          text: { type: "string" },
        },
        required: ["text"],
        additionalProperties: false,
      },
    },
  },
  events: {},
});

function compactReport(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length && /^BLSC sync\b/.test(lines[0])) lines.shift();
  return lines.join(" · ");
}

async function show(ctx, title, text) {
  const description = compactReport(text);
  if (ctx.dialogs && typeof ctx.dialogs.alert === "function") {
    await ctx.dialogs.alert({ title, description });
    return;
  }
  if (ctx.toast && typeof ctx.toast.show === "function") {
    ctx.toast.show({ title, message: description, duration: 10000 });
  }
}

function parseArgs(raw) {
  let text = String(raw || "").trim();
  text = text.replace(/^\/?blsc(?:-sync)?\b/i, "").trim();
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  let apply = false;
  if (tokens[0] && tokens[0].toLowerCase() === "update") {
    apply = true;
    tokens.shift();
  }
  return { apply, models: [...new Set(tokens)] };
}

module.exports = Plugin.define({
  i18n: {
    en: {
      "command.sync": "BLSC sync",
      "command.group": "BLSC",
      "dialog.dryRun": "BLSC sync (dry-run)",
      "dialog.update": "BLSC sync update",
      "dialog.failed": "BLSC sync failed",
    },
  },
  setup(ctx) {
    ctx.add(Command, () => ({
      id: "sync",
      title: ctx.t("command.sync"),
      group: ctx.t("command.group"),
      slash: { name: "blsc-sync", arguments: true },
      suggested: true,
      featured: true,
      run: async (input) => {
        const { apply, models } = parseArgs(input);
        try {
          const result = await ctx.client.rpc(BlscRpc).sync({ apply, models });
          await show(ctx, apply ? ctx.t("dialog.update") : ctx.t("dialog.dryRun"), result.text);
        } catch (e) {
          await show(ctx, ctx.t("dialog.failed"), String(e && e.message ? e.message : e));
        }
      },
    }));
  },
});