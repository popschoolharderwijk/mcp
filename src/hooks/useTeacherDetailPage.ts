import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { countLessonAgreementsByTeacherUserId } from '@/lib/agreements/countLessonAgreements';
import { getDisplayName } from '@/lib/display-name';
import {
	isOwnProfileBasePath,
	type PersonDetailTabId,
	resolvePersonDetailTabRoute,
} from '@/lib/profile/personDetailTabsHelpers';
import { fetchTeacherProfile } from '@/lib/teachers/fetchTeacherProfile';
import { countTeacherAvailabilityByTeacherUserId } from '@/lib/teachers/teacherAvailabilityApi';
import { canAccessTeacherProfile } from '@/lib/teachers/teacherDetailHelpers';
import { resolveTeacherDetailPageGate } from '@/lib/teachers/teacherDetailPageShellHelpers';
import { resolveTeacherDetailRouteState } from '@/lib/teachers/teacherDetailTabsHelpers';
import { deleteTeacher } from '@/lib/teachers/teachersPageHelpers';
import type { Teacher } from '@/types/teachers';

async function countTeacherLessonTypesByTeacherUserId(teacherUserId: string): Promise<number> {
	const { count, error } = await supabase
		.from('teacher_lesson_types')
		.select('*', { count: 'exact', head: true })
		.eq('teacher_user_id', teacherUserId);

	if (error) {
		console.error('Error counting teacher lesson types:', error);
		return 0;
	}

	return count ?? 0;
}

export function useTeacherDetailPage() {
	const { id, tab: tabParam } = useParams<{ id?: string; tab?: string }>();
	const navigate = useNavigate();
	const { isTeacher, teacherUserId, isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const [loading, setLoading] = useState(true);
	const [teacherProfile, setTeacherProfile] = useState<Teacher | null>(null);
	const [lessonTypesCount, setLessonTypesCount] = useState(0);
	const [agreementsCount, setAgreementsCount] = useState(0);
	const [availabilityCount, setAvailabilityCount] = useState(0);
	const [profileVersion, setProfileVersion] = useState(0);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

	const route = resolveTeacherDetailRouteState({
		routeId: id,
		tabParam,
		authLoading,
		isTeacher,
		teacherUserId,
		isAdmin,
		isSiteAdmin,
	});
	const { basePath, includeAgenda, includeDanger, activeTab, tabRedirectTo, targetTeacherUserId } = route;

	useEffect(() => {
		if (!targetTeacherUserId) return;
		void profileVersion;

		setLoading(true);
		void Promise.all([
			fetchTeacherProfile(targetTeacherUserId),
			countTeacherLessonTypesByTeacherUserId(targetTeacherUserId),
			countLessonAgreementsByTeacherUserId(targetTeacherUserId),
			countTeacherAvailabilityByTeacherUserId(targetTeacherUserId),
		]).then(([profile, nextLessonTypesCount, nextAgreementsCount, nextAvailabilityCount]) => {
			setTeacherProfile(profile);
			setLessonTypesCount(nextLessonTypesCount);
			setAgreementsCount(nextAgreementsCount);
			setAvailabilityCount(nextAvailabilityCount);
			setLoading(false);
		});
	}, [targetTeacherUserId, profileVersion]);

	const { setBreadcrumbSuffix } = useBreadcrumb();
	useEffect(() => {
		if (!teacherProfile || isOwnProfileBasePath(basePath)) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([{ label: getDisplayName(teacherProfile) }]);
		return () => setBreadcrumbSuffix([]);
	}, [teacherProfile, basePath, setBreadcrumbSuffix]);

	const canAccess = canAccessTeacherProfile({
		targetTeacherUserId,
		isAdmin,
		isSiteAdmin,
		isTeacher,
		teacherUserId,
	});

	const pageGate = resolveTeacherDetailPageGate({
		authLoading,
		targetTeacherUserId,
		canAccess,
		loading,
		hasProfile: teacherProfile !== null,
	});

	const onTabChange = (tab: PersonDetailTabId) => {
		navigate(resolvePersonDetailTabRoute(basePath, tab));
	};

	const confirmDelete = useCallback(async () => {
		if (!teacherProfile) return;
		await deleteTeacher(teacherProfile);
		setDeleteDialogOpen(false);
		navigate('/teachers');
	}, [navigate, teacherProfile]);

	return {
		pageGate,
		targetTeacherUserId,
		teacherProfile,
		lessonTypesCount,
		agreementsCount,
		availabilityCount,
		canAccess,
		includeAgenda,
		includeDanger,
		activeTab,
		tabRedirectTo,
		onTabChange,
		onProfileUpdate: () => setProfileVersion((version) => version + 1),
		onLessonTypesMutated: () => {
			if (!targetTeacherUserId) return;
			void countTeacherLessonTypesByTeacherUserId(targetTeacherUserId).then(setLessonTypesCount);
		},
		onAvailabilityMutated: () => {
			if (!targetTeacherUserId) return;
			void countTeacherAvailabilityByTeacherUserId(targetTeacherUserId).then(setAvailabilityCount);
		},
		deleteDialogOpen,
		setDeleteDialogOpen,
		confirmDelete,
	};
}
