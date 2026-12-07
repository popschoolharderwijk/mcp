import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { getDisplayName } from '@/lib/display-name';
import { isOwnProfileBasePath } from '@/lib/profile/personDetailTabsHelpers';
import type { StudentProfileData } from '@/lib/students/studentDetailHelpers';
import {
	applyStudentDetailHookLoadOutcome,
	executeStudentDetailHookLoad,
	runStudentDetailPageLoad,
} from '@/lib/students/studentDetailPageLoadHelpers';
import {
	resolveStudentDetailRouteState,
	resolveStudentDetailTabRoute,
	type StudentDetailTabId,
} from '@/lib/students/studentDetailTabsHelpers';
import type { LessonAgreementWithTeacher } from '@/types/lesson-agreements';
import type { Student } from '@/types/students';

function useStudentDetailBreadcrumb(profile: StudentProfileData | null, basePath: string | null) {
	const { setBreadcrumbSuffix } = useBreadcrumb();
	useEffect(() => {
		if (!profile || !basePath || isOwnProfileBasePath(basePath)) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([{ label: getDisplayName(profile) }]);
		return () => setBreadcrumbSuffix([]);
	}, [profile, basePath, setBreadcrumbSuffix]);
}

function useStudentDetailPageData(userId: string | null | undefined, canView: boolean, authLoading: boolean) {
	const [loading, setLoading] = useState(true);
	const [profile, setProfile] = useState<StudentProfileData | null>(null);
	const [student, setStudent] = useState<Student | null>(null);
	const [agreements, setAgreements] = useState<LessonAgreementWithTeacher[]>([]);
	const [signupRequests, setSignupRequests] = useState<SignupRequestDetail[]>([]);
	const hasLoadedContentRef = useRef(false);

	useEffect(() => {
		hasLoadedContentRef.current = false;
		setProfile(null);
		setStudent(null);
		setAgreements([]);
		setSignupRequests([]);
		if (userId) setLoading(true);
	}, [userId]);

	const load = useCallback(async () => {
		if (!userId) return;
		if (!hasLoadedContentRef.current) setLoading(true);
		const outcome = await executeStudentDetailHookLoad(() => runStudentDetailPageLoad(supabase, userId));
		applyStudentDetailHookLoadOutcome(outcome, {
			setLoading,
			applySuccess: (result) => {
				setProfile(result.profile);
				setStudent(result.student);
				setAgreements(result.agreements);
				setSignupRequests(result.signupRequests);
				hasLoadedContentRef.current = true;
			},
		});
	}, [userId]);

	useEffect(() => {
		if (!authLoading && canView) void load();
	}, [authLoading, canView, load]);

	const onProfileUpdate = useCallback(() => {
		void load();
	}, [load]);

	return { loading, profile, student, agreements, signupRequests, onProfileUpdate };
}

export function useStudentDetailPage() {
	const { userId: routeUserId, tab: tabParam } = useParams<{ userId?: string; tab?: string }>();
	const navigate = useNavigate();
	const { user, isPrivileged, isTeacher, isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();

	const route = resolveStudentDetailRouteState({
		routeUserId,
		viewerUserId: user?.id,
		isPrivileged,
		isTeacher,
		isAdmin,
		isSiteAdmin,
		tabParam,
		authLoading,
	});

	const onTabChange = useCallback(
		(tab: StudentDetailTabId) => {
			if (!route.basePath) return;
			navigate(resolveStudentDetailTabRoute(route.basePath, tab));
		},
		[navigate, route.basePath],
	);

	const data = useStudentDetailPageData(route.userId, route.access.canView, authLoading);
	useStudentDetailBreadcrumb(data.profile, route.basePath);

	return {
		authLoading,
		userId: route.userId,
		loading: data.loading,
		profile: data.profile,
		student: data.student,
		agreements: data.agreements,
		signupRequests: data.signupRequests,
		activeTab: route.activeTab,
		tabRedirectTo: route.tabRedirectTo,
		canView: route.access.canView,
		canEditAgenda: route.access.canEditAgenda,
		canViewPersonalData: route.access.canViewPersonalData,
		canManagePersonalData: route.access.canManagePersonalData,
		includeAgenda: route.includeAgenda,
		includeDanger: route.includeDanger,
		isPrivileged,
		isSiteAdmin,
		onTabChange,
		onProfileUpdate: data.onProfileUpdate,
		navigateToStudents: () => navigate('/students'),
	};
}
