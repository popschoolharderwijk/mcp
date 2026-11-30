import type { StatusTone } from '@/components/ui/status-indicator';
import type { Tables } from '@/integrations/supabase/types';

export type SubscriptionRow = Tables<'subscriptions'>;

export type SubscriptionStatus = SubscriptionRow['status'];

export const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
	scheduled: 'Gepland',
	trialing: 'Proefperiode',
	active: 'Actief',
	past_due: 'Achterstallig',
	canceled: 'Geannuleerd',
	unpaid: 'Onbetaald',
	incomplete: 'Onvolledig',
	incomplete_expired: 'Verlopen',
	paused: 'Gepauzeerd',
};

export const SUBSCRIPTION_STATUS_TONES: Record<string, StatusTone> = {
	scheduled: 'muted',
	trialing: 'info',
	active: 'success',
	past_due: 'warning',
	canceled: 'destructive',
	unpaid: 'destructive',
	incomplete: 'muted',
	incomplete_expired: 'muted',
	paused: 'muted',
};
