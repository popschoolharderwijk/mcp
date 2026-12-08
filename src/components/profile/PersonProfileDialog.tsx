import { useEffect, useRef, useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { useNavigate } from 'react-router-dom';
import type { PersonProfileKind } from '@/components/profile/personProfileContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogActionFooter, type DialogActionFooterItem } from '@/components/ui/dialog-action-footer';
import { SectionSkeleton } from '@/components/ui/page-skeleton';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { UserDetailTabs } from '@/components/users/UserDetailTabs';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { getDisplayName } from '@/lib/display-name';
import type { PersonDetailTabId } from '@/lib/profile/personDetailTabsHelpers';
import { loadStudentProfileDetail } from '@/lib/students/studentDetailPageLoadHelpers';
import { buildStudentDetailPath, type StudentDetailTabId } from '@/lib/students/studentDetailTabsHelpers';
import { fetchTeacherProfile } from '@/lib/teachers/fetchTeacherProfile';
import { buildTeacherDetailPath } from '@/lib/teachers/teacherDetailTabsHelpers';
import { loadUserDetail } from '@/lib/users/userDetailLoadHelpers';
import { type UserDetailUser, userDetailHref } from '@/lib/users/userDetailPageHelpers';
import { StudentDetailTabs } from '@/pages/student-detail/StudentDetailTabs';
import { TeacherDetailTabs } from '@/pages/teacher-detail/TeacherDetailTabs';
import type { Student } from '@/types/students';
import type { Teacher } from '@/types/teachers';
import type { UserOptional } from '@/types/users';

/** Stable shell so tab switches do not resize the dialog. */
const PERSON_PROFILE_DIALOG_SHELL_CLASS = 'flex h-[min(90dvh,44rem)] w-full max-w-4xl flex-col gap-4 overflow-hidden';

interface PersonProfileDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	kind: PersonProfileKind;
	userId: string;
	initialUser?: UserOptional;
}

type PersonProfileReadyState =
	| { status: 'ready'; kind: 'student'; student: Student }
	| { status: 'ready'; kind: 'teacher'; teacher: Teacher }
	| { status: 'ready'; kind: 'user'; user: UserDetailUser };

type PersonProfileLoadState = { status: 'loading' } | { status: 'error' } | PersonProfileReadyState;

type PersonProfilePeekTab = StudentDetailTabId | PersonDetailTabId;

function resolvePersonProfileFullPagePath(kind: PersonProfileKind, userId: string): string {
	if (kind === 'student') return buildStudentDetailPath(userId);
	if (kind === 'teacher') return buildTeacherDetailPath(userId);
	return userDetailHref(userId);
}

function personProfileKindLabel(kind: PersonProfileKind): string {
	if (kind === 'student') return 'leerling';
	if (kind === 'teacher') return 'docent';
	return 'gebruiker';
}

function personProfileEditActionLabel(kind: PersonProfileKind): string {
	if (kind === 'student') return 'Leerling aanpassen';
	if (kind === 'teacher') return 'Docent aanpassen';
	return 'Gebruiker aanpassen';
}

async function loadStudentPersonProfile(userId: string): Promise<PersonProfileLoadState> {
	const result = await loadStudentProfileDetail(supabase, userId);
	if (!result) return { status: 'error' };
	return { status: 'ready', kind: 'student', student: result.student };
}

async function loadTeacherPersonProfile(userId: string): Promise<PersonProfileLoadState> {
	const teacher = await fetchTeacherProfile(userId);
	if (!teacher) return { status: 'error' };
	return { status: 'ready', kind: 'teacher', teacher };
}

async function loadUserPersonProfile(userId: string): Promise<PersonProfileLoadState> {
	const { outcome } = await loadUserDetail(userId);
	if (outcome.kind !== 'success') return { status: 'error' };
	return { status: 'ready', kind: 'user', user: outcome.user };
}

async function loadPersonProfile(kind: PersonProfileKind, userId: string): Promise<PersonProfileLoadState> {
	if (kind === 'student') return loadStudentPersonProfile(userId);
	if (kind === 'teacher') return loadTeacherPersonProfile(userId);
	return loadUserPersonProfile(userId);
}

function headerFromReadyState(state: PersonProfileReadyState): UserOptional {
	if (state.kind === 'student') return state.student;
	if (state.kind === 'teacher') return state.teacher;
	return state.user;
}

function scrollActivePersonProfileTabPanel(root: HTMLDivElement | null) {
	root?.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]')?.scrollTo({ top: 0 });
}

function usePersonProfileDialogState(open: boolean, kind: PersonProfileKind, userId: string) {
	const [state, setState] = useState<PersonProfileLoadState>({ status: 'loading' });
	const [activeTab, setActiveTab] = useState<PersonProfilePeekTab>('profile');
	const bodyScrollRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		let cancelled = false;
		setState({ status: 'loading' });
		setActiveTab('profile');
		void loadPersonProfile(kind, userId).then((next) => {
			if (!cancelled) setState(next);
		});
		return () => {
			cancelled = true;
		};
	}, [open, kind, userId]);

	const handleTabChange = (tab: PersonProfilePeekTab) => {
		setActiveTab(tab);
		requestAnimationFrame(() => scrollActivePersonProfileTabPanel(bodyScrollRef.current));
	};

	return { state, activeTab, handleTabChange, bodyScrollRef };
}

function PersonProfileReadyBody({
	state,
	activeTab,
	onTabChange,
}: {
	state: PersonProfileReadyState;
	activeTab: PersonProfilePeekTab;
	onTabChange: (tab: PersonProfilePeekTab) => void;
}) {
	if (state.kind === 'student') {
		return (
			<StudentDetailTabs
				variant="peek"
				userId={state.student.user_id}
				student={state.student}
				agreements={[]}
				signupRequests={[]}
				isPrivileged={false}
				canViewPersonalData
				canManagePersonalData={false}
				canEditAgenda={false}
				includeAgenda
				activeTab={activeTab as StudentDetailTabId}
				onTabChange={onTabChange}
				onProfileUpdate={() => undefined}
			/>
		);
	}
	if (state.kind === 'teacher') {
		return (
			<TeacherDetailTabs
				variant="peek"
				targetTeacherUserId={state.teacher.user_id}
				teacherProfile={state.teacher}
				lessonTypesCount={0}
				agreementsCount={0}
				availabilityCount={0}
				canAccess={false}
				includeAgenda
				activeTab={activeTab as PersonDetailTabId}
				onTabChange={onTabChange}
				onProfileUpdate={() => undefined}
				onLessonTypesMutated={() => undefined}
				onAvailabilityMutated={() => undefined}
			/>
		);
	}
	return (
		<UserDetailTabs
			variant="peek"
			user={state.user}
			includeAgenda
			activeTab={activeTab as PersonDetailTabId}
			onTabChange={onTabChange}
			onUpdate={() => undefined}
			canEdit={false}
		/>
	);
}

function PersonProfileDialogBody({
	state,
	activeTab,
	onTabChange,
}: {
	state: PersonProfileLoadState;
	activeTab: PersonProfilePeekTab;
	onTabChange: (tab: PersonProfilePeekTab) => void;
}) {
	if (state.status === 'loading') return <SectionSkeleton />;
	if (state.status === 'error') {
		return <p className="text-sm text-muted-foreground py-4">Profiel kon niet worden geladen.</p>;
	}
	return <PersonProfileReadyBody state={state} activeTab={activeTab} onTabChange={onTabChange} />;
}

function buildPersonProfileFooterActions(
	isPrivileged: boolean,
	kind: PersonProfileKind,
	onEdit: () => void,
): DialogActionFooterItem[] {
	if (!isPrivileged) return [];
	return [
		{
			id: 'edit',
			label: personProfileEditActionLabel(kind),
			icon: LuPencil,
			onClick: onEdit,
		},
	];
}

export function PersonProfileDialog({ open, onOpenChange, kind, userId, initialUser }: PersonProfileDialogProps) {
	const navigate = useNavigate();
	const { isPrivileged } = useAuth();
	const { state, activeTab, handleTabChange, bodyScrollRef } = usePersonProfileDialogState(open, kind, userId);
	const headerProfile = state.status === 'ready' ? headerFromReadyState(state) : (initialUser ?? {});
	const titleName = getDisplayName(headerProfile) || personProfileKindLabel(kind);

	const footerActions = buildPersonProfileFooterActions(isPrivileged, kind, () => {
		onOpenChange(false);
		navigate(resolvePersonProfileFullPagePath(kind, userId));
	});

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className={PERSON_PROFILE_DIALOG_SHELL_CLASS}>
				<DialogHeader className="shrink-0">
					<DialogTitle className="sr-only">{titleName}</DialogTitle>
					<DialogDescription className="sr-only">
						Alleen-lezen profiel van deze {personProfileKindLabel(kind)}.
					</DialogDescription>
					<UserPageHeader profile={headerProfile} />
				</DialogHeader>
				{/* Native overflow: Radix ScrollArea viewport collapses react-big-calendar height. */}
				<div ref={bodyScrollRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
					<PersonProfileDialogBody state={state} activeTab={activeTab} onTabChange={handleTabChange} />
				</div>
				<DialogActionFooter
					className="shrink-0 bg-background"
					actions={footerActions}
					onClose={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}
