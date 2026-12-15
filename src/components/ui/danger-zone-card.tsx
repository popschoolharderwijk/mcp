import type { IconType } from 'react-icons';
import { LuTrash2 } from 'react-icons/lu';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export type DangerZoneAction = {
	title: string;
	description?: string;
	label: string;
	onAction: () => void;
	disabled?: boolean;
	variant?: ButtonProps['variant'];
	icon?: IconType;
};

interface DangerZoneCardProps {
	description?: string;
	actions: DangerZoneAction[];
}

function DangerZoneActionRow({ action }: { action: DangerZoneAction }) {
	const Icon = action.icon ?? LuTrash2;
	return (
		<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div className="min-w-0">
				<p className="font-medium">{action.title}</p>
				{action.description ? <p className="text-sm text-muted-foreground">{action.description}</p> : null}
			</div>
			<Button
				type="button"
				variant={action.variant ?? 'destructive'}
				className="shrink-0 self-start sm:self-auto"
				onClick={action.onAction}
				disabled={action.disabled}
			>
				<Icon className="mr-2 h-4 w-4" aria-hidden />
				{action.label}
			</Button>
		</div>
	);
}

export function DangerZoneCard({ description, actions }: DangerZoneCardProps) {
	return (
		<Card className="border-destructive/50">
			<CardHeader>
				<CardTitle className="text-destructive">Gevarenzone</CardTitle>
				{description ? <CardDescription>{description}</CardDescription> : null}
			</CardHeader>
			<CardContent className="divide-y divide-border">
				{actions.map((action) => (
					<div key={`${action.title}:${action.label}`} className="py-6 first:pt-0 last:pb-0">
						<DangerZoneActionRow action={action} />
					</div>
				))}
			</CardContent>
		</Card>
	);
}
