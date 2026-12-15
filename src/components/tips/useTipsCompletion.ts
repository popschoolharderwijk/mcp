import { type Dispatch, type MutableRefObject, type SetStateAction, useEffect } from 'react';
import { flushSync } from 'react-dom';
import type { AgendaFullscreenKeyEvent } from '@/lib/agenda/agendaFullscreenKeyboard';
import { keyboardTargetFromEventTarget, shouldOpenCommandPaletteOnHotkey } from '@/lib/keyboard/keyboardHelpers';
import { resolveTipIdFromCompleteOn, resolveTipIdFromTargetClick } from '@/lib/tips/tipCompleteHelpers';
import { resolveAgendaTipCompleteOnFromKey } from '@/lib/tips/tipKeyboardCompleteHelpers';
import { TIPS_REGISTRY } from '@/lib/tips/tipsRegistry';
import type { TipDefinition } from '@/types/tips';

function resolveTipIdFromKeyEvent(pathname: string, keyEvent: AgendaFullscreenKeyEvent): string | null {
	if (shouldOpenCommandPaletteOnHotkey(keyEvent)) {
		return resolveTipIdFromCompleteOn(TIPS_REGISTRY, 'command-search-hotkey');
	}
	const agendaMode = resolveAgendaTipCompleteOnFromKey(pathname, keyEvent);
	if (!agendaMode) return null;
	return resolveTipIdFromCompleteOn(TIPS_REGISTRY, agendaMode);
}

function tipIdFromEventTarget(target: EventTarget | null): string | null {
	const el = target instanceof Element ? target.closest('[data-tip-target]') : null;
	return resolveTipIdFromTargetClick(
		TIPS_REGISTRY,
		el instanceof HTMLElement ? el.getAttribute('data-tip-target') : null,
	);
}

export function useTipsCompletion(params: {
	userId: string | null;
	progressLoaded: boolean;
	pathname: string;
	activeTipRef: MutableRefObject<TipDefinition | null>;
	recordAction: (tipId: string) => Promise<void>;
	setActiveTip: Dispatch<SetStateAction<TipDefinition | null>>;
	setActiveTipImmediate: Dispatch<SetStateAction<boolean>>;
}): void {
	const { userId, progressLoaded, pathname, activeTipRef, recordAction, setActiveTip, setActiveTipImmediate } =
		params;

	useEffect(() => {
		if (!userId || !progressLoaded) return;

		const markAction = (tipId: string) => {
			if (activeTipRef.current?.id === tipId) {
				// Unmount spotlight before menus/popovers open (they sit below tip z-index).
				flushSync(() => {
					setActiveTip(null);
					setActiveTipImmediate(false);
				});
			}
			void recordAction(tipId);
		};

		const onKeyDown = (event: KeyboardEvent) => {
			const tipId = resolveTipIdFromKeyEvent(pathname, {
				key: event.key,
				ctrlKey: event.ctrlKey,
				metaKey: event.metaKey,
				altKey: event.altKey,
				target: keyboardTargetFromEventTarget(event.target),
			});
			if (tipId) markAction(tipId);
		};

		// pointerdown (capture) runs before Radix opens dropdowns on the same gesture.
		const onPointerDown = (event: PointerEvent) => {
			const tipId = tipIdFromEventTarget(event.target);
			if (tipId) markAction(tipId);
		};

		// click still needed for keyboard activation (Enter/Space → click, no pointerdown).
		const onClick = (event: MouseEvent) => {
			const tipId = tipIdFromEventTarget(event.target);
			if (tipId) markAction(tipId);
		};

		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('pointerdown', onPointerDown, true);
		document.addEventListener('click', onClick, true);
		return () => {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('pointerdown', onPointerDown, true);
			document.removeEventListener('click', onClick, true);
		};
	}, [userId, progressLoaded, recordAction, pathname, activeTipRef, setActiveTip, setActiveTipImmediate]);
}
