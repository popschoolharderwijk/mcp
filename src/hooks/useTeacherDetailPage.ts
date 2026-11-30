import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import { countLessonAgreementsByTeacherUserId } from '@/lib/agreements/countLessonAgreements';
import { getDisplayName } from '@/lib/display-name';
import {
	type PersonDetailTabId,
	parsePersonDetailTab,
	resolvePersonDetailTabRoute,
} from '@/lib/profile/personDetailTabsHelpers';
import { fetchTeacherProfile } from '@/lib/teachers/fetchTeacherProfile';
import { countTeacherAvailabilityByTeacherUserId } from '@/lib/teachers/teacherAvailabilityApi';
import { canAccessTeacherProfile, resolveTargetTeacherUserId } from '@/lib/teachers/teacherDetailHelpers';
import { resolveTeacherDetailPageGate } from '@/lib/teachers/teacherDetailPageShellHelpers';
import {
	resolveTeacherDetailBasePath,
	resolveTeacherDetailIncludeAgenda,
	resolveTeacherDetailTabRedirect,
} from '@/lib/teachers/teacherDetailTabsHelpers';
import type { Teacher } from '@/types/teachers';

export function useTeacherDetailPage() {
	const { id, tab: tabParam } = useParams<{ id?: string; tab?: string }>();
	const navigate = useNavigate();
	const { isTeacher, teacherUserId, isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const [loading, setLoading] = useState(true);
	const [teacherProfile, setTeacherProfile] = useState<Teacher | null>(null);
	const [agreementsCount, setAgreementsCount] = useState(0);
	const [availabilityCount, setAvailabilityCount] = useState(0);
	const [profileVersion, setProfileVersion] = useState(0);

	const basePath = resolveTeacherDetailBasePath(id);
	const includeAgenda = resolveTeacherDetailIncludeAgenda(basePath);
	const activeTab = parsePersonDetailTab(tabParam, { includeAgenda });
	const tabRedirectTo = resolveTeacherDetailTabRedirect(basePath, tabParam);

	const targetTeacherUserId = resolveTargetTeacherUserId({
		routeId: id,
		isTeacher,
		teacherUserId,
		authLoading,
	});

	useEffect(() => {
		if (!targetTeacherUserId) return;
		void profileVersion;

		setLoading(true);
		void Promise.all([
			fetchTeacherProfile(targetTeacherUserId),
			countLessonAgreementsByTeacherUserId(targetTeacherUserId),
			countTeacherAvailabilityByTeacherUserId(targetTeacherUserId),
		]).then(([profile, nextAgreementsCount, nextAvailabilityCount]) => {
			setTeacherProfile(profile);
			setAgreementsCount(nextAgreementsCount);
			setAvailabilityCount(nextAvailabilityCount);
			setLoading(false);
		});
	}, [targetTeacherUserId, profileVersion]);

	const { setBreadcrumbSuffix } = useBreadcrumb();
	useEffect(() => {
		if (!teacherProfile) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([{ label: getDisplayName(teacherProfile) }]);
		return () => setBreadcrumbSuffix([]);
	}, [teacherProfile, setBreadcrumbSuffix]);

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
		navigate(resolvePersonDetailTabRoute(basePath, tab), { replace: true });
	};

	return {
		pageGate,
		targetTeacherUserId,
		teacherProfile,
		agreementsCount,
		availabilityCount,
		canAccess,
		includeAgenda,
		activeTab,
		tabRedirectTo,
		onTabChange,
		onProfileUpdate: () => setProfileVersion((version) => version + 1),
		onAvailabilityMutated: () => {
			if (!targetTeacherUserId) return;
			void countTeacherAvailabilityByTeacherUserId(targetTeacherUserId).then(setAvailabilityCount);
		},
	};
}
