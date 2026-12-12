# Energy Flow 0.8.0

Sugar Shack preview. Read-only static Signal K web app. No dependencies, install scripts, cloud services or vessel credentials in the package.

## File-based development

Open public/demo.html directly for the simulator. The live dashboard uses the session of the Signal K server hosting it. The supplied mappings target Sugar Shack. Other installations will need adjustments to the circuit lists and source paths.

For a server with an existing development copy, run these commands from the repository root on the server. Set SK_DIR to the active configuration directory. Back up any local edits first.

```sh
SK_DIR="${SK_DIR:-$HOME/.signalk}"
target="$SK_DIR/node_modules/signalk-energy-flow"
mkdir -p "$target/public" &&
cp package.json "$target/" &&
cp public/index.html public/demo.html "$target/public/"
```

Restart Signal K at a convenient time for initial discovery. Open /signalk-energy-flow/ after signing in. For static updates, refresh the browser. Package management may prune this manually copied directory. Keep your checkout outside node_modules.

Run `node test/check.cjs` for offline smoke checks. No package installation is needed. The automated checks do not publish releases.

## Names

Live labels use the device segment of the Signal K path, with underscores converted to spaces. The exact spelling or punctuation in the original ZCF may differ. Tap a producer for its full path. Unmapped charger names come from CZone switch identifiers only. These never supply power measurements. The demo retains sample labels.

## Validation

1. Compare house bank SOC, voltage and current to electrical.batteries.0 in the Data Browser. The API supplies SOC as a fraction. Positive current means charging. The display uses signed current times voltage. Source readings more than 60 seconds old or without timestamps are treated as unavailable. Check clock sync if all readings appear old.
2. PV 1 through 4 are Port, Stbd, Arch Port and Arch Stbd. Alternators use measured current times house voltage. Verify shunt location and direction with engines running. The application never totals battery aliases with CZone monitoring.
3. Inputs selects numeric electrical leaves. For each of the three chargers assign only an independently verified DC charging output in A or W. Leave blank if uncertain. Never assign AC input current, aggregate feeds, whole-bank shunt or solar readings to these fields. Labels and paths are saved in browser storage when available. Verify new settings after reload.
4. The 82 DC and 8 AC circuit names are from Sugar Shack's export. DC loads use house voltage. AC / Chargers shows branch amperage and last operating states for inspection. AC feeds and branches are excluded from the DC total. The two inverter draws, conversion losses and electronics may appear in Unassigned. No shore transfer detection or inverter loss model yet.
5. Known input sums available nonnegative source values. Inferred load subtracts signed bank power. Missing inputs can understate load. Missing DC measurements can inflate Unassigned. A shortfall suppresses the load total. Missing bank data clears the graph. Use Demo to open the separate simulator. Demo numbers never feed the live display.

The app fetches /signalk/v1/api/vessels/self/electrical every five seconds after the previous response. No control or write requests. Browser tabs may throttle refreshes. This is a monitoring prototype.
