import { LuTriangleAlert } from 'react-icons/lu';
import { UserDisplay } from '@/components/ui/user-display';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { formatAgreementPeriodLabel } from '@/lib/agreements/agreementOverviewHelpers';
import { mapConfirmSelectedLessonTypeValues } from '@/lib/agreements/confirmStepSummaryRowsHelpers';
import { DAY_NAMES } from '@/lib/date/day-index';
import { agreementRoomDisplayLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import { frequencyLabels } from '@/lib/frequencies';
import { formatTime } from '@/lib/time/time-format';
import type { LessonFrequency, WizardLessonTypeInfo, WizardTeacherInfo } from '@/types/lesson-agreements';
import { ConfirmStepRow } from './ConfirmStepRow';
import { formatLessonPrice } from './confirmStepHelpers';

type AgreementTeacherProfile = {
	first_name: string | null;
	last_name: string | null;
	email: string | null;
	avatar_url: string | null;
};

type ConfirmTeacherSource = WizardTeacherInfo | AgreementTeacherProfile | null | undefined;

function teacherProfileFromWizard(teacher: ConfirmTeacherSource) {
	if (!teacher) return null;
	if ('firstName' in teacher) {
		return {
			user_id: teacher.userId,
			first_name: teacher.firstName,
			last_name: teacher.lastName,
			email: teacher.email,
			avatar_url: teacher.avatarUrl,
		};
	}
	return {
		first_name: teacher.first_name,
		last_name: teacher.last_name,
		email: teacher.email,
		avatar_url: teacher.avatar_url,
	};
}

function ConfirmLessonTypeRow({
	lessonTypeName,
	frequency,
}: {
	lessonTypeName: string | null | undefined;
	frequency: LessonFrequency | null | undefined;
}) {
	const frequencyLabel = frequency ? frequencyLabels[frequency] : null;
	return (
		<ConfirmStepRow label="Lestype" alwaysSame>
			<span>{lessonTypeName && frequencyLabel ? `${lessonTypeName} (${frequencyLabel})` : '-'}</span>
		</ConfirmStepRow>
	);
}

function ConfirmLessonFormRow({ lessonFormName }: { lessonFormName: string | null | undefined }) {
	return (
		<ConfirmStepRow label="Lesvorm" alwaysSame>
			<span>{lessonFormName ?? '-'}</span>
		</ConfirmStepRow>
	);
}

function ConfirmDurationRow({ minutes }: { minutes: number | null | undefined }) {
	return (
		<ConfirmStepRow label="Duur" alwaysSame>
			<span>{minutes != null ? `${minutes} min` : '-'}</span>
		</ConfirmStepRow>
	);
}

function formatCentsEuro(cents: number | null | undefined): string {
	if (cents == null) return '-';
	return `€ ${(cents / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ConfirmPriceRow({
	price,
	priceYouthCents,
	priceAdultCents,
}: {
	price: number | null | undefined;
	priceYouthCents: number | null | undefined;
	priceAdultCents: number | null | undefined;
}) {
	return (
		<ConfirmStepRow label="Prijs" alwaysSame>
			<span>{formatLessonPrice(price)}</span>
			{(priceYouthCents != null || priceAdultCents != null) && (
				<p className="text-xs text-muted-foreground">
					Jeugd {formatCentsEuro(priceYouthCents)} · Volwassen {formatCentsEuro(priceAdultCents)}
				</p>
			)}
		</ConfirmStepRow>
	);
}

export function ConfirmPeriodDisplayRow({ startDate, endDate }: { startDate: string; endDate: string }) {
	return (
		<ConfirmStepRow label="Periode">
			<p className="font-medium">{formatAgreementPeriodLabel(startDate, endDate.trim() ? endDate : null)}</p>
		</ConfirmStepRow>
	);
}

export function ConfirmTeacherDisplayRow({ teacher }: { teacher: ConfirmTeacherSource }) {
	const profile = teacherProfileFromWizard(teacher);
	return (
		<ConfirmStepRow label="Docent">
			{profile ? <UserDisplay kind="teacher" profile={profile} showEmail /> : <p className="font-medium">-</p>}
		</ConfirmStepRow>
	);
}

export function ConfirmRoomDisplayRow({ slot, roomName }: { slot: SlotWithStatus | null; roomName?: string | null }) {
	return (
		<ConfirmStepRow label="Lokaal">
			<p className="font-medium">{slot ? agreementRoomDisplayLabel(roomName ?? slot.roomName) : '-'}</p>
		</ConfirmStepRow>
	);
}

export function ConfirmSlotDisplayRow({ slot }: { slot: SlotWithStatus | null }) {
	return (
		<ConfirmStepRow label="Tijdslot">
			<p className="font-medium">
				{slot ? `${DAY_NAMES[slot.day_of_week]} om ${formatTime(slot.start_time)}` : '-'}
			</p>
			{slot?.status === 'partial' && (
				<p className="text-xs text-amber-600 flex items-center gap-1 mt-1">
					<LuTriangleAlert className="h-3 w-3" />
					Deels bezet ({slot.occupiedOccurrences}/{slot.totalOccurrences} momenten)
				</p>
			)}
		</ConfirmStepRow>
	);
}

export function ConfirmSelectedLessonTypeRows({
	lessonType,
	lessonFormName,
	dateOfBirth,
	onDate,
	ageThresholdYears,
}: {
	lessonType: WizardLessonTypeInfo | undefined;
	lessonFormName?: string | null;
	dateOfBirth?: string | null;
	onDate?: string;
	ageThresholdYears?: number;
}) {
	const values = mapConfirmSelectedLessonTypeValues(
		lessonType,
		onDate ? { dateOfBirth, onDate, ageThresholdYears } : undefined,
		lessonFormName,
	);
	return (
		<>
			<ConfirmLessonTypeRow lessonTypeName={values.lessonTypeName} frequency={values.frequency} />
			<ConfirmLessonFormRow lessonFormName={values.lessonFormName} />
			<ConfirmDurationRow minutes={values.durationMinutes} />
			<ConfirmPriceRow
				price={values.pricePerLesson}
				priceYouthCents={values.priceYouthCents}
				priceAdultCents={values.priceAdultCents}
			/>
		</>
	);
}
