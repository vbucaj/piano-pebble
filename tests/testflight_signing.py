"""Exercise release settings without real Apple credentials or a Mac."""

import datetime
import hashlib
import json
import pathlib
import plistlib
import runpy
import tempfile
import unittest

configure = runpy.run_path("scripts/testflight-signing.py")["configure"]


class SigningTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = pathlib.Path(tmp.name)
        self.project = self.work / "project.pbxproj"
        self.original = pathlib.Path("ios/App/App.xcodeproj/project.pbxproj").read_text()
        self.project.write_text(self.original)
        self.bundle = json.loads(pathlib.Path("capacitor.config.json").read_text())["appId"]
        self.profile = {
            "TeamIdentifier": ["ABC1234567"],
            "ApplicationIdentifierPrefix": ["TESTPREFIX"],
            "Entitlements": {"application-identifier": "TESTPREFIX." + self.bundle},
            "UUID": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            "ExpirationDate": datetime.datetime(2099, 1, 1),
            "Platform": ["iOS"],
            "DeveloperCertificates": [b"fixture"],
        }
        fingerprint = hashlib.sha1(b"fixture").hexdigest().upper()
        (self.work / "identities").write_text(fingerprint)

    def run_signing(self, **changes):
        (self.work / "profile.plist").write_bytes(plistlib.dumps({**self.profile, **changes}))
        configure(self.work, self.project)

    def test_export(self):
        self.run_signing()
        settings = self.project.read_text()
        self.assertEqual(settings.count("CODE_SIGN_STYLE = Manual;"), 2)
        self.assertNotIn("ProvisioningStyle = Automatic", settings)
        options = plistlib.loads((self.work / "export.plist").read_bytes())
        self.assertEqual(options["provisioningProfiles"], {self.bundle: self.profile["UUID"]})
        self.assertEqual(options["method"], "app-store-connect")
        self.assertEqual(options["destination"], "export")

    def test_rejects_invalid_profiles_before_modifying_project(self):
        for change in [
            dict(Entitlements={"application-identifier": "TESTPREFIX.other"}),
            dict(ProvisionedDevices=["phone"]),
            dict(ProvisionsAllDevices=True),
            dict(ExpirationDate=datetime.datetime(2000, 1, 1)),
            dict(DeveloperCertificates=[b"unrelated"]),
        ]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.run_signing(**change)
            self.assertEqual(self.project.read_text(), self.original)


if __name__ == "__main__":
    unittest.main()
