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

export function LessonGroupMembersStep({ wizard }: LessonGroupMembersStepProps) {
	const { form, formUpdaters, selectedOffering } = wizard;
	const maxParticipants = selectedOffering?.max_participants ?? 1;
	const placeholder = getLessonGroupMembersPlaceholder(maxParticipants);
	const memberCountLabel = formatLessonGroupMemberCount(form.memberIds.length, maxParticipants);
	const indicativeRevenue = formatIndicativeLessonRevenue(form.memberIds.length, form.priceYouthCents);
	const requiresSeat = selectedOffering?.empty_class_policy === 'close' && !wizard.isEditMode;

	return (
		<div className="space-y-4 py-2">
			<div>
				<Label>Leerlingen</Label>
				<UserSelectMultiple
					value={form.memberIds}
					onChange={(users) => formUpdaters.setMemberIds(users.map((u) => u.user_id))}
					filter="students"
					max={maxParticipants}
					placeholder={placeholder}
				/>
				<p className="mt-2 text-xs text-muted-foreground">
					{memberCountLabel}
					{indicativeRevenue ? <> · indicatieve jeugdomzet: € {indicativeRevenue}</> : null}
				</p>
				{requiresSeat && form.memberIds.length === 0 ? (
					<p className="mt-2 flex items-center gap-1 text-xs text-amber-600">
						<LuTriangleAlert className="h-3 w-3" />
						Deze klas sluit als er niemand is geplaatst. Voeg minstens één leerling toe.
					</p>
				) : null}
				{!requiresSeat && form.memberIds.length === 0 ? (
					<p className="mt-2 flex items-center gap-1 text-xs text-amber-600">
						<LuTriangleAlert className="h-3 w-3" />
						Je kunt later nog leerlingen toevoegen. De klas blijft in vorming tot het minimum is bereikt.
					</p>
				) : null}
			</div>
		</div>
	);
}
