// What the server tells the page: how its own machine is reached by SSH.

import { method, obj, oneOf, Server, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { openInPlugin } from "./plugin.ts";

/**
 * The user Pi runs as, its machine's address on the local network and its Tailscale name (`""`: none found), for a
 * person with access to `machine` (the Pi's own) at `workspace`.
 */
export const ServerSsh = openInPlugin.remote("server-ssh", {
	version: 2,
	params: { workspace: WorkspaceId, machine: MachineId },
	hostAddress: () => Server(),
	admission: obj({ access: oneOf("use", "read") }),
	state: {},
	methods: { get: method(obj({}), obj({ user: str(), host: str(), tailscale: str() })) },
});
