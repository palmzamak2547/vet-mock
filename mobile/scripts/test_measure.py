import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from measure import embedded_build, measure_guest_scroll, phone_practice, record_guest_stage


def apk(path, build, debugging):
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("assets/public/app-bundle.json", json.dumps({"build": build}))
        archive.writestr("assets/capacitor.config.json", json.dumps({
            "android": {"webContentsDebuggingEnabled": debugging},
            "server": {"hostname": "vetmock.com", "androidScheme": "https"},
        }))


class AndroidMeasurementTest(unittest.TestCase):
    def test_only_the_qa_apk_can_enable_inspection_and_both_must_carry_the_same_build(self):
        with tempfile.TemporaryDirectory() as directory:
            release, qa = Path(directory) / "release.apk", Path(directory) / "qa.apk"
            apk(release, "build-a", False)
            apk(qa, "build-a", True)
            self.assertEqual(embedded_build(release, qa), "build-a")
            apk(qa, "build-b", True)
            with self.assertRaisesRegex(RuntimeError, "same assets"):
                embedded_build(release, qa)
            apk(release, "build-b", True)
            with self.assertRaisesRegex(RuntimeError, "debugging disabled"):
                embedded_build(release, qa)

    def test_a_practice_failure_remains_a_failure_and_is_recorded_for_the_report(self):
        results = {"practice_offline": [("home", True)]}
        with patch("measure.guest_stage", side_effect=RuntimeError("results never rendered")):
            with self.assertRaisesRegex(RuntimeError, "results never rendered"):
                record_guest_stage(Path("."), results, "build-a", "offline", "practice")
        self.assertEqual(results["practice_offline"], [("home", True), ("practice", False)])
        self.assertNotIn("practice_online", results)

    def test_a_usb_measurement_without_home_never_claims_scroll_or_talkback_metrics(self):
        results = {}
        with patch("measure.wait_for", return_value=None), patch("measure.find", return_value=None), patch("measure.save_logs"):
            phone_practice(Path("."), results, "online")
        self.assertEqual(results, {"practice_online": [("home", False)]})

    def test_scroll_stats_are_discarded_if_the_swipes_leave_home(self):
        with patch("measure.guest_stage", side_effect=[None, RuntimeError("Home missing")]) as check:
            with patch("measure.scroll_and_measure", return_value={"frames": 12}) as scroll:
                self.assertIsNone(measure_guest_scroll(Path("."), "build-a", "home", 12))
        self.assertEqual(check.call_count, 2)
        scroll.assert_called_once_with(12)


if __name__ == "__main__":
    unittest.main()
