import { useEffect, useState } from 'react';
import { AgreementDetailAvatarBadge, agreementDetailHeaderTitle } from '@/components/agreements/AgreementDetailHeader';
import { AgreementOverviewPanel } from '@/components/agreements/AgreementOverviewPanel';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogActionFooter } from '@/components/ui/dialog-action-footer';
import { PageSkeleton, SectionSkeleton } from '@/components/ui/page-skeleton';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { type AgreementLoadResult, loadAgreementDetail } from '@/pages/agreementWizardLoaders';

/** Content-sized shell; scrolls only when the overview exceeds the viewport. */
const AGREEMENT_DETAIL_DIALOG_SHELL_CLASS =
	'flex max-h-[min(90dvh,44rem)] w-full max-w-xl flex-col gap-4 overflow-hidden';

interface AgreementDetailDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	agreementId: string;
}

type AgreementDetailDialogState =
	| { status: 'loading' }
	| { status: 'error' }
	| { status: 'ready'; result: AgreementLoadResult };

function useAgreementDetailDialogState(open: boolean, agreementId: string) {
	const [state, setState] = useState<AgreementDetailDialogState>({ status: 'loading' });

	useEffect(() => {
		if (!open) return;
		let cancelled = false;
		setState({ status: 'loading' });
		void loadAgreementDetail(agreementId).then((result) => {
			if (cancelled) return;
			if (!result) {
				setState({ status: 'error' });
				return;
			}
			setState({ status: 'ready', result });
		});
		return () => {
			cancelled = true;
		};
	}, [open, agreementId]);

	return state;
}

function AgreementDetailDialogBody({ state }: { state: AgreementDetailDialogState }) {
	if (state.status === 'loading') return <SectionSkeleton />;
	if (state.status === 'error') {
		return <p className="text-sm text-muted-foreground py-4">Overeenkomst kon niet worden geladen.</p>;
	}
	const { agreement, roomName, agendaFocus } = state.result;
	return (
		<div className="min-h-0 overflow-y-auto overscroll-contain">
			<AgreementOverviewPanel
				agreement={agreement}
				roomName={roomName}
				agendaFocus={agendaFocus}
				isPrivileged={false}
				onAgreementUpdated={() => undefined}
			/>
		</div>
	);
}

export function AgreementDetailDialog({ open, onOpenChange, agreementId }: AgreementDetailDialogProps) {
	const state = useAgreementDetailDialogState(open, agreementId);
	const title = state.status === 'ready' ? agreementDetailHeaderTitle(state.result.agreement) : 'Overeenkomst';

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className={AGREEMENT_DETAIL_DIALOG_SHELL_CLASS}>
				<DialogHeader className="shrink-0">
					<DialogTitle className="sr-only">{title}</DialogTitle>
					<DialogDescription className="sr-only">
						Alleen-lezen overzicht van deze overeenkomst.
					</DialogDescription>
					{state.status === 'ready' ? (
						<div aria-hidden="true">
							<UserPageHeader
								profile={state.result.agreement.student}
								title={title}
								avatarBadge={
									<AgreementDetailAvatarBadge lessonType={state.result.agreement.lesson_type} />
								}
							/>
						</div>
					) : (
						<div aria-hidden="true">
							<PageSkeleton variant="header-only" />
						</div>
					)}
				</DialogHeader>
				<AgreementDetailDialogBody state={state} />
				<DialogActionFooter
					className="shrink-0 bg-background"
					actions={[]}
					onClose={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}
