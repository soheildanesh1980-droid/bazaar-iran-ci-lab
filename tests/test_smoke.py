"""Dependency-free smoke tests for the public CI lab."""
import json
import subprocess
import sys
import unittest
from pathlib import Path


class PythonSmokeTests(unittest.TestCase):
    def test_python_313_is_running(self):
        self.assertEqual(sys.version_info[:2], (3, 13))
        self.assertTrue(Path(sys.executable).is_file())

    def test_standard_library_is_available(self):
        payload = {"lab": "bazaar-iran-ci-lab", "ok": True}
        self.assertEqual(json.loads(json.dumps(payload)), payload)

    def test_python_subprocess_exits_successfully(self):
        result = subprocess.run(
            [
                sys.executable,
                "-c",
                "import json; print(json.dumps({'exit_code': 0}))",
            ],
            check=False,
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), {"exit_code": 0})


if __name__ == "__main__":
    unittest.main()
