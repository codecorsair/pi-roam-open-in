// The person's "Open in" settings section: the targets this device has, its own ones, and how it reaches each machine.

import {
	BACKGROUND_CONTEXT,
	type Host,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import {
	ActionRow,
	InputRow,
	RowHeading,
	RowList,
	RowNote,
	SwitchRow,
	useHost,
	useMessages,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { Fragment, useEffect, useState } from "react";
import { serverName } from "./actions.ts";
import { CUSTOM_SLOTS, NO_CUSTOM, reachOf, type ServerName, useDevice, writeDevice } from "./device.ts";
import { messages } from "./messages.ts";
import { type Custom, hasPassword, type Reach, sshAddress, sshName, TARGETS, testCommand } from "./targets.ts";

const INFO = ["info"] as const;

export function OpenInSettings() {
	const { t } = useMessages(messages);
	const device = useDevice();
	const root = useWorkspace(PI_WORKSPACE, INFO);
	const pi = root.kind === "ready" ? root.held.data.info.workspace : undefined;
	const set = (slot: number, change: Partial<Custom>) =>
		writeDevice({
			...device,
			custom: Array.from({ length: CUSTOM_SLOTS }, (_, at) => ({
				...NO_CUSTOM,
				...device.custom[at],
				...(at === slot ? change : {}),
			})),
		});
	return (
		<>
			{(["editors", "other"] as const).map((group) => (
				<Fragment key={group}>
					<RowHeading>{t(group)}</RowHeading>
					<RowList>
						{TARGETS.filter((target) => target.group === group).map((target) => (
							<SwitchRow
								key={target.id}
								checked={device.targets.includes(target.id)}
								data={{ "data-target": target.id }}
								label={target.name}
								onChange={(on) =>
									writeDevice({
										...device,
										targets: on
											? [...device.targets, target.id]
											: device.targets.filter((id) => id !== target.id),
									})
								}
							/>
						))}
					</RowList>
				</Fragment>
			))}
			{Array.from({ length: CUSTOM_SLOTS }, (_, slot) => {
				const own = device.custom[slot] ?? NO_CUSTOM;
				return (
					// biome-ignore lint/suspicious/noArrayIndexKey: the slots are fixed.
					<Fragment key={slot}>
						<RowHeading>{t("custom", slot + 1)}</RowHeading>
						<RowList>
							<InputRow label={t("name")} onChange={(name) => set(slot, { name })} value={own.name} />
							{own.name === "" ? null : (
								<>
									<InputRow
										label={t("localTemplate")}
										onChange={(local) => hasPassword(local) || set(slot, { local })}
										placeholder="myapp://open{path}"
										value={own.local}
									/>
									<InputRow
										label={t("remoteTemplate")}
										onChange={(remote) => hasPassword(remote) || set(slot, { remote })}
										placeholder="myapp://ssh/{host}{path}"
										value={own.remote}
									/>
								</>
							)}
						</RowList>
					</Fragment>
				);
			})}
			<RowNote>{t("customNote")}</RowNote>
			<RowHeading>{t("machines")}</RowHeading>
			{pi === undefined ? null : <Machines pi={pi} />}
			<RowNote>{t("note")}</RowNote>
		</>
	);
}

/** Each machine's reach, listed at the Pi (`pi`, its real id: the list takes no stand-in). */
function Machines({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const device = useDevice();
	const machines = useMachines(pi);
	const own = useThings(PI_WORKSPACE, { kind: ThisDevice });
	// This device's machine id is its thing's.
	const server = own.kind === "ready" ? (own.rows[0]?.thing as string as MachineId | undefined) : undefined;
	const host = useHost();
	const [ssh, setSsh] = useState<ServerName>();
	useEffect(() => {
		if (server === undefined) return;
		// Unknown (refused, unreachable): the fields show no default.
		serverName(host as Host<PiRoamPrincipal>, server, BACKGROUND_CONTEXT).then(setSsh, () => setSsh(undefined));
	}, [host, server]);
	const reach = (machine: string, next: Reach) =>
		writeDevice({ ...device, machines: { ...device.machines, [machine]: next } });
	if (machines.kind !== "ready") return null;
	return (
		<>
			{machines.rows.map(({ machine, name }) => {
				const at = reachOf(device, machine, machine === server ? ssh : undefined);
				const change = (next: Partial<Reach>) => reach(machine, { ...at.set, ...next });
				// What is no plain name is never saved: a password can't get into the settings.
				const typed = (field: "user" | "host", text: string) => {
					const found = sshName(text);
					if (found === undefined) return;
					if (field === "host") change(found);
					else if (found.user === undefined) change({ user: found.host });
					else change(found);
				};
				return (
					<RowList key={machine}>
						<SwitchRow checked={at.local} label={t("here", name)} onChange={(local) => change({ local })} />
						{at.local ? null : (
							<>
								<InputRow
									label={t("user", name)}
									onChange={(text) => typed("user", text)}
									placeholder={at.user || t("userDefault")}
									value={at.set.user}
								/>
								<InputRow
									label={t("host", name)}
									onChange={(text) => typed("host", text)}
									placeholder={at.host || "host"}
									value={at.set.host}
								/>
								{machine === server && ssh?.tailscale && at.host !== ssh.tailscale ? (
									<ActionRow
										data={{ "data-tailscale": "" }}
										label={t("useTailscale", ssh.tailscale)}
										onChoose={() => change({ host: ssh.tailscale })}
									/>
								) : null}
								<Test reach={at} />
							</>
						)}
					</RowList>
				);
			})}
		</>
	);
}

/** The command to try SSH with from this device (a browser can't): a row copying it, and the command itself. */
function Test({ reach }: { readonly reach: Reach }) {
	const { t } = useMessages(messages);
	const [copied, setCopied] = useState("");
	const ssh = sshAddress(reach);
	if (typeof ssh === "string") return <RowNote data={{ "data-ssh-test": "" }}>{t(ssh)}</RowNote>;
	const command = testCommand(ssh.address);
	// Refused or missing (plain HTTP): the command stays in view to copy by hand.
	const copy = () =>
		navigator.clipboard?.writeText(command).then(
			() => setCopied(command),
			() => setCopied(""),
		);
	return (
		<>
			<ActionRow data={{ "data-ssh-copy": "" }} label={t("test")} onChoose={copy} />
			<RowNote data={{ "data-ssh-test": "" }}>
				{copied === command ? t("testCopied", command) : t("testNote", command)}
			</RowNote>
		</>
	);
}
