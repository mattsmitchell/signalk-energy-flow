# Energy Flow 0.9.0-beta.2

Development preview. Read-only static Signal K web app. No dependencies, install scripts, cloud services or vessel credentials in the package.

## File-based development

Open public/demo.html directly for the simulator. The live dashboard uses the session of the Signal K server hosting it. Open Devices to verify the house bank and review the readings before relying on totals.

For a server with an existing development copy, run these commands from the repository root on the server. Set SK_DIR to the active configuration directory. Back up any local edits first.

```sh
SK_DIR="${SK_DIR:-$HOME/.signalk}"
target="$SK_DIR/node_modules/signalk-energy-flow"
mkdir -p "$target/public" &&
cp package.json "$target/" &&
cp public/index.html public/demo.html public/discovery.js "$target/public/"
```

Restart Signal K at a convenient time for initial discovery. Open /signalk-energy-flow/ after signing in. For static updates, refresh the browser. Package management may prune this manually copied directory. Keep your checkout outside node_modules.

Run `node test/check.cjs` for offline smoke checks. No package installation is needed. The automated checks do not publish releases.

## Discovery and removal

The live view reads the vessel electrical subtree every five seconds. It selects a single bank with SOC, current and voltage, then remembers that choice. With multiple banks, choose the house bank in Devices. Use Custom for separate paths. SOC is a fraction and positive current charges the bank.

- Solar, alternators, charger DC outputs and named CZone solar and alternator monitors are recognized. CZone branch classification uses the source of the measurement. AC stays outside the DC totals.
- Search Devices by path, status or role. Review ambiguous paths and assign the correct role. Auto restores the detected role. Excluded hides a channel until you change it back. This never writes to Signal K.
- Zero is valid. Missing readings stop contributing immediately. Three consecutive nonempty scans without a device or five minutes continuously stale move it offline. Readings expire after 60 seconds. Offline devices return automatically. A failed fetch clears the graph without advancing removal counts.
- Roles, exclusions, bank selection and pins are browser-local. Old numeric pins are migrated by circuit path. Recheck old custom mappings, particularly nonstandard units. Settings apply to this host.

## Accounting limits

Each parent path contributes one measurement. Watts take precedence over amps except for CZone alternator monitors. Amps use house voltage. Inspect names and exclude parallel feeds reporting the same physical device under different paths. An enabled switch or charger state alone supplies no wattage. AC branches never enter the DC balance automatically.

Known input minus signed bank watts gives inferred demand. Unassigned is the difference after measured DC loads. Missing producers can understate demand. Missing consumers can inflate Unassigned. Negative differences are flagged as shortfalls. Compare against the shunt at anchor and during charging before treating the balance as complete.

## Inverter output and AC branches

Tap the orange bubble to see active AC branches in their native units. The CZone inverter supply feed is excluded from the branch fan. Output uses fresh CZone Inverter_<voltage>V power readings when available, otherwise native inverter realPower or power. Only one meter family is used at a time. For mixed installations verify coverage and use Devices to exclude aliases. The dashboard cannot infer individual branch wiring across multiple inverters.

AC supply starts unverified on each page load. In this mode and in Shore power mode the orange reading is informational. Select Battery inverter only when the bank supplies all displayed AC output. This reclassifies the output watts from unassigned demand. The bank shunt already includes the draw. Losses remain unassigned. Change the selector when transferring to shore. Neither a switch nor an operating state establishes the supply automatically.
