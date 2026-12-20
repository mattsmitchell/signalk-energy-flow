# Energy Flow Preview 0.10.0-beta.1

Development preview. Read-only static Signal K web app. No dependencies, install scripts, cloud services or vessel credentials in the package.

## File-based development

Open public/demo.html directly for the simulator. The live dashboard uses the session of the Signal K server hosting it. Open Devices to verify the house bank and review the readings before relying on totals.

For a server with an existing development copy, run these commands from the repository root on the server. Set SK_DIR to the active configuration directory. Back up any local edits first.

```sh
SK_DIR="${SK_DIR:-$HOME/.signalk}"
target="$SK_DIR/node_modules/signalk-energy-flow-preview"
mkdir -p "$target/public" &&
cp package.json "$target/" &&
cp public/index.html public/demo.html public/discovery.js "$target/public/"
```

Restart Signal K at a convenient time for initial discovery. Open /signalk-energy-flow-preview/ after signing in. For static updates, refresh the browser. Package management may prune this manually copied directory. Keep your checkout outside node_modules.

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

Sugar Shack maps inverter 0 to 120 V and inverter 1 to 230 V. Each has an independent orange bubble. Fresh standard phase A realPower is preferred. CZone monitoring power is a fallback per inverter. Fresh zero overrides a positive mirror. An output expires after 15 seconds without a new sample. Newer disabled or off signals also clear the old reading. Inverter current fields are ignored.

Active 120 V branches fan out automatically under the inverter. Tap the inverter to collapse or expand them. With Battery inverter selected, animated connections run from the bank to the inverter and then to its loads. With Shore power or Unverified selected, only the downstream paths animate. The 230 V output remains separate. The AC panel retains the raw amps. For current-only branches the ~ watt estimates use measured AC voltage (120 V fallback) and scale proportionally by amps if the sum exceeds remaining inverter watts. Power factor, meter resolution and other loads can affect the split. Other 120V represents the remainder. All eight CZone measurements on this installation belong to the 120 V side. The inverter supply feed is excluded from the branch fan. Branches do not add to aggregate watts. Other installations should verify the instance mapping. These associations are not configurable yet.

AC supply starts unverified on each page load. In this mode and in Shore power mode the orange reading is informational. Select Battery inverter only when the bank supplies all displayed AC output. This reclassifies the output watts from unassigned demand. The bank shunt already includes the draw. Losses remain unassigned. Change the selector when transferring to shore. Neither a switch nor an operating state establishes the supply automatically.

## Visual preview

Install alongside the original using the preview directory above. The first visit in the same browser and origin copies existing live mappings, pins and display preferences once. Subsequent settings are independent. The AC supply selector still resets on reload. Demo uses separate storage and the older simulation.

Configure → Layout and motion sets DC hold and ordering, animation thresholds, speed, spacing and ratings. DC loads under the visibility threshold stay in Other. Returning loads have priority for their previous slot when possible. The layout can still compact as the number of devices changes. Ratings affect graphics only. The initial solar scale is 1200 W and inverter warning colours are disabled until you set ratings.

Configure → Secondary readings accepts numeric vessel paths, for example electrical.batteries.0.voltage. Use a scale of 100 for fractional percentages or an offset of -273.15 for Kelvin to Celsius. Units are labels. Only fresh readings under 60 seconds old display. A badge is omitted when its parent is hidden or no safe space exists. Each distinct non-electrical path adds one same-origin GET per refresh. No history or database is required.
