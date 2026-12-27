# Notarize Flight Deck for direct Mac distribution

The developer preview has an ad hoc signature. Only distribute the release image that passes all verification steps below. No GitHub secrets or public release upload are needed.

## One-time setup on the signing Mac

1. Confirm your team has an [Apple Developer Program membership](https://developer.apple.com/programs/). If a team already has a release Mac, use that machine.
2. In Keychain Access, check My Certificates for a valid **Developer ID Application** identity with an associated private key. To issue a new certificate, the account holder can follow [Apple’s certificate instructions](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/) with a certificate request from this Mac. Open the downloaded certificate on the Mac that created the request. Keep the private key in Keychain.
3. Run `xcrun notarytool store-credentials FlightDeck` in Terminal. Follow the prompts for your team and account. For Apple Account login, use an [app-specific password](https://support.apple.com/en-us/102654). Use a separate profile name and set NOTARY_PROFILE if that name is taken. Never put passwords or signing material in chat, source control or command arguments.
4. If you have multiple signing identities, run `security find-identity -v -p codesigning` and set DEVELOPER_ID_SHA1 to the chosen certificate fingerprint.

## Release

From a clean checkout of the intended release, use the [Mac build instructions](README.md#build-locally-on-mac) to build the app. The ad hoc disk image is unnecessary. Review the app and version before submission. The release command signs a copy of the existing build, so rebuild after source changes.

```sh
npm run mac:check
npm run mac:notarize
```

The check verifies the local identity, app signature and Keychain profile using Apple's service. The second command signs the app with hardened runtime and a secure timestamp, creates and signs a separate disk image and submits that image to Apple. It saves the submission ID before waiting. Apple receives the application bundle, license and installer layout. Local chats and downloaded models stay outside the bundle.

On a timeout, resume with `npm run mac:finish -- 'submission-directory'` using the printed directory. For a rejection, review log.json there. Fix the cause and rebuild before submitting again. Never edit a signed bundle.

Only an accepted submission advances to ticket stapling, signature and integrity checks, and Gatekeeper assessment. The final file is Flight-Deck.dmg inside the unique submission directory. Keep the printed SHA-256 digest with release records. Before publishing, download and install a copy on a clean Mac and test first launch offline.

See [Apple’s notarization workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow).
