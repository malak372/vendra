import subprocess
import shutil
import os
import time
import html
import sys
from pathlib import Path
from datetime import datetime, timezone

root = Path.home() / "vendra-monitor"
alerts = []
metrics = {}

test = "--test-alert" in sys.argv

disk = shutil.disk_usage("/")
disk_pct = 100 * disk.used / disk.total
free = disk.free / 1024**3

metrics["Disk Usage"] = f"{disk_pct:.1f}%"
metrics["Free Disk"] = f"{free:.2f} GiB"

if disk_pct >= (1 if test else 85):
    alerts.append("High disk usage")

if free < 5:
    alerts.append("Free disk below backup safety threshold")

meminfo = {}
for line in Path("/proc/meminfo").read_text().splitlines():
    if ":" in line:
        key, value = line.split(":", 1)
        meminfo[key] = int(value.strip().split()[0])

total = meminfo["MemTotal"]
available = meminfo["MemAvailable"]

metrics["Available RAM"] = f"{available / 1024:.0f} MiB"
metrics["CPU Load"] = str(os.getloadavg())

if available < total * 0.15:
    alerts.append("Low available memory")

try:
    result = subprocess.check_output(
        [
            "mysql",
            "--login-path=vendra_backup",
            "--connect-timeout=3",
            "-N", "-B",
            "-e",
            """SHOW GLOBAL STATUS WHERE Variable_name IN (
            'Threads_connected',
            'Threads_running',
            'Slow_queries',
            'Uptime',
            'Aborted_connects'
            )"""
        ],
        text=True,
        stderr=subprocess.PIPE,
        timeout=10
    )

    metrics["MySQL Status"] = "UP"

    for line in result.splitlines():
        key, value = line.split("\t", 1)
        metrics[key] = value

    if int(metrics.get("Threads_running", "0")) > 20:
        alerts.append("High number of running threads")

except Exception:
    metrics["MySQL Status"] = "DOWN"
    alerts.append("MySQL is unreachable")

backup = Path.home() / "vendra-backups/scheduled/latest.sql.gz"

if backup.exists():
    age = (time.time() - backup.stat().st_mtime) / 3600
    metrics["Backup Age"] = f"{age:.2f} hours"

    if age > 26:
        alerts.append("Backup older than 26 hours")
else:
    metrics["Backup Age"] = "Scheduled backup not available"
    alerts.append("Scheduled backup missing")

now = datetime.now(timezone.utc).isoformat()

for key, value in metrics.items():
    print(f"{key}: {value}")

for alert in alerts:
    print("TEST ALERT:" if test else "ALERT:", alert)

if not alerts:
    print("STATUS: HEALTHY")

if test:
    sys.exit(0)

cards = ''.join(
    f'<div class="card"><small>{html.escape(k)}</small>'
    f'<h2>{html.escape(v)}</h2></div>'
    for k, v in metrics.items()
)

warnings = ''.join(
    f'<p class="warning">{html.escape(a)}</p>'
    for a in alerts
) or '<p class="ok">All monitored checks passed</p>'

page = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta http-equiv="refresh" content="60">
<title>VENDRA Operations Dashboard</title>
<style>
body {{background:#101827;color:#eef2ff;font-family:Arial;
margin:0;padding:30px}}
.grid {{display:grid;grid-template-columns:
repeat(auto-fit,minmax(220px,1fr));gap:16px}}
.card {{background:#1e293b;padding:20px;border-radius:12px}}
small {{color:#94a3b8}}
h2 {{margin-top:10px}}
.warning {{background:#7f1d1d;padding:14px;border-radius:8px}}
.ok {{background:#14532d;padding:14px;border-radius:8px}}
</style>
</head>
<body>
<h1>VENDRA — Database Operations</h1>
<p>Azure MySQL | Last update: {now}</p>
<div class="grid">{cards}</div>
<h2>Active Alerts</h2>
{warnings}
</body>
</html>"""

dashboard = root / "dashboard"
dashboard.mkdir(parents=True, exist_ok=True)

temp = dashboard / "index.tmp"
temp.write_text(page)
temp.replace(dashboard / "index.html")

with (root / "alerts.log").open("a") as f:
    for alert in alerts:
        f.write(f"{now} ALERT: {alert}\n")
