# knobctl

A Stream Deck **+** plugin that assigns arbitrary **shell commands** to a dial's
**rotate (left/right)** and **press**, and shows command output on the dial's
**LCD**.

The official Stream Deck software lets you run commands from *keys*, but not from
the **dials/encoders**. `knobctl` fills that gap with a single generic action —
no extra always-on server (unlike Bitfocus Companion).

## Features

- **Rotate right / rotate left / press** each run a shell command you configure.
- **Debounced rotation**: fast spins are collapsed into a single command, and the
  net tick count is passed to your command so it can step by the right amount.
- **LCD output**: the command's stdout (last line) is shown on the touchscreen,
  with a configurable static title.
- Works with any executable / script — `knobctl` is intentionally domain-agnostic.

## Requirements

- Stream Deck **7.1+** and a **Stream Deck +** (for the dials).
- Node.js **24+** (the Stream Deck app provides the runtime; needed for building).

## Install (from source)

```bash
git clone https://github.com/wadap/knobctl
cd knobctl
npm install
npm run build
# Link the built plugin into Stream Deck, then (re)start it:
npx @elgato/cli link com.wadap.knobctl.sdPlugin
npx @elgato/cli restart com.wadap.knobctl
```

Then in the Stream Deck app, find **knobctl → Command Dial** and drag it onto a
dial slot of your Stream Deck +.

## Configuration (Property Inspector)

| Field | Meaning |
|-------|---------|
| **Title** | Static text on the LCD top line. |
| **Rotate right ⟳** | Command on clockwise rotation. |
| **Rotate left ⟲** | Command on counter-clockwise rotation. |
| **Press ⏷** | Command on dial press. |
| **Status (on appear)** | Command run when the action appears, to populate the LCD value. |
| **Show stdout on LCD** | Show the command's last stdout line as the LCD value (default on). |
| **Debounce (ms)** | Rotation debounce window (default 300). |

### Environment variables passed to commands

| Variable | When | Value |
|----------|------|-------|
| `KNOBCTL_EVENT` | always | `rotate`, `push`, or `status` |
| `KNOBCTL_DELTA` | rotate | net ticks, signed (e.g. `-3`) |
| `KNOBCTL_TICKS` | rotate | net ticks, absolute (e.g. `3`) |

Use `KNOBCTL_TICKS` to step proportionally to how far the dial was turned.

## Example: Nature Remo aircon temperature

Pair with the scripts in [`home-iot`](https://github.com/wadap/home-iot):

| Field | Value |
|-------|-------|
| Title | `エアコン 書斎` |
| Rotate right | `/bin/bash /Users/you/git/home-iot/aircon-temp-up.sh` |
| Rotate left | `/bin/bash /Users/you/git/home-iot/aircon-temp-down.sh` |
| Press | `/bin/bash /Users/you/git/home-iot/aircon-status.sh` |
| Status | `/bin/bash /Users/you/git/home-iot/aircon-status.sh` |

Those scripts honor `KNOBCTL_TICKS`, so a quick spin moves several temperature
steps at once, and they print the new temperature — which appears on the LCD.

## Development

```bash
npm run watch   # rebuild + restart the plugin on change
```

Logs are written to `com.wadap.knobctl.sdPlugin/logs/`.

## License

MIT
