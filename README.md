# Open in

Open a Pi session's or project's folder in your editor, from the sidebar. It opens on the device you are using: from its
own disk, or over SSH when Pi runs on another machine.

![A project's menu in the Pi sidebar with Open in VS Code, VSCodium, Zed, two copy items and a custom app](https://cdn.jsdelivr.net/npm/@jbcode/pi-roam-open-in@0.2.0/media/menu.png)

- VS Code and its relatives, Zed, Warp, SFTP, or your own app by its address.
- Or copy the folder path, or a command that takes a terminal there.
- Over SSH with keys only: no password or key is ever saved.
- Each browser keeps its own choices, so a laptop and a desktop can differ.

## Install

Requires Pi Roam 1.10 or later in the 1.x series. On the Pi's machine:

```sh
pi-roam plugin install npm:@jbcode/pi-roam-open-in
```

You can also paste `npm:@jbcode/pi-roam-open-in` into **Add plugin** on Pi's Plugins page. Reload the page afterwards.

Or paste into a Pi chat:

> Install `npm:@jbcode/pi-roam-open-in` on this Pi from the public npm registry and verify that `jbcode.open-in` is
> loaded. Report any permission, dependency, or restart requirement.

To turn it off: `pi-roam plugin off jbcode.open-in`.

## Set up

Click your name, then **Open in**, and turn on the apps this device has. Nothing is on at first, since a browser can't
see which apps are installed.

![The Open in settings, with switches for each editor and tool](https://cdn.jsdelivr.net/npm/@jbcode/pi-roam-open-in@0.2.0/media/settings.png)

Further down are your own apps and the machines Pi works on.

![Three custom app entries, and a machine with its SSH user, host and test command](https://cdn.jsdelivr.net/npm/@jbcode/pi-roam-open-in@0.2.0/media/machines.png)

For each machine:

- **Same computer as this browser:** folders open from disk. This is the default for the Pi server's machine when you
  open Pi on `localhost`.
- **Otherwise:** folders open over SSH. For the Pi server's machine the user and host default to the user Pi runs as and
  its address on the local network (its
  Tailscale name instead when you opened Pi by that), shown in grey. Other machines need a host.

When the Pi server runs Tailscale, the settings also offer its Tailscale name as the host.

Type a user or host to override a default, for example a VPN name for when you are away. An alias from your SSH config
works as the host; put a port, a key file or an IPv6 address there.

Then right-click a session or project in the sidebar, or use its ⋯ menu. A session opens the folder it works in; a
project opens its start folder (a project on scratch folders has none). The browser may ask before it starts an app.

## Targets

| Target | This computer | Over SSH | Notes |
| --- | --- | --- | --- |
| VSCodium | yes | yes | over SSH with the Open Remote - SSH extension |
| VS Code, VS Code Insiders | yes | yes | over SSH with the Remote - SSH extension |
| Code - OSS, Cursor, Windsurf | yes | yes | over SSH with a Remote SSH extension; untested |
| Zed | yes | yes | untested |
| Warp | yes | no | untested |
| SFTP | no | yes | the app your system opens `sftp://` with; untested |
| Copy terminal command | yes | yes | for a POSIX shell |
| Copy folder path | yes | yes | |

VSCodium over SSH is the one tried end to end. The others follow the address forms of their apps: reports are welcome.

### Your own apps

Give one of the three custom entries a name and an address for this computer, over SSH, or both. `{path}` becomes the
folder (encoded, starting with `/`) and `{host}` the SSH host, with `user@` before it when there is a user.

```text
myapp://open{path}
myapp://ssh/{host}{path}
```

## SSH keys

The plugin saves only user and host names, never a password or a key, and refuses text carrying a password.

**Test it:** under each machine, **Copy SSH test command** copies `ssh -o BatchMode=yes user@host echo ok`. Run it in a
terminal on your device. `ok` means SSH signs in without asking you anything. The browser can't make this test itself.

Set up key access from your device to the machine first:

```sh
ssh-copy-id user@host
```

The copied terminal command turns password sign-in off. An editor or app opened by a link follows its own SSH settings:
to rule passwords out there too, set `PasswordAuthentication no` and `KbdInteractiveAuthentication no` in the machine's
`sshd_config`.

## If something doesn't work

| What happens | What to check |
| --- | --- |
| No Open in items in the menu | Turn an app on under **Open in**, in this browser. |
| Nothing happens on a click | The app isn't registered for its links on this device. Portable and AppImage installs often aren't. |
| The app opens but can't connect | Try `ssh user@host` in a terminal. Set a user or host that works from where you are, and install the app's Remote SSH extension. |
| It asks for a password | Set up key access, above. |
| "Couldn't copy" | The browser refused the clipboard, often on a plain `http://` address. Copy the text shown. |

## Privacy

Your choices stay in your browser. Anyone who can use the Pi server's machine in Pi can read the user Pi runs as and its
local network address, which the plugin offers as the SSH default.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:e2e   # the menu and settings in Chrome or Chromium
```

Releasing: [docs/releasing.md](docs/releasing.md). MIT license.
