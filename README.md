# Rackroom

Rackroom is an interactive Three.js network lab. The first ticket asks you to move a workstation to VLAN 20 and verify that it can reach a test server.

## Play

Open [outputs/rackroom.html](outputs/rackroom.html) in a WebGL-capable browser. The standalone file works offline.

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

The build bundles the scene and training logic in `src/` into `outputs/rackroom.html`.
