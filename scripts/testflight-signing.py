"""Scope manual signing to the app target, leaving Swift packages untouched."""

import datetime
import hashlib
import json
import pathlib
import plistlib
import re
import sys


def configure(work, project):
    profile = plistlib.loads((work / "profile.plist").read_bytes())
    entitlements = profile["Entitlements"]
    team = profile["TeamIdentifier"][0]
    bundle = json.loads(pathlib.Path("capacitor.config.json").read_text())["appId"]
    settings = project.read_text()
    if not re.fullmatch(r"[A-Z0-9]{10}", team):
        raise ValueError("Invalid Apple team ID")
    if set(re.findall(r"PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);", settings)) != {bundle}:
        raise ValueError("Match the Xcode bundle IDs to capacitor.config.json")
    expected = profile["ApplicationIdentifierPrefix"][0] + "." + bundle
    if entitlements["application-identifier"] != expected:
        raise ValueError("Download the profile for " + bundle)
    if (profile.get("ProvisionsAllDevices") or "ProvisionedDevices" in profile
            or entitlements.get("get-task-allow") or "iOS" not in profile["Platform"]):
        raise ValueError("Choose an iOS App Store Connect distribution profile")
    if profile["ExpirationDate"] <= datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None):
        raise ValueError("Renew the expired profile")
    identities = (work / "identities").read_text()
    # Xcode and security identify certificates by their SHA-1 fingerprints.
    fingerprints = [hashlib.sha1(cert).hexdigest().upper() for cert in profile["DeveloperCertificates"]]
    identity = next((item for item in fingerprints if item in identities), None)
    if not identity:
        raise ValueError("The profile must include the valid distribution certificate in the P12")
    uuid = profile["UUID"]
    automatic = "CODE_SIGN_STYLE = Automatic;"
    if settings.count(automatic) != 2:
        raise ValueError("Check App Debug and Release signing settings")
    manual = (f'CODE_SIGN_STYLE = Manual; DEVELOPMENT_TEAM = {team}; '
              f'CODE_SIGN_IDENTITY = "Apple Distribution"; PROVISIONING_PROFILE = "{uuid}";')
    project.write_text(settings.replace(automatic, manual).replace(
        "ProvisioningStyle = Automatic;", "ProvisioningStyle = Manual;"
    ))
    options = {
        "method": "app-store-connect",
        "destination": "export",
        "teamID": team,
        "signingStyle": "manual",
        "signingCertificate": identity,
        "provisioningProfiles": {bundle: uuid},
        "manageAppVersionAndBuildNumber": False,
    }
    (work / "export.plist").write_bytes(plistlib.dumps(options))


if __name__ == "__main__":
    configure(*map(pathlib.Path, sys.argv[1:]))
