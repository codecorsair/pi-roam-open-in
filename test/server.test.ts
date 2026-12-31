// The plugin on a real test server: it loads, and a person is told how the Pi's machine is reached.

import assert from "node:assert/strict";
import { userInfo } from "node:os";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, PI_WORKSPACE, until } from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { person, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { ServerSsh } from "../contract.ts";

it("loads, and tells the Pi's user and network address", async () => {
	const server = await testServer({ plugins: [fileURLToPath(new URL("../", import.meta.url))] }, context);
	try {
		const { machine, pi } = await server.host.root(async (ctx) => {
			const one = await ctx.get(OneThing, { kind: ThisDevice.name });
			const found = (await until(one.thing, (thing) => thing !== "", within("This device", ctx))) as MachineId;
			return { machine: found, pi: await (await ctx.get(Things, {})).pi({}, ctx) };
		}, context);
		const ada = await person(server, { name: "Ada", in: [pi] }, context);
		const ssh = await server.host.root(
			async (ctx) => (await ctx.get(ServerSsh, { workspace: PI_WORKSPACE, machine })).get({}, ctx),
			context,
			{ principal: ada },
		);
		// A Pi starts with the plugin installed, not only takes it up once.
		await server.restart(context);
		assert.equal(ssh.user, userInfo().username);
		assert.match(ssh.host, /^(\d+\.\d+\.\d+\.\d+)?$/);
	} finally {
		await server.close(context);
	}
});
