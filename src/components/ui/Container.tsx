import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "@/src/lib/cn";

type ContainerProps<T extends ElementType> = {
	as?: T;
	/** Adds the section rhythm (padding-block). */
	section?: boolean;
	className?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className">;

/** Page container: 1440px max, fluid gutter, safe areas. */
export function Container<T extends ElementType = "div">({
	as,
	section = false,
	className,
	...rest
}: ContainerProps<T>) {
	const Tag: ElementType = as ?? "div";
	return <Tag className={cn("wrap", section && "section-y", className)} {...rest} />;
}
