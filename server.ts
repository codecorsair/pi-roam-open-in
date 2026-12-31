// Open in on the server: the user, network address and Tailscale name of the Pi's own machine.

import { execFile } from "node:child_process";
import { createSocket } from "node:dgram";
import { userInfo } from "node:os";
import { type Admission, allow, constant, defineFacet, deny } from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal } from "@earendil-works/pi-roam/v1/server";
import { placeAccess } from "@earendil-works/pi-roam/v1/server/files";
import { ServerSsh } from "./contract.ts";
import { tailnetName } from "./targets.ts";

// Setup stays synchronous: a `serve` after an `await` throws and takes the whole server down.
export default defineFacet((host) => {
	const get = async () => {
		const [address, tailscale] = await Promise.all([lanAddress(), tailscaleName()]);
		return { user: userInfo().username, host: address, tailscale };
	};
	host.serve(ServerSsh, () => ({ get }), {
		admit: (params, principal, own) => {
			const caller = callerOfPrincipal(principal);
			if (caller.kind !== "person") return constant(NOT_A_PERSON);
			return own.derive([placeAccess(params, caller, own)], ([access]) =>
				access.kind === "none" ? deny(access.denial.text, access.denial.message) : allow({ access: access.kind }),
			);
		},
	});
});

const NOT_A_PERSON: Admission<never> = deny("open-in: for people");

/**
 * The address this machine uses for its default route, so not a container's or a virtual machine bridge's; `""` without
 * one. Connecting a UDP socket picks the route and sends nothing.
 */
function lanAddress(): Promise<string> {
	return new Promise((resolve) => {
		const socket = createSocket("udp4");
		const done = (address: string) => {
			socket.close();
			resolve(address);
		};
		socket.once("error", () => done(""));
		socket.connect(53, "192.0.2.1", (error?: Error) => done(error ? "" : socket.address().address));
	});
}

/** The machine's Tailscale name; `""` without a running Tailscale whose command is on the PATH. */
function tailscaleName(): Promise<string> {
	return new Promise((resolve) => {
		execFile("tailscale", ["status", "--json"], { timeout: 3000, maxBuffer: 8_000_000 }, (error, stdout) =>
			resolve(error ? "" : tailnetName(stdout)),
		);
	});
}
