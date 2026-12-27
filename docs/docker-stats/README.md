# Docker Stats & Monitoring Tool

[Open the simulated dashboard](https://rehanm.github.io/Rehanm/docker-stats/)

A small, read-only dashboard for investigating container resource pressure. Start with the event worker in the demo. Compare its memory use and restart count with the completed export job. Both warrant review for different reasons.

## Run locally

Use Node.js 22 or newer with the Docker CLI installed. Start Docker Desktop or Docker Engine. Check the active context before collecting data. No npm packages are required.

```sh
git clone https://github.com/Rehanm/Rehanm.git
cd Rehanm/docs/docker-stats
docker context show
docker version
npm test
npm start
```

If you already have the standalone Docker-Stats folder, open a terminal there and start with `docker context show`. Visit [127.0.0.1:8790](http://127.0.0.1:8790/) in a browser. Stop with Ctrl+C. Opening index.html directly runs the synthetic demo.

## Reading the dashboard

- The Node process samples CPU over 350 ms, system memory and the filesystem containing the app. Linux swap comes from /proc/meminfo. Disabled or unsupported swap shows a dash. Inside WSL these values describe the Linux environment.
- Docker metrics belong to the active CLI context. This may be a different machine or VM. CPU is per core, so a multi-threaded process can exceed 100%. Network and block I/O are counters. Writable size excludes volumes.
- The collector calls docker ps, stats, images and inspect. It reads only the ID and restart count from inspect. Partial failures leave unavailable values blank or marked with a dash. If inventory fails, the page keeps host metrics and reports the outage.
- Select a container for its state, review reasons, process count, block I/O and up to 12 recent CPU samples. Samples live in the current tab. The default interval is 15 seconds. Manual refresh may reuse a sample for four seconds.
- A JSON export contains the full current snapshot, including container and image names. Keep local exports private. There are no external notifications or automated remediation actions.

| Metric | Warning | Critical |
| --- | ---: | ---: |
| Host CPU | 64% | 80% |
| Host or container memory | 72% | 90% |
| Project disk | 68% | 85% |
| Linux swap | 64% | 80% |

Review also flags non-running or unhealthy containers, any recorded restart and missing running-container CPU or memory readings. A completed batch job can be normal. Check its exit status before taking action.

## Operational limits

The collector binds to IPv4 loopback. Run it on a trusted workstation. It uses your current Docker CLI permissions and does not require a Docker socket mount. Do not expose the port publicly. Large inventories can make size collection expensive. Commands time out after 12 seconds each. Use manual refresh on busy hosts.

Tests use simulated CLI responses for multi-core CPU, inventory matching, missing measurements, outages, empty engines and threshold behavior. For a live check, compare the dashboard with `docker stats --no-stream` and `docker ps -a --size` in the same context.
