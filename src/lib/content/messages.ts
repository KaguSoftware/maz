import type { ContentLocale, ProjectRow, TextRow } from "./types";

export type Messages = { [key: string]: string | Messages | Array<string | Messages> };

const isIndex = (key: string) => /^(0|[1-9]\d*)$/.test(key);

/**
 * Flat dotted keys → nested messages for next-intl. Objects whose keys are exactly
 * 0..n-1 become arrays, so lists such as legal sections come back as they were written.
 */
export function unflatten(entries: Array<[string, string]>): Messages {
	const root: Record<string, unknown> = {};
	for (const [key, value] of entries) {
		const parts = key.split(".");
		let node = root;
		for (let i = 0; i < parts.length - 1; i++) {
			const part = parts[i];
			const next = node[part];
			if (next === undefined || typeof next !== "object" || next === null) node[part] = {};
			node = node[part] as Record<string, unknown>;
		}
		node[parts[parts.length - 1]] = value;
	}
	return toArrays(root) as Messages;
}

function toArrays(node: unknown): unknown {
	if (node === null || typeof node !== "object") return node;
	const obj = node as Record<string, unknown>;
	const keys = Object.keys(obj);
	for (const k of keys) obj[k] = toArrays(obj[k]);
	if (keys.length > 0 && keys.every(isIndex)) {
		const sorted = keys.map(Number).sort((a, b) => a - b);
		if (sorted.every((n, i) => n === i)) return sorted.map((n) => obj[String(n)]);
	}
	return obj;
}

/** Nested messages → flat dotted keys. Array items become numeric segments. */
export function flatten(obj: unknown, prefix = "", out: Record<string, string> = {}): Record<string, string> {
	if (obj === null || typeof obj !== "object") {
		if (prefix) out[prefix] = String(obj ?? "");
		return out;
	}
	for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
		flatten(v, prefix ? `${prefix}.${k}` : k, out);
	}
	return out;
}

/** All messages for one locale: the site text plus each project's text under projects.items.<id>. */
export function buildMessages(locale: ContentLocale, text: TextRow[], projects: ProjectRow[]): Messages {
	const entries: Array<[string, string]> = text.map((row) => [row.key, row[locale] ?? ""]);
	for (const p of projects) {
		const base = `projects.items.${p.id}`;
		entries.push(
			[`${base}.name`, p[`name_${locale}`]],
			[`${base}.scope`, p[`scope_${locale}`]],
			[`${base}.details`, p[`details_${locale}`]],
			[`${base}.coverAlt`, p[`cover_alt_${locale}`]],
		);
	}
	return unflatten(entries);
}
