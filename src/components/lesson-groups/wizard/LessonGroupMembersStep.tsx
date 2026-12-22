import { LuTriangleAlert } from 'react-icons/lu';
import {
	formatIndicativeLessonRevenue,
	formatLessonGroupMemberCount,
	getLessonGroupMembersPlaceholder,
} from '@/components/lesson-groups/wizard/lessonGroupMembersStepHelpers';
import type { LessonGroupWizardState } from '@/components/lesson-groups/wizard/useLessonGroupWizard';
import { Label } from '@/components/ui/label';
import { UserSelectMultiple } from '@/components/ui/user-select';

interface LessonGroupMembersStepProps {
	wizard: LessonGroupWizardState;
}

function MembersCountNote({
	memberCount,
	maxParticipants,
	priceYouthCents,
}: {
	memberCount: number;
	maxParticipants: number;
	priceYouthCents: number;
}) {
	const memberCountLabel = formatLessonGroupMemberCount(memberCount, maxParticipants);
	const indicativeRevenue = formatIndicativeLessonRevenue(memberCount, priceYouthCents);
	return (
		<p className="mt-2 text-xs text-muted-foreground">
			{memberCountLabel}
			{indicativeRevenue ? <> · indicatieve jeugdomzet: € {indicativeRevenue}</> : null}
		</p>
	);
}

function MembersEmptyHint({ requiresSeat, memberCount }: { requiresSeat: boolean; memberCount: number }) {
	if (memberCount > 0) return null;
	if (requiresSeat) {
		return (
			<p className="mt-2 flex items-center gap-1 text-xs text-amber-600">
				<LuTriangleAlert className="h-3 w-3" />
				Deze klas sluit als er niemand is geplaatst. Voeg minstens één leerling toe.
			</p>
		);
	}
	return (
		<p className="mt-2 flex items-center gap-1 text-xs text-amber-600">
			<LuTriangleAlert className="h-3 w-3" />
			Je kunt later nog leerlingen toevoegen. De klas blijft in vorming tot het minimum is bereikt.
		</p>
	);
}

function membersMaxParticipants(wizard: LessonGroupWizardState): number {
	if (!wizard.selectedOffering) return 1;
	return wizard.selectedOffering.max_participants;
}

function membersRequireSeat(wizard: LessonGroupWizardState): boolean {
	if (wizard.isEditMode) return false;
	return wizard.selectedOffering?.empty_class_policy === 'close';
}

export function LessonGroupMembersStep({ wizard }: LessonGroupMembersStepProps) {
	const { form, formUpdaters } = wizard;
	const maxParticipants = membersMaxParticipants(wizard);
	const requiresSeat = membersRequireSeat(wizard);

	return (
		<div className="space-y-4 py-2">
			<div>
				<Label>Leerlingen</Label>
				<UserSelectMultiple
					value={form.memberIds}
					onChange={(users) => formUpdaters.setMemberIds(users.map((u) => u.user_id))}
					filter="students"
					max={maxParticipants}
					placeholder={getLessonGroupMembersPlaceholder(maxParticipants)}
				/>
				<MembersCountNote
					memberCount={form.memberIds.length}
					maxParticipants={maxParticipants}
					priceYouthCents={form.priceYouthCents}
				/>
				<MembersEmptyHint requiresSeat={requiresSeat} memberCount={form.memberIds.length} />
			</div>
		</div>
	);
}
