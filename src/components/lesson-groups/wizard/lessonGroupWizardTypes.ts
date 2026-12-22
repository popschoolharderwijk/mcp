import { LuCalendarClock, LuClipboardCheck, LuMusic2, LuUsers } from 'react-icons/lu';
import type { WizardStepDef } from '@/components/agreements/WizardStepIndicator';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type {
	EmptyClassPolicy,
	LessonFrequency,
	OfferingEventMode,
	OfferingOptionSnapshot,
	OfferingPaymentMode,
} from '@/types/lesson-agreements';

export enum LGStep {
	Basics = 'basics',
	Teacher = 'teacher',
	Members = 'members',
	Confirm = 'confirm',
}

export const LG_STEP_ORDER: LGStep[] = [LGStep.Basics, LGStep.Teacher, LGStep.Members, LGStep.Confirm];

export const LG_STEPS: WizardStepDef<LGStep>[] = [
	{ key: LGStep.Basics, label: 'Lestype & aanbod', icon: LuMusic2 },
	{ key: LGStep.Teacher, label: 'Docent & tijdslot', icon: LuCalendarClock },
	{ key: LGStep.Members, label: 'Leerlingen', icon: LuUsers },
	{ key: LGStep.Confirm, label: 'Overzicht', icon: LuClipboardCheck },
];

export interface LessonTypeOpt {
	id: string;
	name: string;
	icon: string;
	color: string;
}

export interface OfferingOpt {
	id: string;
	lesson_type_id: string;
	name: string;
	payment_mode: OfferingPaymentMode;
	event_mode: OfferingEventMode;
	min_participants: number;
	max_participants: number;
	empty_class_policy: EmptyClassPolicy;
	min_age: number | null;
	max_age: number | null;
}

export interface TeacherOpt {
	id: string;
	userId: string;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	avatarUrl: string | null;
}

export interface LessonGroupFormState {
	lessonTypeId: string | null;
	offeringId: string | null;
	offeringOptionId: string | null;
	durationMinutes: number;
	frequency: LessonFrequency;
	priceYouthCents: number;
	priceAdultCents: number;
	startDate: string;
	endDate: string;
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	roomId: string | null;
	memberIds: string[];
}

export type { OfferingOptionSnapshot };
