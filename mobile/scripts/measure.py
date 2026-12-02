#!/usr/bin/env python3
"""
Measure the VetMock Android app on a connected device or emulator (adb), for the beat table in
docs/ADR-android-app.md. Runs in .github/workflows/android.yml; works the same on a phone over USB.

    python3 mobile/scripts/measure.py <app.apk> <out-dir>
        [--qa-apk emulator-only.apk] [--aab app.aab --bundletool bundletool.jar]

The optional, throwaway QA APK permits a device-local WebView inspection for the guest practice
journey. The ordinary APK and AAB supply the package size measurements.
Writes <out-dir>/results.json and screenshots. Every number is measured here; anything
that could not be measured is reported as such, never filled in.
"""
import argparse
import json
import re
import statistics
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

PKG = "com.vetmock.app"
ACTIVITY = f"{PKG}/.MainActivity"


def sh(*args, check=True, timeout=120):
    r = subprocess.run(list(args), capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
    if check and r.returncode != 0:
        raise RuntimeError(f"{' '.join(args)}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout


def adb(*args, **kw):
    return sh("adb", *args, **kw)


def shell(cmd, **kw):
    return adb("shell", cmd, **kw)


# ---- UI tree (the WebView exposes its accessibility tree to uiautomator) --------------------------

def ui_tree():
    # A failed dump must never reuse a file from a different screen.
    shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1", check=False)
    return adb("exec-out", "cat", "/sdcard/ui.xml", check=False)


def nodes():
    for _ in range(3):
        try:
            return list(ET.fromstring(ui_tree()).iter("node"))
        except ET.ParseError:
            time.sleep(1)
    return []


def label(n):
    return (n.get("text") or "") + " " + (n.get("content-desc") or "")


def find(pattern, within=None):
    rx = re.compile(pattern)
    pool = list(within.iter("node")) if within is not None else nodes()
    return next((n for n in pool if rx.search(label(n))), None)


def wait_for(pattern, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        n = find(pattern)
        if n is not None:
            return n
        time.sleep(0.7)
    return None


def tap(n):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
    shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")


def save_logs(out, name):
    """The page's console (Capacitor logs it when loggingBehavior allows), WebView and crash lines, and the UI tree."""
    log = adb("logcat", "-d", "-v", "time", check=False)
    keep = [l for l in log.splitlines() if re.search(r"Capacitor|chromium|cr_|AndroidRuntime|VetMock|WebView|FATAL", l)]
    (out / f"{name}-logcat.txt").write_text(chr(10).join(keep[-400:]), encoding="utf-8")
    (out / f"{name}-ui.xml").write_text(ui_tree(), encoding="utf-8")


def screenshot(out, name):
    data = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=30).stdout
    (out / f"{name}.png").write_bytes(data)


# ---- start times -----------------------------------------------------------------------------

def logcat_fully_drawn(since):
    log = adb("logcat", "-d", "-v", "time", "-T", f"'{since}'", "ActivityTaskManager:I", "'*:S'", check=False)
    m = re.findall(r"Fully drawn " + re.escape(ACTIVITY) + r": \+(?:(\d+)s)?(\d+)ms", log)
    return [int(s or 0) * 1000 + int(ms) for s, ms in m]


def start_once(cold):
    if cold:
        shell(f"am force-stop {PKG}")
        time.sleep(1.5)
    else:
        shell("input keyevent KEYCODE_HOME")
        time.sleep(1.5)
    # adb joins shell arguments with spaces, so anything with a space is quoted for the device's shell.
    since = shell("date '+%m-%d %H:%M:%S.000'").strip()
    out = shell(f"am start -W -n {ACTIVITY}")
    total = re.search(r"TotalTime: (\d+)", out)
    time.sleep(4)
    drawn = logcat_fully_drawn(since)
    return (int(total.group(1)) if total else None), (drawn[-1] if drawn else None)


def summary(values):
    v = [x for x in values if x is not None]
    if not v:
        return None
    return {"runs": len(v), "median_ms": round(statistics.median(v)), "min_ms": min(v), "max_ms": max(v)}


# ---- frames ----------------------------------------------------------------------------------

def frame_stats():
    text = shell(f"dumpsys gfxinfo {PKG}")
    def num(pattern):
        m = re.search(pattern, text)
        return float(m.group(1)) if m else None
    return {
        "frames": num(r"Total frames rendered: (\d+)"),
        "janky_percent": num(r"Janky frames: \d+ \(([\d.]+)%\)"),
        "p50_ms": num(r"50th percentile: (\d+)ms"),
        "p90_ms": num(r"90th percentile: (\d+)ms"),
        "p99_ms": num(r"99th percentile: (\d+)ms"),
    }


def scroll_and_measure(swipes=12):
    sizes = re.findall(r"(?:Physical|Override) size: (\d+)x(\d+)", shell("wm size"))
    if not sizes:
        raise RuntimeError("Android did not report its display size")
    width, height = map(int, sizes[-1])
    x = width // 2
    upper, lower = height * 30 // 100, height * 65 // 100
    shell(f"dumpsys gfxinfo {PKG} reset")
    for i in range(swipes):
        start, end = (lower, upper) if i % 2 == 0 else (upper, lower)
        shell(f"input touchscreen swipe {x} {start} {x} {end} 280")
        time.sleep(0.4)
    return frame_stats()


# ---- practice: a short set, start to results -----------------------------------------------------

def guest_stage(out, stage, build, network):
    script = Path(__file__).resolve().parents[2] / "scripts" / "android-practice.mjs"
    result = subprocess.run(
        ["node", str(script), stage, build, network],
        text=True, encoding="utf-8", errors="replace", capture_output=True, timeout=240,
    )
    (out / f"guest-{network}-{stage}.txt").write_text(result.stdout + result.stderr, encoding="utf-8")
    screenshot(out, f"guest-{network}-{stage}")
    if result.returncode:
        raise RuntimeError(f"Guest {network} {stage} failed; see guest-{network}-{stage}.txt and screenshot")
    print(result.stdout.strip())


def measure_guest_scroll(out, build, view, swipes):
    check = f"check-{view}"
    try:
        guest_stage(out, check, build, "offline")
        measured = scroll_and_measure(swipes)
        guest_stage(out, check, build, "offline")
    except (RuntimeError, subprocess.TimeoutExpired) as error:
        print(f"Skipping {view} scroll measurement: {error}")
        return None
    return measured


def record_guest_stage(out, results, build, network, stage):
    steps = results.setdefault(f"practice_{network}", [])
    try:
        guest_stage(out, stage, build, network)
    except (RuntimeError, subprocess.TimeoutExpired):
        steps.append((stage, False))
        raise
    steps.append((stage, True))


def phone_practice(out, results, network):
    """Best-effort UIAutomator measurements on an ordinary APK over USB."""
    steps = results[f"practice_{network}"] = []
    start = wait_for(r"ฝึกแบบเลือกจำนวน|Quick Practice|^โหมดอื่น\s*$", 25)
    if start is None:
        landing = find(r"^เริ่มฝึกเลย\s*$")
        if landing is not None:
            tap(landing)
            year = wait_for(r"^ปี\s*4\b", 15)
            if year is not None:
                tap(year)
                phase = wait_for(r"^เลือก\s*ช่วงสอบ\s*$|ฝึกแบบเลือกจำนวน|Quick Practice|^โหมดอื่น\s*$", 15)
                if phase is not None and "ช่วงสอบ" in label(phase):
                    leave = find(r"^หน้าแรก\s*$")
                    if leave is not None:
                        tap(leave)
            start = wait_for(r"ฝึกแบบเลือกจำนวน|Quick Practice|^โหมดอื่น\s*$", 15)
    steps.append(("home", start is not None))
    if start is None:
        save_logs(out, f"phone-{network}-home")
        return
    if network == "online":
        results["scroll_home"] = scroll_and_measure()
        results["unlabeled_controls_home"] = unlabeled_controls()
        start = wait_for(r"ฝึกแบบเลือกจำนวน|Quick Practice|^โหมดอื่น\s*$", 10)
    if start is not None and "โหมดอื่น" in label(start):
        tap(start)
        start = wait_for(r"ฝึกแบบเลือกจำนวน|Quick Practice", 10)
    if start is not None:
        tap(start)
    config = wait_for(r"ตั้งค่า.*การฝึก", 15)
    steps.append(("config", config is not None))
    if config is None:
        return
    count = find(r"จำนวนข้อ.*กำหนดเอง")
    if count is None:
        adjust = find(r"^ปรับเอง\s*$")
        if adjust is not None:
            tap(adjust)
        count = wait_for(r"จำนวนข้อ.*กำหนดเอง", 8)
    if count is not None:
        tap(count)
        shell("input keyevent KEYCODE_MOVE_END")
        for _ in range(4):
            shell("input keyevent KEYCODE_DEL")
        shell("input text 1")
        shell("input keyevent KEYCODE_BACK")
    begin = wait_for(r"เริ่มฝึก 1 ข้อ", 10)
    if begin is not None:
        tap(begin)
    question = wait_for(r"ความคืบหน้า", 25)
    steps.append(("question", question is not None))
    if question is None:
        return
    screenshot(out, f"phone-{network}-question")
    group = find(r"ตัวเลือกคำตอบ|เลือกคำตอบ True")
    option = next((n for n in group.iter("node") if n is not group and n.get("clickable") == "true"), None) if group is not None else None
    if option is not None:
        tap(option)
    submit = wait_for(r"ดูผลลัพธ์", 10)
    if submit is not None:
        tap(submit)
    done = wait_for(r"ผลชุดนี้", 20)
    steps.append(("results", done is not None))
    screenshot(out, f"phone-{network}-results")
    if done is not None and network == "online":
        results["scroll_results"] = scroll_and_measure(6)


def embedded_build(apk, qa_apk):
    def read(path):
        with zipfile.ZipFile(path) as archive:
            manifest = archive.read("assets/public/app-bundle.json")
            config = json.loads(archive.read("assets/capacitor.config.json"))
        return manifest, config

    manifest, production = read(apk)
    qa_manifest, qa_config = read(qa_apk)
    if qa_manifest != manifest or production["android"].get("webContentsDebuggingEnabled"):
        raise RuntimeError("Expected the same assets and a release APK with WebView debugging disabled")
    if qa_config["android"].pop("webContentsDebuggingEnabled", False) is not True:
        raise RuntimeError("The emulator-only APK must enable WebView debugging")
    production["android"].pop("webContentsDebuggingEnabled", None)
    if qa_config != production:
        raise RuntimeError("The QA APK's Capacitor config must differ only in WebView debugging")
    return json.loads(manifest)["build"]


def airplane_mode(enabled):
    shell(f"cmd connectivity airplane-mode {'enable' if enabled else 'disable'}")
    observed = shell("settings get global airplane_mode_on").strip()
    if observed != ("1" if enabled else "0"):
        raise RuntimeError(f"Android did not {'enter' if enabled else 'leave'} airplane mode")


# ---- accessibility: every control has a name TalkBack can read ---------------------------------------

def unlabeled_controls():
    tree = nodes()
    if not tree:
        return None
    bad = []
    for n in tree:
        if n.get("package") != PKG:
            continue
        if (n.get("clickable") == "true" or n.get("checkable") == "true") and not label(n).strip():
            # A container whose children carry the name is read by TalkBack through them.
            if not any(label(c).strip() for c in n.iter("node") if c is not n):
                bad.append(n.get("bounds"))
    return bad


# ---- dark mode: no light frame on the way in -------------------------------------------------------------

def first_frames_luminance(out):
    shell("cmd uimode night yes")
    shell(f"am force-stop {PKG}")
    time.sleep(1.5)
    shell("rm -f /sdcard/start.mp4")
    rec = subprocess.Popen(["adb", "shell", "screenrecord", "--time-limit", "4", "/sdcard/start.mp4"])
    time.sleep(0.6)
    shell(f"am start -n {ACTIVITY}")
    rec.wait(timeout=30)
    time.sleep(1)
    adb("pull", "/sdcard/start.mp4", str(out / "dark-start.mp4"), check=False)
    frames = out / "dark-frames"
    frames.mkdir(exist_ok=True)
    sh("ffmpeg", "-loglevel", "error", "-y", "-i", str(out / "dark-start.mp4"), "-vf", "fps=30,scale=108:-1",
       str(frames / "f%03d.png"), check=False)
    from PIL import Image, ImageStat
    means = []
    for f in sorted(frames.glob("f*.png")):
        means.append(round(ImageStat.Stat(Image.open(f).convert("L")).mean[0], 1))
    shell("cmd uimode night no")
    return {"frames": len(means), "brightest_mean_luma": max(means) if means else None,
            "light_frames": sum(1 for m in means if m > 160)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--qa-apk", type=Path)
    parser.add_argument("--aab", type=Path)
    parser.add_argument("--bundletool", type=Path)
    args = parser.parse_args()
    apk, out = args.apk, args.out
    out.mkdir(parents=True, exist_ok=True)
    build = embedded_build(apk, args.qa_apk) if args.qa_apk else None
    results = {"device": shell("getprop ro.product.model").strip(), "sdk": shell("getprop ro.build.version.sdk").strip(),
               "webview": re.sub(r"\s+", " ", shell("dumpsys package com.google.android.webview | grep versionName | head -1", check=False)).strip()}

    if build and (shell("getprop ro.kernel.qemu").strip() != "1" or shell(f"pm path {PKG}", check=False).strip()):
        raise RuntimeError("Guest practice requires a fresh Android emulator")
    adb("install", "-r", str(apk), timeout=300)
    # What Play does with the baseline profile at install time.
    shell(f"cmd package compile -m speed-profile -f {PKG}", check=False)
    # assetlinks.json is not published yet on the build being measured: approve vetmock.com links by hand.
    shell(f"pm set-app-links-user-selection --user 0 --package {PKG} true vetmock.com", check=False)

    results["size"] = {"apk_bytes": apk.stat().st_size}
    if args.aab:
        aab = args.aab
        results["size"]["aab_bytes"] = aab.stat().st_size
        if args.bundletool:
            jar = args.bundletool
            apks = out / "app.apks"
            sh("java", "-jar", jar, "build-apks", f"--bundle={aab}", f"--output={apks}", "--overwrite", timeout=600)
            sizes = sh("java", "-jar", jar, "get-size", "total", f"--apks={apks}", timeout=300)
            m = re.search(r"\n(\d+),(\d+)", sizes)
            if m:
                results["size"]["download_min_bytes"], results["size"]["download_max_bytes"] = int(m.group(1)), int(m.group(2))

    try:
        if build:
            results["practice_build"] = build
            # Prevent an OTA replacement before any local-bundle measurement. The normal updater
            # is tested after the practice journey with connectivity restored and fresh starts.
            airplane_mode(True)
        measure_app(apk, args.qa_apk, out, results, build)
    finally:
        (out / "results.json").write_text(json.dumps(results, indent=2, ensure_ascii=False))
        if build and shell("settings get global airplane_mode_on", check=False).strip() == "1":
            airplane_mode(False)

    print(json.dumps(results, indent=2, ensure_ascii=False))


def measure_app(apk, qa_apk, out, results, build):
    # The first-launch images are a fresh guest landing, before onboarding.
    adb("logcat", "-c", check=False)
    start_once(True)
    screenshot(out, "start-light")
    time.sleep(8)
    screenshot(out, "start-light-12s")
    save_logs(out, "first-start")
    cold = [start_once(True) for _ in range(10)]
    results["cold_start"] = {
        "to_first_frame": summary([c[0] for c in cold]),
        "to_interactive": summary([c[1] for c in cold]),
    }
    warm = [start_once(False) for _ in range(5)]
    results["warm_start"] = summary([w[0] for w in warm])

    mem = re.search(r"TOTAL PSS:\s+(\d+)", shell(f"dumpsys meminfo {PKG}")) or re.search(r"TOTAL\s+(\d+)", shell(f"dumpsys meminfo {PKG}"))
    results["memory_pss_kb"] = int(mem.group(1)) if mem else None

    results["dark_start"] = first_frames_luminance(out)

    if build:
        adb("install", "-r", str(qa_apk), timeout=300)
        start_once(True)
        # Start offline and onboard as a guest through the real UI. A valid accessibility
        # tree is optional for the TalkBack count, never for the WebView practice assertions.
        record_guest_stage(out, results, build, "offline", "home")
        results["unlabeled_controls_home"] = unlabeled_controls()
        results["scroll_home"] = measure_guest_scroll(out, build, "home", 12)
        record_guest_stage(out, results, build, "offline", "practice")
        results["scroll_results"] = measure_guest_scroll(out, build, "results", 6)
        guest_stage(out, "return", build, "offline")

        # Keep the same app process active. OTA can stage online, but cannot silently overwrite
        # either result: the WebView check asserts the native bridge's current build before and after.
        airplane_mode(False)
        for stage in ("home", "practice"):
            record_guest_stage(out, results, build, "online", stage)
        # Continue the existing live-updater measurement on the ordinary APK.
        adb("install", "-r", str(apk), timeout=300)
    else:
        phone_practice(out, results, "online")
        try:
            airplane_mode(True)
            start_once(True)
            phone_practice(out, results, "offline")
        finally:
            airplane_mode(False)

    # The updater: on a build older than production it downloads the changed files after the first paint and
    # serves them from the next cold start. Before production publishes app-bundle.json there is nothing to fetch.
    shell(f"am force-stop {PKG}")
    start_once(True)
    time.sleep(25)
    shell(f"am force-stop {PKG}")
    start_once(True)
    log = adb("logcat", "-d", "-s", "VetMockBundle", check=False)
    results["update"] = {
        "downloaded": re.findall(r"build (\w+) ready for the next start \((\d+) kB downloaded\)", log),
        "switched": re.findall(r"serving build (\w+)", log),
        "errors": re.findall(r"update check failed: (.*)", log)[-3:],
    }
    shell(f"am force-stop {PKG}")
    start_once(True)
    screenshot(out, "home-light-again")


if __name__ == "__main__":
    try:
        main()
    except BaseException as e:  # noqa: BLE001 - written down, then raised again
        # The job's summary says exactly where it stopped instead of "no results".
        # A dead emulator shows here as a timeout on the next adb call.
        import traceback
        out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("measure-out")
        out.mkdir(parents=True, exist_ok=True)
        frame = traceback.extract_tb(e.__traceback__)
        where = " > ".join(f"{f.name}:{f.lineno}" for f in frame if f.filename.endswith("measure.py"))
        try:
            alive = subprocess.run(["adb", "get-state"], capture_output=True, text=True, timeout=20).stdout.strip() or "no device"
        except Exception:  # noqa: BLE001 - adb itself hung: the emulator is gone
            alive = "adb did not answer"
        lines = [f"{type(e).__name__}: {str(e)[:300]}", f"where: {where}", f"emulator after the failure: {alive}"]
        (out / "failure.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
        raise
