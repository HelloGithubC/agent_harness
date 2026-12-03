# BLSC OpenCode Plugin

Local provider/catalog plugin for the `blsc` OpenAI-compatible provider.

## Layout

```text
plugins/blsc/
  index.js               server plugin: provider transform + RPC
  pricing.mjs            official vendor price parsers
  rpc.js                 RPC contract between server, TUI, and Desktop
  tui.js                 TUI slash command /blsc-sync
  gui-experimental.cjs   Desktop command /blsc-sync
  catalog.json           source of truth for the 18 selected models
  package.json           local package exports
```

## Install

Copy this directory to the OpenCode config directory:

```text
~/.config/opencode/plugins/blsc/
```

Then add the plugin to the global OpenCode config:

```jsonc
{
  "plugins": ["./plugins/blsc"]
}
```

Relative paths resolve from the config file that contains the entry.

For the TUI command, list the same local package in `cli.json`:

```json
{
  "plugins": ["file:///C:/Users/xiaoliang/.config/opencode/plugins/blsc"]
}
```

Adjust the path for the current machine.

## Commands

```text
/blsc-sync
```

Dry-run. Shows current/present/missing, price changes, attribute drift, and last sync.

```text
/blsc-sync update
```

Applies changes to the existing model set, refreshes prices, and hard-deletes models
that are no longer in `/v1/models`. It warns when no new model is specified.

```text
/blsc-sync update GLM-5.4
```

Applies the same updates and manually adds the named model. The model must:

- exist in `/v1/models`
- belong to Qwen, GLM, DeepSeek, Kimi, MiniMax, or Hunyuan
- be chat-like
- pass a minimal probe request
- not already be in `catalog.json`

Multiple models can be separated by spaces or commas.

## API key

Connect BLSC manually in OpenCode. The key is stored as an OpenCode integration
credential, and the server plugin resolves it at runtime.

The plugin checks:

1. `BLSC_API_KEY` in the server process, as an automation override
2. the active `blsc` integration credential exposed by OpenCode

No key file is read.

## Catalog

`catalog.json` is the source of truth for model metadata, variants, limits, and
official USD/MTok prices. The server plugin registers exactly the models in this
file and does not auto-import other models.

The current set is 18 models:

- Qwen: `Qwen3.8-Flash`, `Qwen4-Max`, `Qwen3.8-Max`
- GLM: `GLM-5.3`, `GLM-5.3-FlashX`, `GLM-5.3-Flash`, `GLM-5.4`
- DeepSeek: `DeepSeek-V4-Flash-0731`, `DeepSeek-V4-Pro-0813`, `DeepSeek-V4.1-Flash-1017`
- Kimi: `Kimi-K2.6`, `Kimi-K2.7`, `Kimi-K3.1-Pro`, `Kimi-K3.1-Pro-HighSpeed`
- MiniMax: `MiniMax-M3.1-Flash`, `MiniMax-M3`
- Hunyuan: `Hy4`, `Hy4-Flash`

## Notes

- No timer and no network request during plugin setup.
- Prices are fetched only by the command; a failed source keeps the previous cost and
  marks the model `costStatus: "stale"`.
- Missing models are deleted. Re-add one with `/blsc-sync update <modelID>`.
- `modelID` drift is reported but not changed automatically.