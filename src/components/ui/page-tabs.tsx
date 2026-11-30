import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { type PageContentWidth, wrapPageContentWidth } from '@/lib/layout/pageContentWidthHelpers';
import { cn } from '@/lib/utils';

export interface PageTabItem<T extends string> {
	value: T;
	label: ReactNode;
}

interface PageTabsProps<T extends string> {
	value: T;
	onValueChange: (tab: T) => void;
	isTabId: (value: string) => value is T;
	items: readonly PageTabItem<T>[];
	children: ReactNode;
	className?: string;
	/** Optional controls on the same row as the tab list (right-aligned). */
	actions?: ReactNode;
	/**
	 * Content max-width token (`1/2` ≈ max-w-3xl, `3/4` ≈ max-w-5xl). Default `full`.
	 */
	width?: PageContentWidth;
}

/** URL-synced tab shell shared by detail pages and Beheer Instellingen. */
export function PageTabs<T extends string>({
	value,
	onValueChange,
	isTabId,
	items,
	children,
	className = 'space-y-2',
	actions,
	width = 'full',
}: PageTabsProps<T>) {
	const tabs = (
		<Tabs
			value={value}
			onValueChange={(next) => {
				if (isTabId(next)) onValueChange(next);
			}}
			className={className}
		>
			<div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
				<TabsList>
					{items.map((item) => (
						<TabsTrigger key={item.value} value={item.value}>
							{item.label}
						</TabsTrigger>
					))}
				</TabsList>
				{actions != null ? <div className="flex items-center gap-2">{actions}</div> : null}
			</div>
			{children}
		</Tabs>
	);

	return wrapPageContentWidth(width, tabs);
}

type PageTabsContentProps = ComponentPropsWithoutRef<typeof TabsContent> & {
	/**
	 * Content max-width within the tab shell (same tokens as PageShell `width`).
	 * Default `full`. Use when the tab shell stays full-bleed but the form should stay readable.
	 */
	panelWidth?: PageContentWidth;
};

export function PageTabsContent({ panelWidth = 'full', className, children, ...props }: PageTabsContentProps) {
	return (
		<TabsContent className={cn(className)} {...props}>
			{wrapPageContentWidth(panelWidth, children)}
		</TabsContent>
	);
}
