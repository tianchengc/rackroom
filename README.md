# Rackroom

Rackroom is an interactive Three.js network lab. The first ticket asks you to move a workstation to VLAN 20 and verify that it can reach a test server.

## Play

Open [outputs/index.html](outputs/index.html) to start. The [VLAN 20 lab](outputs/rackroom.html) runs offline in a WebGL-capable browser.

The [Cisco device guide](outputs/device-guide.html) groups the portfolio by network domain, product family, and product. Select an interface or trace an example traffic path to see how a device fits into a network. The 3D figures illustrate the major connections and form factors. Use the linked Cisco references for exact port layouts, SKUs, and lifecycle details.

The [practice library](outputs/labs.html) lists the available engineering and architecture use cases by network area, difficulty, and ticket type. Each scenario includes a ticket, an interactive topology, configurable devices, diagnostic output, and acceptance criteria. The original VLAN 20 lab has a rack close-up and command interpreter. The other labs use scenario settings and simulated protocol outcomes.

### VLAN 20 rack controls

- Walk with **WASD** or the on-screen arrows. Drag to look around.
- Press **E** near Rack A01 or select **Inspect rack** to get a close-up.
- Unplug the amber lead from SW1 Gi0/2 and reconnect it to Gi0/6.
- Configure the port in **SW1 console**, then run a ping from **Workstation**.

The lab simulates a subset of switch commands and network behavior for this exercise. Type `?` in the console to see the commands available in your current mode.

## Build

With Node.js 22 or newer:

```sh
npm ci
npm run build
```

The build bundles the site and training logic in `src/` into standalone pages under `outputs/`. Keep these pages in the same directory so navigation works offline.

The homepage uses Elaya’s [landing-page-design skill](https://github.com/elayadesign/ai-design-skills/tree/main/skills/landing-page-design), installed at `.agents/skills/landing-page-design`. It embeds the Geist typeface and screenshots from the playable VLAN 20 lab.
