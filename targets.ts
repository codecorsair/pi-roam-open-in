// What a folder can be opened in, and what each opens or copies. Pure: no page, no plugin.

/**
 * How this device reaches a machine's folders: its own disk, or SSH to `host` as `user` (`""`: SSH's own choice). Only
 * names: sign-in is by the device's SSH keys, and nothing here holds a password or a key.
 */
export type Reach = { readonly local: boolean; readonly user: string; readonly host: string };

/** This machine's MagicDNS name in `tailscale status --json`'s answer; `""` while Tailscale isn't running. */
export function tailnetName(status: string): string {
	try {
		const { BackendState, Self } = JSON.parse(status) as { BackendState?: unknown; Self?: { DNSName?: unknown } };
		const name = Self?.DNSName;
		return BackendState === "Running" && typeof name === "string" ? name.replace(/\.$/, "") : "";
	} catch {
		return "";
	}
}

/** Whom SSH connects to (`user@host`); else why it can't. */
export function sshAddress(reach: Reach): { readonly address: string } | "noHost" {
	if (reach.host === "") return "noHost";
	return { address: reach.user === "" ? reach.host : `${reach.user}@${reach.host}` };
}

/** A command showing whether this device signs in there without being asked anything: it prints `ok`. */
export function testCommand(address: string): string {
	return `ssh -o BatchMode=yes ${quoted(address)} echo ok`;
}

/**
 * The Pi server's default SSH host: its Tailscale name where the page was opened by it (the device is then most likely
 * on the tailnet), else its local network address.
 */
export function defaultHost(page: string, server: { readonly host: string; readonly tailscale: string }): string {
	return page.toLowerCase() === server.tailscale.toLowerCase() && server.tailscale !== ""
		? server.tailscale
		: server.host;
}

/** A typed user or host name, `user@host` split; none for what is no name, such as one carrying a password. */
export function sshName(text: string): { readonly user?: string; readonly host: string } | undefined {
	const [, user, host] = /^(?:([^@:/\s]*)@)?([^@/\s]*)$/.exec(text.trim()) ?? [];
	// No colon anywhere: neither a password nor a port, and an IPv6 address needs an SSH config alias.
	if (host === undefined || host.includes(":") || host.startsWith("-") || user?.startsWith("-")) {
		return undefined;
	}
	return user === undefined ? { host } : { user, host };
}

/** Whether an address template carries a password (`//user:password@`). */
export function hasPassword(template: string): boolean {
	return /\/\/[^/@]*:[^/@]*@/.test(template);
}

/** A target the person defines: address templates with `{path}` and `{host}`; an empty one is unsupported. */
export type Custom = { readonly name: string; readonly local: string; readonly remote: string };

/** What a pick does: open an address, or put a text on the clipboard. */
export type Act = { readonly kind: "open" | "copy"; readonly text: string };

type Build = {
	/** On this computer's own disk; absent: unsupported. */
	readonly local?: (folder: string) => string;
	/** On a machine reached by SSH; absent: unsupported. */
	readonly remote?: (folder: string, host: string) => string;
};

export type Target = Build & {
	readonly id: string;
	readonly name: string;
	readonly group: "editors" | "other";
	readonly copies?: true;
};

/** A folder as an address's path: rooted, forward slashes, encoded. */
function path(folder: string): string {
	const slashed = folder.replaceAll("\\", "/");
	return encodeURI(slashed.startsWith("/") ? slashed : `/${slashed}`)
		.replaceAll("#", "%23")
		.replaceAll("?", "%3F");
}

/** An SSH host (`host`, `user@host` or an alias) as part of an address. */
function authority(host: string): string {
	return encodeURIComponent(host).replaceAll("%40", "@");
}

/** A text as one word of a POSIX shell. */
function quoted(text: string): string {
	return `'${text.replaceAll("'", `'\\''`)}'`;
}

/** VS Code and the editors built on it. */
function code(id: string, name: string, scheme: string): Target {
	return {
		id,
		name,
		group: "editors",
		local: (folder) => `${scheme}://file${path(folder)}`,
		remote: (folder, host) => `${scheme}://vscode-remote/ssh-remote+${authority(host)}${path(folder)}`,
	};
}

export const TARGETS: readonly Target[] = [
	code("vscode", "VS Code", "vscode"),
	code("insiders", "VS Code Insiders", "vscode-insiders"),
	code("vscodium", "VSCodium", "vscodium"),
	code("code-oss", "Code - OSS", "code-oss"),
	code("cursor", "Cursor", "cursor"),
	code("windsurf", "Windsurf", "windsurf"),
	{
		id: "zed",
		name: "Zed",
		group: "editors",
		local: (folder) => `zed://file${path(folder)}`,
		remote: (folder, host) => `zed://ssh/${authority(host)}${path(folder)}`,
	},
	{
		id: "warp",
		name: "Warp",
		group: "other",
		local: (folder) => `warp://action/new_tab?path=${encodeURIComponent(folder)}`,
	},
	{
		id: "sftp",
		name: "SFTP",
		group: "other",
		remote: (folder, host) => `sftp://${authority(host)}${path(folder)}`,
	},
	{
		id: "copy-ssh",
		name: "Copy terminal command",
		group: "other",
		copies: true,
		local: (folder) => `cd ${quoted(folder)}`,
		// Keys only: the command never falls back to asking for a password.
		remote: (folder, host) =>
			`ssh -t -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no ${quoted(host)} ${quoted(`cd ${quoted(folder)} && exec $SHELL -l`)}`,
	},
	{
		id: "copy-path",
		name: "Copy folder path",
		group: "other",
		copies: true,
		local: (folder) => folder,
		remote: (folder) => folder,
	},
];

/** The person's own target as a `Build`; a script's address is refused. */
export function custom({ local, remote }: Custom): Build {
	const fill = (template: string, folder: string, host: string) =>
		template.trim().replaceAll("{path}", path(folder)).replaceAll("{host}", authority(host));
	const usable = (template: string) =>
		template.trim() !== "" && !/^\s*(javascript|data|vbscript):/i.test(template) && !hasPassword(template);
	return {
		...(usable(local) ? { local: (folder: string) => fill(local, folder, "") } : {}),
		...(usable(remote) ? { remote: (folder: string, host: string) => fill(remote, folder, host) } : {}),
	};
}

/** What picking `target` does for `folder`; else why it can't. */
export function act(
	target: Build & { readonly copies?: true },
	folder: string,
	reach: Reach,
): Act | "noHost" | "noLocal" | "noRemote" {
	const kind = target.copies ? "copy" : "open";
	if (reach.local) return target.local ? { kind, text: target.local(folder) } : "noLocal";
	if (!target.remote) return "noRemote";
	// A folder's own path needs no host.
	if (target.remote(folder, "") === folder) return { kind, text: folder };
	const ssh = sshAddress(reach);
	return typeof ssh === "string" ? ssh : { kind, text: target.remote(folder, ssh.address) };
}
