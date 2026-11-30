import type { ReactNode } from 'react';

/** Readable content caps for page shells and tab panels (not empty grid tracks). */
export type PageContentWidth = 'full' | '1/2' | '3/4';

const WIDTH_CLASS: Record<Exclude<PageContentWidth, 'full'>, string> = {
	'1/2': 'min-w-0 w-full max-w-3xl',
	'3/4': 'min-w-0 w-full max-w-5xl',
};

/** Constrain content to a readable max width; shrinks with the container below that. */
export function wrapPageContentWidth(width: PageContentWidth, children: ReactNode): ReactNode {
	if (width === 'full') return children;
	return <div className={WIDTH_CLASS[width]}>{children}</div>;
}
