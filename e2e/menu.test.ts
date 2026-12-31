// The sidebar menu and the settings section in Chromium on a test server. Needs Chrome or Chromium:
// `npm run test:e2e`.

import assert from "node:assert/strict";
import { userInfo } from "node:os";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { DESKTOP, ids, openPage, person, SHOTS } from "@earendil-works/pi-roam/v1/testing";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

it("opens a project from its menu at the default SSH address", async () => {
	const page = await openPage(
		{
			plugins: [ROOT],
			viewport: DESKTOP,
			as: (server, ctx) =>
				server.host.root(async (root) => {
					const pi = await (await root.get(Things, {})).pi({}, root);
					return person(server, { name: "Ada", in: [pi], role: "admin" }, root);
				}, ctx),
		},
		context,
	);
	try {
		const { server, browser } = page;
		const made = await server.host.root(async (ctx) => {
			const one = await ctx.get(OneThing, { kind: ThisDevice.name });
			const machine = (await until(one.thing, (thing) => thing !== "", ctx)) as MachineId;
			const things = await ctx.get(Things, {});
			const pi = await things.pi({}, ctx);
			const by = { kind: "plugin", plugin: ids.plugin("jbcode.open-in") } as const;
			const input = { folder: "/tmp", machine };
			const { workspace } = await makeWorkspace(things, Project, { workspace: pi, name: "Demo", input, by }, ctx);
			const session = await makeWorkspace(
				things,
				SessionWorkspace, // A session is its maker's: made as the page's person.
				{ workspace, name: "Chat", input: {}, by: { kind: "person", person: page.as.person } },
				ctx,
			);
			return { pi, machine, workspace, session: session.workspace };
		}, context);
		const settings = {
			targets: ["vscode", "vscodium", "zed", "copy-ssh", "copy-path"],
			custom: [{ name: "My app", local: "", remote: "about:blank#{host}{path}" }],
			// The test's page is on localhost, where the Pi's machine would count as this computer.
			machines: { [made.machine]: { local: false, user: "", host: "" } },
		};
		await page.open(`/w/${made.pi}`);
		await browser.evaluate(`localStorage.setItem("jbcode.open-in", ${JSON.stringify(JSON.stringify(settings))})`);

		await page.open(`/w/${made.pi}?modal=pi.chrome.me/open-in`);
		await browser.wait(`document.body.innerText.includes("SSH host of")`);
		await browser.wait(
			`[...document.querySelectorAll("input")].some((e) => e.placeholder === "${userInfo().username}")`,
		);
		await browser.screenshot(`${SHOTS}open-in-settings.png`);
		const test = `document.querySelector("[data-ssh-test]")?.textContent`;
		await browser.wait(`${test}?.includes("ssh -o BatchMode=yes '${userInfo().username}@")`);
		await browser.click("[data-ssh-copy]");

		await page.open(`/w/${made.pi}`);
		const row = `[data-coding-row="${made.workspace}"]`;
		await browser.wait(`document.querySelector('${row}')`);
		await browser.evaluate(
			`document.querySelector('${row}').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 100, clientY: 200 }))`,
		);
		const item = (id: string) => `[data-coding-context-menu] [data-coding-action="jbcode.open-in.${id}"]`;
		await browser.wait(`document.querySelector('${item("custom-1")}')`);
		await browser.screenshot(`${SHOTS}open-in-menu.png`);
		const titles = await browser.evaluate<string[]>(
			`[...document.querySelectorAll('[data-coding-context-menu] [data-coding-action^="jbcode.open-in."]')].map((e) => e.textContent)`,
		);
		assert.deepEqual(titles, [
			"Open in VS Code",
			"Open in VSCodium",
			"Open in Zed",
			"Copy terminal command",
			"Copy folder path",
			"Open in My app",
		]);
		await browser.click(item("custom-1"));
		await browser.wait(`location.href.startsWith("about:blank#")`);
		const opened = await browser.evaluate<string>("location.href");
		assert.match(opened, new RegExp(`^about:blank#${userInfo().username}@[\\d.]+/tmp$`));
		// A session's folder comes from its agents, not from a place's defaults.
		await page.open(`/w/${made.pi}`);
		await browser.wait(`document.querySelector('${row}')`);
		await browser.click(row);
		const session = `[data-coding-row="${made.session}"]`;
		await browser.wait(`document.querySelector('${session}')`);
		await browser.evaluate(
			`document.querySelector('${session}').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 100, clientY: 200 }))`,
		);
		await browser.wait(`document.querySelector('${item("custom-1")}')`);
		await browser.click(item("custom-1"));
		await browser.wait(`location.href.startsWith("about:blank#")`);
		assert.equal(await browser.evaluate<string>("location.href"), opened);
	} finally {
		await page.close(context);
	}
});
