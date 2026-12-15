import { type ComponentPropsWithoutRef, createContext, type ReactNode, useContext, useEffect, useRef } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { type PageContentWidth, wrapPageContentWidth } from '@/lib/layout/pageContentWidthHelpers';
import { cn } from '@/lib/utils';

export interface PageTabItem<T extends string> {
	value: T;
	label: ReactNode;
	/** Destructive tone for danger-zone tabs (e.g. Account). */
	tone?: 'default' | 'destructive';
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
	/**
	 * Mount each panel on first visit, then keep it mounted while inactive
	 * (form state, agenda week/scroll survive tab switches).
	 */
	keepAlive?: boolean;
}

const PageTabsKeepAliveContext = createContext(false);
const PageTabsValueContext = createContext<string | null>(null);

/** URL-synced tab shell shared by detail pages and Beheer Instellingen. */
export function PageTabs<T extends string>({
	value,
	onValueChange,
	isTabId,
	items,
	children,
	className = 'space-y-4',
	actions,
	width = 'full',
	keepAlive = false,
}: PageTabsProps<T>) {
	// Kept-alive inactive panels use `display:none`; nudge layout-sensitive children (e.g. RBC) after show.
	useEffect(() => {
		if (!keepAlive || value == null) return;
		const frame = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
		return () => cancelAnimationFrame(frame);
	}, [keepAlive, value]);

	const showTabList = items.length > 1;
	const showHeader = showTabList || actions != null;

	const tabs = (
		<PageTabsKeepAliveContext.Provider value={keepAlive}>
			<PageTabsValueContext.Provider value={value}>
				<Tabs
					value={value}
					onValueChange={(next) => {
						if (isTabId(next)) onValueChange(next);
					}}
					className={className}
				>
					{showHeader ? (
						<div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
							{showTabList ? (
								<TabsList>
									{items.map((item) => (
										<TabsTrigger key={item.value} value={item.value} tone={item.tone}>
											{item.label}
										</TabsTrigger>
									))}
								</TabsList>
							) : null}
							{actions != null ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
						</div>
					) : null}
					{children}
				</Tabs>
			</PageTabsValueContext.Provider>
		</PageTabsKeepAliveContext.Provider>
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

export function PageTabsContent({
	panelWidth = 'full',
	className,
	children,
	value,
	forceMount,
	...props
}: PageTabsContentProps) {
	const keepAlive = useContext(PageTabsKeepAliveContext);
	const activeValue = useContext(PageTabsValueContext);
	const seenRef = useRef(activeValue === value);
	if (activeValue === value) seenRef.current = true;

	if (keepAlive && !seenRef.current) return null;

	return (
		<TabsContent value={value} forceMount={keepAlive || forceMount} className={cn(className)} {...props}>
			{wrapPageContentWidth(panelWidth, children)}
		</TabsContent>
	);
}
