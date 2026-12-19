# Smart Automotive Factory 3D

An interactive, browser-only 3D automated EV manufacturing factory simulation built with **Three.js**, **React**, **TypeScript**, **Tailwind CSS**, and **Vite**. Runs completely client-side with zero backend, database, or authentication required, and deploys directly to Vercel.

## Features

- **Six Interconnected Production Zones** arranged along a continuous U-shaped conveyor line:
  1. **Zone 1 – Raw Material Handling**: Steel blank stacks, animated hydraulic stamping press, vacuum sheet loader & gripper robots.
  2. **Zone 2 – Body Assembly**: Rotating framing turntable, overhead clamp gantry, and 4 synchronized 6-axis spot-welding robots with arc flash and spark bursts.
  3. **Zone 3 – Painting**: Enclosed glass spray booth with dual paint robots applying Pearl White, Crimson Red, Cobalt Blue, or Metallic Silver clearcoat finishes, followed by an IR curing tunnel.
  4. **Zone 4 – EV Component Assembly**: Automated scissor-lift battery pack & electric motor marriage station, wheel installation robots, door mounting, and cockpit interior manipulator.
  5. **Zone 5 – Quality Inspection**: Laser dimensional scanning tunnel with sweeping scan curtain, vision cameras, PASS/REWORK status light tower, and live rework spur routing.
  6. **Zone 6 – Finished Vehicle Handling**: Exit gate, finished EV parking bays, and automated dispatch cycling.
- **4 Autonomous Guided Vehicles (AGVs)** navigating disjoint aisle routes with smooth acceleration/deceleration, corner turning, cargo beds, and live battery/status beacons.
- **Interactive Camera & Inspection**: Mouse/touch `OrbitControls` (rotate, pan, zoom, double-click/double-tap focus), Reset/Fit/Top/3D presets, and click-to-inspect telemetry cards for every robot, AGV, conveyor section, and station.
- **Real-Time OEE Monitoring Dashboard**: Live `OEE = Availability × Performance × Quality` calculated directly from simulation events, plus production throughput, active robots/AGVs, and inspection counts.

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Preview

```bash
npm run build
npm run preview
```

## Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket (or run `npx vercel`).
2. Vercel auto-detects Vite using `vercel.json` (`buildCommand: npm run build`, `outputDirectory: dist`).
3. No environment variables are required.
