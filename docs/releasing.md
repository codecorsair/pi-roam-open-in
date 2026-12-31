# Releasing

The origin is `git.jb.codes/jb/pi-roam-open-in`; [`codecorsair/pi-roam-open-in`](https://github.com/codecorsair/pi-roam-open-in) on GitHub is its push mirror. Commit and push to Gitea only.

1. Bump `package.json` and `plugin.json` (keep them equal). Push to `main`.
2. Gitea CI (`.gitea/workflows/ci.yml`) tests and packs. If npm lacks the version, it pushes the tag `v<version>`.
3. The mirror carries the tag to GitHub, where `.github/workflows/publish.yml` builds it again and stages it on npm through trusted publishing.
4. Approve the staged package on npmjs.com with 2FA.

If staging fails, fix the cause and rerun the GitHub run. If the tag itself is wrong, delete it on Gitea and push again. A manual run of **Publish** builds and packs without staging.

## One-time npm setup

For each package this repository publishes, its trusted publisher on npmjs.com is: GitHub Actions, user `codecorsair`, repository `pi-roam-open-in`, workflow `publish.yml`, no environment, **stage only**. npm expects a first publish within two days of setting it up.

## The first release

npm only takes a trusted publisher for a package that exists, so 0.1.0 was published by hand (`npm publish` of the
tarball `scripts/check.sh` packs) before the first push to Gitea. Add the trusted publisher above before the next
version.

CI runs the unit and server tests, not `npm run test:e2e` (it needs Chrome or Chromium): run it by hand.
