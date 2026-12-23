export function LessonFormLinkCheckbox({
	id,
	checked,
	disabled,
	label,
	onChange,
}: {
	id: string;
	checked: boolean;
	disabled: boolean;
	label: string;
	onChange: () => void;
}) {
	return (
		<div className="flex min-h-11 items-center gap-2">
			<input
				id={id}
				type="checkbox"
				checked={checked}
				disabled={disabled}
				onChange={onChange}
				className="h-4 w-4 accent-primary"
			/>
			<label htmlFor={id} className="cursor-pointer text-sm">
				{label}
			</label>
		</div>
	);
}
