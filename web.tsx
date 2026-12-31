// Open in on the page: the sidebar menu's items and the person's settings section.

import { defineFacet, type Host, type PiRoamPrincipal, Translations } from "@earendil-works/pi-roam/v1";
import { OpenInNewIcon, pageHold, useHost } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect } from "react";
import { openActions } from "./actions.ts";
import { messages } from "./messages.ts";
import { OpenInSettings } from "./settings.tsx";

export default defineFacet((_host, self) => {
	// A menu item's press gets no host of its own: one component mounted for the page's life hands it over.
	let host: Host<PiRoamPrincipal> | undefined;
	pageHold(self, function OpenInHost() {
		const page = useHost();
		useEffect(() => {
			host = page as Host<PiRoamPrincipal>;
		}, [page]);
		return null;
	});
	const actions = openActions(() => host);
	self.contribute(CodingRailActions, actions);
	preferenceSection(self, {
		name: "open-in",
		title: messages.message("title"),
		icon: OpenInNewIcon,
		component: OpenInSettings,
	});
	self.contribute(Translations, messages.translations);
});
