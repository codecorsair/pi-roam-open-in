// What this device chose, kept in its browser: what it opens folders in and how it reaches each machine. A device's
// own, never the account's: two computers of one person differ in both.

import { useSyncExternalStore } from "react";
import { type Custom, defaultHost, type Reach } from "./targets.ts";

export type DeviceSettings = {
	readonly targets: readonly string[];
	readonly machines: Readonly<Record<string, Reach>>;
	readonly custom: readonly Custom[];
};

export const CUSTOM_SLOTS = 3;
export const NO_CUSTOM: Custom = { name: "", local: "", remote: "" };

const KEY = "jbcode.open-in";
const EMPTY: DeviceSettings = { targets: [], machines: {}, custom: [] };
const listeners = new Set<() => void>();
let cache: { readonly raw: string | null; readonly value: DeviceSettings } = { raw: null, value: EMPTY };

export function readDevice(): DeviceSettings {
	const raw = localStorage.getItem(KEY);
	if (raw !== cache.raw) cache = { raw, value: parse(raw) };
	return cache.value;
}

export function writeDevice(next: DeviceSettings): void {
	localStorage.setItem(KEY, JSON.stringify(next));
	for (const listener of listeners) listener();
}

export function useDevice(): DeviceSettings {
	return useSyncExternalStore((listener) => {
		listeners.add(listener);
		window.addEventListener("storage", listener);
		return () => {
			listeners.delete(listener);
			window.removeEventListener("storage", listener);
		};
	}, readDevice);
}

/** How the Pi's own machine is reached (`ServerSsh`; `""`: unknown). */
export type ServerName = { readonly user: string; readonly host: string; readonly tailscale: string };

/**
 * The device's reach of a machine: what it set (`set`), each name left empty filled, for the Pi's own machine
 * (`server`), from what the server says (`defaultHost`). That machine is this computer unless set where Pi is opened on `localhost`.
 */
export function reachOf(
	settings: DeviceSettings,
	machine: string,
	server: ServerName | undefined,
): Reach & { readonly set: Reach } {
	const saved = settings.machines[machine];
	const set: Reach = {
		local: saved?.local ?? (server !== undefined && ["localhost", "127.0.0.1"].includes(location.hostname)),
		user: saved?.user ?? "",
		host: saved?.host ?? "",
	};
	return {
		...set,
		user: set.user || (server?.user ?? ""),
		host: set.host || (server ? defaultHost(location.hostname, server) : ""),
		set,
	};
}

function parse(raw: string | null): DeviceSettings {
	if (raw === null) return EMPTY;
	try {
		return { ...EMPTY, ...(JSON.parse(raw) as Partial<DeviceSettings>) };
	} catch {
		return EMPTY;
	}
}
