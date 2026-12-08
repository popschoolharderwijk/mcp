import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as React from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { cn } from '@/lib/utils';

const OVERFLOW_TOLERANCE_PX = 2;
const FADE_SCROLL_PADDING_PX = 32;

interface TabScrollState {
	isOverflowing: boolean;
	canScrollStart: boolean;
	canScrollEnd: boolean;
}

const INITIAL_SCROLL_STATE: TabScrollState = {
	isOverflowing: false,
	canScrollStart: false,
	canScrollEnd: false,
};

function measureTabOverflow(listEl: HTMLElement): TabScrollState {
	const isOverflowing = listEl.scrollWidth - listEl.clientWidth > OVERFLOW_TOLERANCE_PX;
	if (!isOverflowing) return INITIAL_SCROLL_STATE;
	return {
		isOverflowing: true,
		canScrollStart: listEl.scrollLeft > OVERFLOW_TOLERANCE_PX,
		canScrollEnd: listEl.scrollLeft + listEl.clientWidth < listEl.scrollWidth - OVERFLOW_TOLERANCE_PX,
	};
}

function getPreferredScrollBehavior(): ScrollBehavior {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'auto';
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function scrollActiveTabIntoView(listEl: HTMLElement, behavior: ScrollBehavior) {
	const activeTab = listEl.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
	if (!activeTab) return;
	const tabStart = activeTab.offsetLeft;
	const tabEnd = tabStart + activeTab.offsetWidth;
	const viewStart = listEl.scrollLeft;
	const viewEnd = viewStart + listEl.clientWidth;

	if (tabStart < viewStart + FADE_SCROLL_PADDING_PX) {
		listEl.scrollTo({ left: Math.max(0, tabStart - FADE_SCROLL_PADDING_PX), behavior });
		return;
	}
	if (tabEnd > viewEnd - FADE_SCROLL_PADDING_PX) {
		listEl.scrollTo({
			left: Math.min(tabStart, tabEnd + FADE_SCROLL_PADDING_PX - listEl.clientWidth),
			behavior,
		});
	}
}

function observeEdgeFadeFallback(listEl: HTMLElement): () => void {
	const supportsScrollTimeline =
		typeof CSS !== 'undefined' &&
		typeof CSS.supports === 'function' &&
		CSS.supports('animation-timeline', 'scroll()');
	if (supportsScrollTimeline || typeof IntersectionObserver === 'undefined') {
		return () => {};
	}
	const first = listEl.firstElementChild;
	const last = listEl.lastElementChild;
	if (!first || !last) return () => {};

	const observer = new IntersectionObserver(
		(entries) => {
			for (const { target, intersectionRatio } of entries) {
				if (target === first) listEl.classList.toggle('more-start', intersectionRatio < 1);
				if (target === last) listEl.classList.toggle('more-end', intersectionRatio < 1);
			}
		},
		{ root: listEl, threshold: 1, rootMargin: '1px' },
	);
	observer.observe(first);
	observer.observe(last);
	return () => observer.disconnect();
}

function useTabListScroll(listRef: React.RefObject<HTMLDivElement | null>) {
	const [scrollState, setScrollState] = React.useState<TabScrollState>(INITIAL_SCROLL_STATE);

	const updateOverflow = React.useCallback(() => {
		const listEl = listRef.current;
		if (!listEl) return;
		const next = measureTabOverflow(listEl);
		setScrollState((prev) =>
			prev.isOverflowing === next.isOverflowing &&
			prev.canScrollStart === next.canScrollStart &&
			prev.canScrollEnd === next.canScrollEnd
				? prev
				: next,
		);
	}, [listRef]);

	React.useEffect(() => {
		const listEl = listRef.current;
		if (!listEl) return;

		updateOverflow();
		scrollActiveTabIntoView(listEl, 'auto');
		let disconnectEdgeFade = observeEdgeFadeFallback(listEl);

		const onScroll = () => updateOverflow();
		listEl.addEventListener('scroll', onScroll, { passive: true });

		const resizeObserver =
			typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => updateOverflow()) : null;
		resizeObserver?.observe(listEl);

		const mutationObserver =
			typeof MutationObserver !== 'undefined'
				? new MutationObserver((mutations) => {
						const hasChildChange = mutations.some((m) => m.type === 'childList');
						if (hasChildChange) {
							updateOverflow();
							disconnectEdgeFade();
							disconnectEdgeFade = observeEdgeFadeFallback(listEl);
						}
						if (mutations.some((m) => m.type === 'attributes')) {
							scrollActiveTabIntoView(listEl, getPreferredScrollBehavior());
						}
					})
				: null;
		mutationObserver?.observe(listEl, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['aria-selected'],
		});

		return () => {
			listEl.removeEventListener('scroll', onScroll);
			resizeObserver?.disconnect();
			mutationObserver?.disconnect();
			disconnectEdgeFade();
		};
	}, [listRef, updateOverflow]);

	const scrollByStep = React.useCallback(
		(direction: -1 | 1) => {
			const listEl = listRef.current;
			if (!listEl) return;
			const step = Math.max(160, Math.round(listEl.clientWidth * 0.6));
			listEl.scrollBy({ left: direction * step, behavior: getPreferredScrollBehavior() });
		},
		[listRef],
	);

	return { scrollState, scrollByStep };
}

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
	React.ElementRef<typeof TabsPrimitive.List>,
	React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => {
	const innerRef = React.useRef<HTMLDivElement | null>(null);
	const { scrollState, scrollByStep } = useTabListScroll(innerRef);

	const setMergedRef = React.useCallback(
		(node: HTMLDivElement | null) => {
			innerRef.current = node;
			if (typeof ref === 'function') {
				ref(node);
			} else if (ref) {
				ref.current = node;
			}
		},
		[ref],
	);

	return (
		<div className="inline-flex max-w-full min-w-0 items-center rounded-md bg-muted text-muted-foreground">
			{scrollState.isOverflowing ? (
				<button
					type="button"
					disabled={!scrollState.canScrollStart}
					onClick={() => scrollByStep(-1)}
					aria-label="Vorige tabbladen"
					className="ml-1 inline-flex h-8 w-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35"
				>
					<LuChevronLeft className="h-4 w-4" aria-hidden="true" />
				</button>
			) : null}
			<TabsPrimitive.List
				ref={setMergedRef}
				className={cn(
					'tabs-scroller relative inline-flex h-10 min-w-0 flex-1 items-center justify-start p-1',
					className,
				)}
				{...props}
			/>
			{scrollState.isOverflowing ? (
				<button
					type="button"
					disabled={!scrollState.canScrollEnd}
					onClick={() => scrollByStep(1)}
					aria-label="Volgende tabbladen"
					className="mr-1 inline-flex h-8 w-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35"
				>
					<LuChevronRight className="h-4 w-4" aria-hidden="true" />
				</button>
			) : null}
		</div>
	);
});
TabsList.displayName = TabsPrimitive.List.displayName;

type TabsTriggerProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & {
	/** Destructive tone for danger-zone tabs (Account). Color reinforces the label; selection still uses shape (active fill + shadow). */
	tone?: 'default' | 'destructive';
};

const TABS_TRIGGER_TONE_CLASS: Record<NonNullable<TabsTriggerProps['tone']>, string> = {
	default: '',
	destructive:
		'text-destructive-on-surface hover:bg-destructive-muted data-[state=active]:bg-destructive-muted data-[state=active]:text-destructive-on-surface',
};

const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, TabsTriggerProps>(
	({ className, tone = 'default', ...props }, ref) => (
		<TabsPrimitive.Trigger
			ref={ref}
			className={cn(
				'inline-flex shrink-0 snap-start items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
				TABS_TRIGGER_TONE_CLASS[tone],
				className,
			)}
			{...props}
		/>
	),
);
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
	React.ElementRef<typeof TabsPrimitive.Content>,
	React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
	<TabsPrimitive.Content
		ref={ref}
		// `!hidden` beats panel `flex` when forceMount keeps inactive content in the DOM.
		className={cn('mt-2 focus-visible:outline-none data-[state=inactive]:!hidden', className)}
		{...props}
	/>
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsContent, TabsList, TabsTrigger };
