import { revalidatePath, updateTag } from "next/cache";
import { CONTENT_TAG } from "@/src/lib/content/fetch";
import { ADMIN_TAG } from "@/src/lib/admin/cache";

/**
 * After any successful website write: expires the public content cache and the admin read
 * cache (both read the site_* tables), so the site and the panel show the change at once.
 * updateTag also re-renders the current admin page in the action's response.
 */
export function afterSave(): void {
	updateTag(CONTENT_TAG);
	updateTag(ADMIN_TAG);
	revalidatePath("/", "layout");
}

/** Throws the database error message so asAdmin turns it into a form error. */
export function check<T extends { error: { message: string } | null }>(result: T, what: string): T {
	if (result.error) throw new Error(`${what}: ${result.error.message}`);
	return result;
}
