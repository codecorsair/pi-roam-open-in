# Open in

Open a session's or a project's folder in your editor, from the sidebar. It opens on the device you are using: from its
own disk, or over SSH when Pi runs somewhere else.

![A project's menu with Open in items for VS Code, VSCodium, Zed and others](https://cdn.jsdelivr.net/npm/@jbcode/pi-roam-open-in@0.1.0/media/menu.png)

## Install

Requires Pi Roam 1.10 or later in the 1.x series. On the Pi's machine:

```sh
pi-roam plugin install npm:@jbcode/pi-roam-open-in
```

You can also paste `npm:@jbcode/pi-roam-open-in` into **Add plugin** on Pi's Plugins page. To disable it:
`pi-roam plugin off jbcode.open-in`.

## Targets

| Target | This computer | Over SSH |
| --- | --- | --- |
| VS Code, VS Code Insiders, VSCodium, Code - OSS, Cursor, Windsurf | yes | yes, with a Remote SSH extension |
| Zed | yes | yes |
| Warp | yes | no |
| SFTP (the app registered for `sftp://`) | no | yes |
| Copy terminal command, copy folder path | yes | yes |
| Up to three custom address templates (`{path}`, `{host}`) | yes | yes |

## Set up

In your own settings, open **Open in**. Turn on what this device has (a browser can't detect installed apps). For each
machine, say whether it is this computer; if not, you can override the SSH user and host. For the Pi server's own
machine they default to the user Pi runs as and its address on the local network; other machines need a host. An alias
from your SSH config works as the host; put a port or a key file there. Override both from outside that network (a VPN
name, say). Settings are kept in the browser.

A session opens the folder it works in; a project opens its start folder (a project on scratch folders has none).
Right-click the row or use its ⋯ menu. The browser may ask before it starts an app.

VSCodium over SSH with its Open Remote - SSH extension is tried. The other apps' addresses follow their documented
forms and are not tried yet: reports are welcome. An IPv6 address needs an SSH config alias, and the copied command is
for a POSIX shell.

Everyone with access to the Pi server's machine at Pi can read the user Pi runs as and its local network address.

## SSH keys only

Set up key access from each device to the machine first (`ssh-copy-id user@host`). The plugin saves only user and host
names, never a password or a key, and refuses text carrying a password. The copied terminal command turns password
sign-in off. An editor or app opened by a link follows its own SSH settings: to rule passwords out there too, set
`PasswordAuthentication no` and `KbdInteractiveAuthentication no` in the machine's `sshd_config`.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:e2e   # the menu and settings in Chrome or Chromium
```

Releasing: [docs/releasing.md](docs/releasing.md). MIT license.
