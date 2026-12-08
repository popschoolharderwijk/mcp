import type { ReactNode } from 'react';
import { ColorIcon } from '@/components/ui/color-icon';
import { resolveIconFromList } from '@/components/ui/icon-picker';
import { MUSIC_ICONS } from '@/constants/icons';
import { getDisplayName } from '@/lib/display-name';
import type { AgreementTableRow } from '@/types/lesson-agreements';

export function agreementDetailHeaderTitle(agreement: AgreementTableRow): string {
	return `Overeenkomst ${getDisplayName(agreement.student)} (${agreement.lesson_type.name})`;
}

export function AgreementDetailAvatarBadge({
	lessonType,
}: {
	lessonType: AgreementTableRow['lesson_type'];
}): ReactNode {
	const icon = lessonType.icon ? resolveIconFromList(MUSIC_ICONS, lessonType.icon) : undefined;
	if (!icon && !lessonType.color) return null;
	return <ColorIcon icon={icon} color={lessonType.color} size="md" className="rounded-full ring-2 ring-background" />;
}
