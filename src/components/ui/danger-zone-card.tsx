import { LuTrash2 } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface DangerZoneCardProps {
	description: string;
	actionTitle: string;
	actionDescription: string;
	actionLabel: string;
	onAction: () => void;
	disabled?: boolean;
}

export function DangerZoneCard({
	description,
	actionTitle,
	actionDescription,
	actionLabel,
	onAction,
	disabled = false,
}: DangerZoneCardProps) {
	return (
		<Card className="border-destructive/50">
			<CardHeader>
				<CardTitle className="text-destructive">Gevarenzone</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="min-w-0">
						<p className="font-medium">{actionTitle}</p>
						<p className="text-sm text-muted-foreground">{actionDescription}</p>
					</div>
					<Button
						variant="destructive"
						className="shrink-0 self-start sm:self-auto"
						onClick={onAction}
						disabled={disabled}
					>
						<LuTrash2 className="mr-2 h-4 w-4" />
						{actionLabel}
					</Button>
				</div>
			</CardContent>
		</Card>
	);
}
