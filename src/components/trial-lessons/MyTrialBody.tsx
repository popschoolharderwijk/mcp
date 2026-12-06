import { MyTrialCard } from '@/components/trial-lessons/MyTrialCard';
import type { MyTrialRow } from '@/hooks/useMyTrialPage';
import type { MyTrialContentState, TrialDecision } from '@/lib/trial-lessons/myTrialHelpers';

function shouldRenderMyTrialCard(
	contentState: MyTrialContentState,
	latest: MyTrialRow | undefined,
): latest is MyTrialRow {
	return contentState === 'content' && latest !== undefined;
}

interface MyTrialBodyProps {
	contentState: MyTrialContentState;
	latest: MyTrialRow | undefined;
	busyId: string | null;
	onDecide: (trialId: string, decision: TrialDecision) => void;
	onCancel: (trialId: string) => Promise<void>;
}

function MyTrialLoadingMessage() {
	return <p className="text-sm text-muted-foreground">Laden…</p>;
}

function MyTrialEmptyMessage() {
	return (
		<p className="text-sm text-muted-foreground">
			Je hebt momenteel geen proefles ingepland. Neem contact op met de school als je een proefles wilt doen.
		</p>
	);
}

export function MyTrialBody({ contentState, latest, busyId, onDecide, onCancel }: MyTrialBodyProps) {
	return (
		<div className="max-w-xl">
			{contentState === 'loading' && <MyTrialLoadingMessage />}
			{contentState === 'empty' && <MyTrialEmptyMessage />}
			{shouldRenderMyTrialCard(contentState, latest) && (
				<MyTrialCard trial={latest} busyId={busyId} onDecide={onDecide} onCancel={onCancel} />
			)}
		</div>
	);
}
