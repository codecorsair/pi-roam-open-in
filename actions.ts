// The sidebar menu's items: one per target and custom slot, shown on sessions and projects while this device turned it
// on. A press reads the folder (a session's: its agent thing's; a project's: its session defaults') and opens the
// target's address or copies its text.

import {
	type Context,
	type Contract,
	type Host,
	invalid,
	type KindName,
	type MessageData,
	type ParamsOf,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type Reference,
	type ThingId,
	ThingsList,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import type { Location } from "@earendil-works/pi-roam/v1/harness";
import { AgentKind, SessionDefaultsKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { FolderIcon, OpenInNewIcon, TerminalIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { ServerSsh } from "./contract.ts";
import { CUSTOM_SLOTS, NO_CUSTOM, reachOf, readDevice, type ServerName } from "./device.ts";
import { messages } from "./messages.ts";
import { openInPlugin } from "./plugin.ts";
import { act, custom, TARGETS } from "./targets.ts";

type Page = () => Host<PiRoamPrincipal> | undefined;

export function openActions(page: Page): readonly RailAction[] {
	const builtIn = TARGETS.map((target, index) => ({
		id: openInPlugin.id(target.id),
		title: target.copies
			? messages.message(target.id === "copy-path" ? "copyPath" : "copyCommand")
			: openIn(target.name),
		order: 70 + index,
		icon: target.id === "copy-path" ? FolderIcon : target.copies ? TerminalIcon : OpenInNewIcon,
		appliesTo: (row: RailRow) => applies(row) && readDevice().targets.includes(target.id),
		run: (row: RailRow, context: Context) => pick(page, () => target, row, context),
	}));
	const own = Array.from({ length: CUSTOM_SLOTS }, (_, slot) => ({
		id: openInPlugin.id(`custom-${slot + 1}`),
		// Read each time a menu is built: the person names it.
		get title() {
			return openIn(readDevice().custom[slot]?.name ?? "");
		},
		order: 85 + slot,
		icon: OpenInNewIcon,
		appliesTo: (row: RailRow) => applies(row) && (readDevice().custom[slot]?.name.trim() ?? "") !== "",
		run: (row: RailRow, context: Context) =>
			pick(page, () => custom(readDevice().custom[slot] ?? NO_CUSTOM), row, context),
	}));
	return [...builtIn, ...own];
}

function openIn(name: string) {
	return messages.message("openIn", name);
}

function applies(row: RailRow): boolean {
	return (
		row.kind === "workspace" && (row.workspaceKind === SessionWorkspace.name || row.workspaceKind === Project.name)
	);
}

async function pick(
	page: Page,
	target: () => Parameters<typeof act>[0],
	row: RailRow,
	context: Context,
): Promise<void> {
	const host = page();
	if (host === undefined) return;
	const folder = await locationOf(host, row, context);
	if (folder === undefined) throw refusal(messages.message("noFolder"));
	const server = await nearest(host, PI_WORKSPACE, ThisDevice.name, context);
	const own = folder.machine === server ? await serverName(host, folder.machine as MachineId, context) : undefined;
	const result = act(target(), folder.folder, reachOf(readDevice(), folder.machine, own));
	if (typeof result === "string") throw refusal(messages.message(result));
	if (result.kind === "open") {
		window.location.assign(result.text);
		return;
	}
	try {
		await navigator.clipboard.writeText(result.text);
	} catch {
		// Refused (plain HTTP, or a slow lookup): show the text to copy by hand.
		throw refusal(messages.message("copyByHand", result.text));
	}
}

function refusal(message: MessageData) {
	return invalid("args", "open-in: refused", { message });
}

/** How the Pi's own machine `machine` is reached on its local network. */
export function serverName(host: Host<PiRoamPrincipal>, machine: MachineId, context: Context): Promise<ServerName> {
	// The server reads the params' workspace as an id, which `PI_WORKSPACE` only stands for.
	return held(
		host,
		Workspace,
		{ workspace: PI_WORKSPACE },
		(pi) => {
			const params = { workspace: pi.info.value.workspace, machine };
			return held(host, ServerSsh, params, (ref) => ref.get({}, context), context);
		},
		context,
	);
}

async function locationOf(host: Host<PiRoamPrincipal>, row: RailRow, context: Context): Promise<Location | undefined> {
	const { workspace } = row;
	if (row.kind === "workspace" && row.workspaceKind === SessionWorkspace.name) {
		const thing = await nearest(host, workspace, AgentKind.name, context);
		if (thing === undefined) return undefined;
		return held(host, AgentKind.contract, { workspace, thing }, (ref) => ref.location.value ?? undefined, context);
	}
	const thing = await nearest(host, workspace, SessionDefaultsKind.name, context);
	if (thing === undefined) return undefined;
	const choice = await held(
		host,
		SessionDefaultsKind.contract,
		{ workspace, thing },
		(ref) => withTicks(ref, "read")?.defaults.value.location,
		context,
	);
	return choice?.kind === "folder" ? choice.location : undefined;
}

/** The nearest thing of `kind` at `workspace` the person is let in on. */
function nearest(
	host: Host<PiRoamPrincipal>,
	workspace: WorkspaceId,
	kind: KindName,
	context: Context,
): Promise<ThingId | undefined> {
	return held(
		host,
		ThingsList,
		{ workspace, kind, from: "" },
		async (ref) => {
			const listed = await ref.list.watch(context);
			const row = listed.value.rows.findLast((found) => !found.hidden);
			await listed.stop();
			return row?.letIn === true ? row.thing : undefined;
		},
		context,
	);
}

/** What `read` makes of `Type` with `params`, held for the call. */
async function held<C extends Contract, T>(
	host: Host<PiRoamPrincipal>,
	Type: C,
	params: ParamsOf<C>,
	read: (ref: Reference<C>) => T | Promise<T>,
	context: Context,
): Promise<T> {
	const ref = await host.get(Type, params, context);
	try {
		return await read(ref);
	} finally {
		ref.release();
	}
}
