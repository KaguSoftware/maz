export interface TradeStoryPhoto {
	/** The project this photo belongs to. */
	href: string;
	/** Project name. */
	caption: string;
	image: { src: string; width: number; height: number; alt: string };
}

export interface TradeStoryTrade {
	key: string;
	/** Hex colour, shared by the page and the 3D model. */
	color: string;
	name: string;
	line: string;
	/** "01 / 05" */
	counter: string;
	/** "4 projects" */
	countLabel: string;
	/** The trade's filtered project list. */
	href: string;
	/** Two or three. */
	photos: TradeStoryPhoto[];
}

export interface TradeStoryLink {
	label: string;
	href: string;
}

export interface TradeStoryProps {
	dir: "ltr" | "rtl";
	/** Accessible name of the sequence. */
	label: string;
	intro: {
		kicker: string;
		/** The page's h1. "\n" starts a new line. */
		title: string;
		sub: string;
		primary: TradeStoryLink;
		secondary: TradeStoryLink;
	};
	/** The five trades, story order. */
	trades: TradeStoryTrade[];
	/**
	 * Development only: hold the scene at this exact step (0..5) and stop the
	 * idle drift, for deterministic screenshots. Scrolling no longer drives it.
	 */
	freeze?: number;
}
