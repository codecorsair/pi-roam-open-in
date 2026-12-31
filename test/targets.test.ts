import assert from "node:assert/strict";
import { it } from "node:test";
import { act, custom, defaultHost, sshName, TARGETS, type Target, tailnetName, testCommand } from "../targets.ts";

const target = (id: string): Target => TARGETS.find((found) => found.id === id) as Target;
const remote = { local: false, user: "jb", host: "192.168.1.12" };
const local = { local: true, user: "", host: "" };

it("opens a remote folder in VS Code's family and in Zed", () => {
	assert.deepEqual(act(target("vscodium"), "/code/a b#1", remote), {
		kind: "open",
		text: "vscodium://vscode-remote/ssh-remote+jb@192.168.1.12/code/a%20b%231",
	});
	assert.deepEqual(act(target("zed"), "/code", remote), { kind: "open", text: "zed://ssh/jb@192.168.1.12/code" });
});

it("opens a folder of this computer, a Windows path too", () => {
	assert.deepEqual(act(target("vscode"), "C:\\code\\app", local), {
		kind: "open",
		text: "vscode://file/C:/code/app",
	});
});

it("says why it can't", () => {
	assert.equal(act(target("vscode"), "/code", { local: false, user: "", host: "" }), "noHost");
	assert.equal(act(target("warp"), "/code", remote), "noRemote");
	assert.equal(act(target("sftp"), "/code", local), "noLocal");
});

it("quotes a copied command for both shells", () => {
	assert.deepEqual(act(target("copy-ssh"), "/a'b", { local: false, user: "", host: "box" }), {
		kind: "copy",
		text: `ssh -t -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no 'box' 'cd '\\''/a'\\''\\'\\'''\\''b'\\'' && exec $SHELL -l'`,
	});
	assert.deepEqual(act(target("copy-path"), "/code", { local: false, user: "", host: "" }), {
		kind: "copy",
		text: "/code",
	});
});

it("fills the person's own templates and refuses a script", () => {
	const own = custom({ name: "Mine", local: "javascript:alert(1)", remote: "x://{host}{path}" });
	assert.equal(own.local, undefined);
	assert.equal(own.remote?.("/c d", "u@h"), "x://u@h/c%20d");
});

it("takes names, never a password", () => {
	assert.deepEqual(sshName("jb@box"), { user: "jb", host: "box" });
	for (const text of ["jb:secret@box", "jb:secret", "box:22", "fd42::1", "ssh://box", "-oProxyCommand=x"]) {
		assert.equal(sshName(text), undefined);
	}
	assert.equal(custom({ name: "n", local: "", remote: "sftp://jb:secret@{host}{path}" }).remote, undefined);
});

it("reads the machine's Tailscale name while it runs", () => {
	const status = (BackendState: string) => JSON.stringify({ BackendState, Self: { DNSName: "box.tail1.ts.net." } });
	assert.equal(tailnetName(status("Running")), "box.tail1.ts.net");
	assert.equal(tailnetName(status("Stopped")), "");
	assert.equal(tailnetName("not json"), "");
});

it("tests SSH without ever being asked anything", () => {
	assert.equal(testCommand("jb@box"), "ssh -o BatchMode=yes 'jb@box' echo ok");
});

it("defaults to the Tailscale name only on a page opened by it", () => {
	const server = { host: "192.168.1.12", tailscale: "box.tail1.ts.net" };
	assert.equal(defaultHost("Box.tail1.ts.net", server), "box.tail1.ts.net");
	assert.equal(defaultHost("pi.example.com", server), "192.168.1.12");
	assert.equal(defaultHost("", { host: "192.168.1.12", tailscale: "" }), "192.168.1.12");
});
