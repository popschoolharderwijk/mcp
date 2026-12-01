import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { IconType } from 'react-icons';
import {
	LuArrowDown,
	LuArrowUp,
	LuArrowUpDown,
	LuChevronDown,
	LuChevronLeft,
	LuChevronRight,
	LuFilter,
	LuSearch,
	LuTrash2,
	LuX,
} from 'react-icons/lu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ColorIcon } from '@/components/ui/color-icon';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAutofocus } from '@/hooks/useAutofocus';
import { usePasswordManagerSafeInputProps } from '@/hooks/usePasswordManagerSafeInputProps';
import { cn } from '@/lib/utils';

const DATA_TABLE_SKELETON_KEYS = Array.from({ length: 100 }, (_, index) => `data-table-skeleton-${index}`);

export type SortDirection = 'asc' | 'desc' | null;

/** Sort column only when the caller names a sortable column. Omitted sort keeps query order. */
export function resolveDataTableSortColumn(
	columns: readonly { key: string; sortable?: boolean }[],
	preferred: string | null | undefined,
): string | null {
	if (!preferred) return null;
	const match = columns.find((column) => column.key === preferred && column.sortable !== false);
	return match?.key ?? null;
}

export function resolveDataTableSortDirection(direction: SortDirection | undefined): SortDirection {
	if (direction === 'asc' || direction === 'desc') return direction;
	return null;
}

export interface DataTableColumn<T> {
	key: string;
	label: string;
	render?: (item: T) => React.ReactNode;
	className?: string;
	sortable?: boolean;
	sortValue?: (item: T) => string | number | Date;
}

export interface DataTableRowActions<T> {
	onEdit?: (item: T) => void;
	onDelete?: (item: T) => void;
	render?: (item: T) => React.ReactNode;
	/** Fixed width of the actions column: the `render` output plus the `px-2` inset on both sides. Defaults to one icon button. */
	widthClassName?: string;
}

export interface QuickFilterOption {
	id: string;
	label: string;
	icon?: IconType;
	color?: string;
}

export interface QuickFilterGroup {
	label: string;
	value: string | null;
	options: QuickFilterOption[];
	onChange: (value: string | null) => void;
	showAllOption?: boolean;
	allOptionLabel?: string;
}

// Server-side pagination props (controlled mode)
export interface ServerPaginationProps {
	totalCount: number;
	currentPage: number;
	rowsPerPage: number;
	onPageChange: (page: number) => void;
	onRowsPerPageChange: (rowsPerPage: number) => void;
}

export interface ServerSideDataTableControlProps extends ServerPaginationProps {
	searchQuery: string;
	onSearchChange: (query: string) => void;
	loading: boolean;
	sortColumn: string | null;
	sortDirection: SortDirection;
	onSortChange: (column: string | null, direction: SortDirection) => void;
	quickFilterGroups: QuickFilterGroup[];
}

interface DataTableProps<T> {
	data: T[];
	columns: DataTableColumn<T>[];
	searchQuery?: string;
	onSearchChange?: (query: string) => void;
	searchPlaceholder?: string;
	searchFields?: ((item: T) => string | null | undefined)[];
	loading?: boolean;
	getRowKey: (item: T) => string;
	getRowClassName?: (item: T) => string | undefined;
	emptyMessage?: string;
	initialSortColumn?: string;
	initialSortDirection?: SortDirection;
	rowActions?: DataTableRowActions<T>;
	quickFilter?: QuickFilterGroup[];
	rowsPerPage?: number;
	// Server-side pagination (controlled mode)
	serverPagination?: ServerPaginationProps;
	// Debounce delay for search input (useful for server-side search)
	searchDebounceMs?: number;
	// Callback for server-side sorting (called when sort changes)
	onSortChange?: (column: string | null, direction: SortDirection) => void;
	/** Tighter row padding for dense tables (e.g. lesson type options) */
	compactRows?: boolean;
	/** If false, show all rows and hide the pagination footer. Default true. */
	paginated?: boolean;
	/** Key of the currently expanded row (via getRowKey). */
	expandedRowKey?: string | null;
	/** Called when a row expand toggle is clicked. Pass null to collapse. */
	onExpandToggle?: (key: string | null) => void;
	/** Render content below the expanded row. Only used when onExpandToggle is provided. */
	renderExpandedRow?: (item: T) => React.ReactNode;
	/** Extra classes on the `<table>` (e.g. `min-w-[56rem]` so narrow viewports scroll instead of crushing columns). */
	tableClassName?: string;
}

export function DataTable<T>({
	data,
	columns,
	searchQuery,
	onSearchChange,
	searchPlaceholder = 'Zoeken...',
	searchFields,
	loading = false,
	getRowKey,
	getRowClassName,
	emptyMessage = 'Geen resultaten gevonden',
	initialSortColumn,
	initialSortDirection = 'asc',
	rowActions,
	quickFilter,
	rowsPerPage: initialRowsPerPage = 20,
	serverPagination,
	searchDebounceMs = 0,
	onSortChange,
	compactRows = false,
	paginated = true,
	expandedRowKey,
	onExpandToggle,
	renderExpandedRow,
	tableClassName,
}: DataTableProps<T>) {
	const hasExpandableRows = !!onExpandToggle && !!renderExpandedRow;
	/** onEdit alone makes the row clickable; only delete/custom render need an actions column. */
	const showActionsColumn = Boolean(rowActions?.onDelete || rowActions?.render);
	/**
	 * `table-fixed` ignores cell content, so the actions column needs an explicit border-box width.
	 * Default `w-14` = one `size="icon"` button (2.5rem) + `px-2` per side, mirroring the first column's `pl-2`.
	 * Leftover table width goes to data columns without a width class.
	 */
	const actionsCellClassName = cn('px-2', rowActions?.widthClassName ?? 'w-14');
	const actionsColumnClassName = cn(actionsCellClassName, compactRows ? 'py-1.5' : 'py-4');
	const actionsHeaderClassName = cn(actionsCellClassName, compactRows ? 'py-2' : 'py-3');
	const rowsPerPageLabelId = useId();
	const [sortColumn, setSortColumn] = useState<string | null>(() =>
		resolveDataTableSortColumn(columns, initialSortColumn),
	);
	const [sortDirection, setSortDirection] = useState<SortDirection>(() => {
		if (!resolveDataTableSortColumn(columns, initialSortColumn)) return null;
		return resolveDataTableSortDirection(initialSortDirection) ?? 'asc';
	});
	const activeSortColumn = resolveDataTableSortColumn(columns, sortColumn);
	const activeSortDirection = activeSortColumn ? (sortDirection ?? 'asc') : null;
	const [filterOpen, setFilterOpen] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const [rowsPerPage, setRowsPerPage] = useState(initialRowsPerPage);
	const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery ?? '');
	const searchInputRef = useAutofocus<HTMLInputElement>(!!onSearchChange);
	const passwordManagerSafeInputProps = usePasswordManagerSafeInputProps();
	const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Determine if we're in server-side pagination mode
	const isServerPagination = !!serverPagination;

	// Handle debounced search
	const handleSearchChange = (value: string) => {
		setLocalSearchQuery(value);

		if (searchDebounceMs > 0 && onSearchChange) {
			if (searchTimeoutRef.current) {
				clearTimeout(searchTimeoutRef.current);
			}
			searchTimeoutRef.current = setTimeout(() => {
				onSearchChange(value);
			}, searchDebounceMs);
		} else if (onSearchChange) {
			onSearchChange(value);
		}
	};

	const clearSearch = () => {
		handleSearchChange('');
		searchInputRef.current?.focus();
	};

	// Cleanup timeout on unmount
	useEffect(() => {
		return () => {
			if (searchTimeoutRef.current) {
				clearTimeout(searchTimeoutRef.current);
			}
		};
	}, []);

	// Sync local search query with prop (for controlled mode)
	useEffect(() => {
		if (searchQuery !== undefined && searchQuery !== localSearchQuery) {
			setLocalSearchQuery(searchQuery);
		}
	}, [searchQuery, localSearchQuery]);

	// Server tables mirror the caller's sort. An omitted column stays unsorted.
	useEffect(() => {
		if (!isServerPagination || initialSortColumn === undefined) return;
		const column = resolveDataTableSortColumn(columns, initialSortColumn);
		if (!column) return;
		setSortColumn(column);
		setSortDirection(resolveDataTableSortDirection(initialSortDirection) ?? 'asc');
	}, [isServerPagination, initialSortColumn, initialSortDirection, columns]);

	// Filter data based on search query if searchFields are provided
	const filteredData = useMemo(() => {
		if (!searchQuery || !searchFields || searchFields.length === 0) {
			return data;
		}

		const query = searchQuery.toLowerCase();
		return data.filter((item) =>
			searchFields.some((field) => {
				const value = field(item);
				return value?.toLowerCase().includes(query);
			}),
		);
	}, [data, searchQuery, searchFields]);

	const previousDataLengthRef = useRef(filteredData.length);

	const handleSort = (columnKey: string) => {
		const column = columns.find((col) => col.key === columnKey);
		if (!column || column.sortable === false) return;

		let newSortColumn: string;
		let newSortDirection: 'asc' | 'desc';

		if (activeSortColumn === columnKey) {
			// Cycle: asc -> desc -> asc
			newSortColumn = columnKey;
			newSortDirection = activeSortDirection === 'asc' ? 'desc' : 'asc';
		} else {
			newSortColumn = columnKey;
			newSortDirection = 'asc';
		}

		setSortColumn(newSortColumn);
		setSortDirection(newSortDirection);

		// Call server-side sort callback if provided
		if (onSortChange) {
			onSortChange(newSortColumn, newSortDirection);
		}
	};

	const sortedData = useMemo(() => {
		const dataToSort = filteredData;

		// For server-side pagination, don't sort locally - server handles it
		if (isServerPagination) {
			return dataToSort;
		}

		if (!activeSortColumn) return dataToSort;

		const column = columns.find((col) => col.key === activeSortColumn);
		if (!column || column.sortable === false) return dataToSort;

		const getValue = (item: T) => {
			if (column.sortValue) {
				return column.sortValue(item);
			}
			const value = item[column.key as keyof T];
			if (value instanceof Date) {
				return value.getTime();
			}
			return String(value ?? '').toLowerCase();
		};

		return dataToSort.toSorted((a, b) => {
			const aValue = getValue(a);
			const bValue = getValue(b);

			if (aValue < bValue) {
				return activeSortDirection === 'asc' ? -1 : 1;
			}
			if (aValue > bValue) {
				return activeSortDirection === 'asc' ? 1 : -1;
			}
			return 0;
		});
	}, [filteredData, activeSortColumn, activeSortDirection, columns, isServerPagination]);

	// Pagination calculations - use server-side values if available
	const effectiveRowsPerPage = isServerPagination ? serverPagination.rowsPerPage : rowsPerPage;
	const effectiveCurrentPage = isServerPagination ? serverPagination.currentPage : currentPage;
	const effectiveTotalCount = isServerPagination ? serverPagination.totalCount : sortedData.length;

	const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / effectiveRowsPerPage));
	const startIndex = (effectiveCurrentPage - 1) * effectiveRowsPerPage;
	const endIndex = startIndex + effectiveRowsPerPage;

	// For client-side pagination, slice the data; for server-side, use data as-is; when paginated=false show all
	const paginatedData = !paginated ? sortedData : isServerPagination ? data : sortedData.slice(startIndex, endIndex);

	// Track previous rows per page for client-side pagination reset
	const previousRowsPerPageRef = useRef(rowsPerPage);
	useEffect(() => {
		if (!isServerPagination && previousRowsPerPageRef.current !== rowsPerPage) {
			setCurrentPage(1);
			previousRowsPerPageRef.current = rowsPerPage;
		}
	}, [isServerPagination, rowsPerPage]);

	// Reset to page 1 when search/filter changes (client-side only)
	useEffect(() => {
		if (!isServerPagination && previousDataLengthRef.current !== filteredData.length) {
			setCurrentPage(1);
			previousDataLengthRef.current = filteredData.length;
		}
	}, [filteredData.length, isServerPagination]);

	// Ensure current page is valid when data changes (client-side only)
	useEffect(() => {
		if (!isServerPagination && currentPage > totalPages) {
			setCurrentPage(Math.max(1, totalPages));
		}
	}, [currentPage, totalPages, isServerPagination]);

	// Page change handlers
	const handlePageChange = (page: number) => {
		if (isServerPagination) {
			serverPagination.onPageChange(page);
		} else {
			setCurrentPage(page);
		}
	};

	const handleRowsPerPageChange = (newRowsPerPage: number) => {
		if (isServerPagination) {
			serverPagination.onRowsPerPageChange(newRowsPerPage);
		} else {
			setRowsPerPage(newRowsPerPage);
			setCurrentPage(1);
		}
	};

	// Count active filters
	const activeFilterCount = useMemo(() => {
		if (!quickFilter) return 0;
		return quickFilter.filter((group) => group.value !== null).length;
	}, [quickFilter]);

	// Get active filter details for tooltip
	const activeFilters = useMemo(() => {
		if (!quickFilter) return [];
		return quickFilter
			.filter((group) => group.value !== null)
			.map((group) => {
				const selectedOption = group.options.find((opt) => opt.id === group.value);
				return {
					category: group.label,
					value: selectedOption?.label ?? group.value,
				};
			});
	}, [quickFilter]);

	const showToolbar = onSearchChange != null || (quickFilter != null && quickFilter.length > 0);

	return (
		<div className="space-y-4">
			{showToolbar && (
				<div className="space-y-4">
					{onSearchChange && (
						<div className="relative flex items-center gap-2">
							<div className="relative flex-1">
								<LuSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<input
									ref={searchInputRef}
									type="search"
									name="data-table-search"
									placeholder={searchPlaceholder}
									value={localSearchQuery}
									onChange={(e) => handleSearchChange(e.target.value)}
									onKeyDown={(e) => {
										if (e.key !== 'Escape' || localSearchQuery.length === 0) return;
										e.preventDefault();
										clearSearch();
									}}
									className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-9 text-sm read-only:cursor-text focus:outline-none focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
									{...passwordManagerSafeInputProps}
								/>
								{localSearchQuery.length > 0 && (
									<button
										type="button"
										onClick={clearSearch}
										className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
										aria-label="Zoekopdracht wissen"
									>
										<LuX className="h-4 w-4" />
									</button>
								)}
							</div>
							{quickFilter && (
								<TooltipProvider>
									<Tooltip>
										<TooltipTrigger asChild>
											<Button
												variant={filterOpen ? 'default' : 'outline'}
												size="icon"
												className="relative h-9 w-9 shrink-0"
												onClick={() => setFilterOpen(!filterOpen)}
												aria-label="Filters"
												data-tip-target="table-quick-filter"
											>
												<LuFilter className="h-4 w-4" />
												{activeFilterCount > 0 && (
													<Badge
														variant="destructive"
														className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full p-0 text-xs"
													>
														{activeFilterCount}
													</Badge>
												)}
											</Button>
										</TooltipTrigger>
										<TooltipContent>
											<div className="space-y-1">
												<div className="text-sm font-semibold">
													{activeFilters.length > 0
														? 'Actieve filters'
														: 'Geen actieve filters'}
												</div>
												{activeFilters.length > 0 && (
													<div className="space-y-0.5">
														{activeFilters.map((filter) => (
															<div
																key={`${filter.category}-${filter.value}`}
																className="text-sm"
															>
																{filter.category}: {filter.value}
															</div>
														))}
													</div>
												)}
											</div>
										</TooltipContent>
									</Tooltip>
								</TooltipProvider>
							)}
						</div>
					)}
					{quickFilter && quickFilter.length > 0 && (
						<div
							className={cn(
								'overflow-hidden transition-all duration-300 ease-in-out',
								filterOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0',
							)}
						>
							<div className="pt-2">
								<div className="space-y-2 rounded-md border bg-card p-3">
									{quickFilter.map((group) => (
										<div key={group.label} className="space-y-1.5">
											<div className="text-xs font-medium text-muted-foreground">
												{group.label}
											</div>
											<div className="flex flex-wrap items-center gap-2">
												{group.showAllOption !== false && (
													<Button
														variant={group.value === null ? 'default' : 'outline'}
														size="sm"
														onClick={() => group.onChange(null)}
														className="h-8 px-3 text-sm"
													>
														{group.allOptionLabel ?? 'Alle'}
													</Button>
												)}
												{group.options.map((option) => {
													const isSelected = group.value === option.id;
													return (
														<Button
															key={option.id}
															variant={isSelected ? 'default' : 'outline'}
															size="sm"
															onClick={() =>
																group.onChange(isSelected ? null : option.id)
															}
															className={cn('h-8 px-3 text-sm', option.icon && 'gap-1')}
														>
															{option.icon && (
																<ColorIcon
																	icon={option.icon}
																	color={option.color}
																	size="sm"
																/>
															)}
															<span>{option.label}</span>
														</Button>
													);
												})}
											</div>
										</div>
									))}
								</div>
							</div>
						</div>
					)}
				</div>
			)}
			<div className="overflow-x-auto">
				<table className={cn('w-full table-fixed', tableClassName)}>
					<thead className="bg-muted/30">
						<tr className="border-b text-left text-sm text-muted-foreground">
							{hasExpandableRows && (
								<th
									scope="col"
									aria-label="Rij uitklappen"
									className={cn('w-10 py-2 pl-2', compactRows ? 'py-2' : 'py-3')}
								/>
							)}
							{columns.map((column) => {
								const isSortable = column.sortable !== false;
								const isSorted = activeSortColumn === column.key;
								const SortIcon = !isSorted
									? LuArrowUpDown
									: activeSortDirection === 'asc'
										? LuArrowUp
										: LuArrowDown;

								return (
									<th
										key={column.key}
										scope="col"
										aria-sort={
											isSortable && isSorted
												? activeSortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: undefined
										}
										className={cn('py-2 pr-4 font-medium first:pl-2 last:pr-2', column.className)}
									>
										{isSortable ? (
											<Button
												type="button"
												variant="ghost"
												size="sm"
												className={cn(
													'h-auto p-0 font-medium hover:bg-transparent focus-visible:bg-transparent',
													isSorted
														? 'text-foreground hover:text-foreground focus-visible:text-foreground [&_svg]:text-primary'
														: 'text-muted-foreground hover:text-foreground focus-visible:text-foreground',
												)}
												onClick={() => !loading && handleSort(column.key)}
												style={{ pointerEvents: loading ? 'none' : 'auto' }}
											>
												<div className="flex items-center gap-1.5">
													<span>{column.label}</span>
													<SortIcon
														aria-hidden="true"
														className={cn(
															'h-3.5 w-3.5 shrink-0',
															isSorted ? 'text-primary' : 'opacity-40',
														)}
													/>
												</div>
											</Button>
										) : (
											<span>{column.label}</span>
										)}
									</th>
								);
							})}
							{showActionsColumn && (
								<th scope="col" aria-label="Acties" className={actionsHeaderClassName} />
							)}
						</tr>
					</thead>
					<tbody className="text-sm">
						{loading && paginatedData.length === 0 ? (
							// Show skeleton loaders when loading and no data
							DATA_TABLE_SKELETON_KEYS.slice(0, effectiveRowsPerPage).map((skeletonKey) => (
								<tr key={skeletonKey} className="border-b last:border-0">
									{hasExpandableRows && (
										<td className={cn('pl-2', compactRows ? 'py-2' : 'py-4')}>
											<Skeleton className="h-4 w-4" />
										</td>
									)}
									{columns.map((column) => (
										<td
											key={column.key}
											className={cn(
												'pr-4 first:pl-2 last:pr-2',
												compactRows ? 'py-2' : 'py-4',
												column.className,
											)}
										>
											<Skeleton className="h-4 w-full" />
										</td>
									))}
									{showActionsColumn && <td className={actionsColumnClassName} />}
								</tr>
							))
						) : paginatedData.length === 0 ? (
							// Show empty message
							<tr>
								<td
									colSpan={columns.length + (showActionsColumn ? 1 : 0) + (hasExpandableRows ? 1 : 0)}
									className={cn('text-center text-muted-foreground', compactRows ? 'py-6' : 'py-12')}
								>
									{emptyMessage}
								</td>
							</tr>
						) : (
							// Show actual data
							paginatedData.map((item) => {
								const rowKey = getRowKey(item);
								const isExpanded = hasExpandableRows && expandedRowKey === rowKey;
								return (
									<Fragment key={rowKey}>
										<tr
											key={rowKey}
											className={cn(
												'border-b transition-colors hover:bg-accent',
												!isExpanded && 'last:border-0',
												rowActions?.onEdit && 'cursor-pointer',
												getRowClassName?.(item),
												loading && 'opacity-50',
											)}
											onClick={() => rowActions?.onEdit?.(item)}
											onKeyDown={(e) => {
												if (e.key === 'Enter' || e.key === ' ') {
													e.preventDefault();
													rowActions?.onEdit?.(item);
												}
											}}
											tabIndex={rowActions?.onEdit ? 0 : undefined}
											role={rowActions?.onEdit ? 'button' : undefined}
										>
											{hasExpandableRows && (
												<td
													className={cn('pl-2 w-10', compactRows ? 'py-1.5' : 'py-4')}
													onClick={(e) => {
														e.stopPropagation();
													}}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ' ') {
															e.stopPropagation();
														}
													}}
												>
													<Button
														variant="ghost"
														size="icon"
														className="h-7 w-7"
														onClick={() => onExpandToggle?.(isExpanded ? null : rowKey)}
														aria-label={isExpanded ? 'Inklappen' : 'Uitklappen'}
													>
														<LuChevronDown
															className={cn(
																'h-4 w-4 transition-transform',
																isExpanded && 'rotate-180',
															)}
														/>
													</Button>
												</td>
											)}
											{columns.map((column) => (
												<td
													key={column.key}
													className={cn(
														'min-w-0 overflow-hidden pr-4 first:pl-2 last:pr-2',
														compactRows ? 'py-1.5' : 'py-4',
														column.className,
													)}
												>
													{column.render ? (
														column.render(item)
													) : (
														<span className="block truncate">
															{String(item[column.key as keyof T] ?? '')}
														</span>
													)}
												</td>
											))}
											{showActionsColumn && (
												<td
													className={actionsColumnClassName}
													onClick={(e) => {
														e.stopPropagation();
													}}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ' ') {
															e.stopPropagation();
														}
													}}
												>
													<div className="flex items-center justify-end">
														{rowActions?.render
															? rowActions.render(item)
															: rowActions?.onDelete && (
																	<Button
																		variant="ghost"
																		size="icon"
																		className="shrink-0 text-destructive-on-surface hover:bg-destructive-muted hover:text-destructive-on-surface"
																		aria-label="Verwijderen"
																		onClick={() => rowActions.onDelete?.(item)}
																	>
																		<LuTrash2
																			className="h-4 w-4"
																			aria-hidden="true"
																		/>
																	</Button>
																)}
													</div>
												</td>
											)}
										</tr>
										{isExpanded && (
											<tr key={`${rowKey}-expanded`} className="border-b last:border-0">
												<td
													colSpan={columns.length + (showActionsColumn ? 1 : 0) + 1}
													className="bg-muted/20 px-4 py-3"
												>
													{renderExpandedRow?.(item)}
												</td>
											</tr>
										)}
									</Fragment>
								);
							})
						)}
					</tbody>
				</table>
			</div>
			{paginated && (
				<div className="mt-4 flex items-center justify-between">
					<div className="text-sm text-muted-foreground">
						{effectiveTotalCount === 1
							? '1 resultaat'
							: effectiveTotalCount > 1
								? `${startIndex + 1}-${Math.min(endIndex, effectiveTotalCount)} van ${effectiveTotalCount} resultaten`
								: null}
					</div>
					<div className="flex items-center gap-4">
						<div className="flex items-center gap-2">
							<span id={rowsPerPageLabelId} className="text-sm text-muted-foreground">
								Rijen per pagina:
							</span>
							<Select
								value={String(effectiveRowsPerPage)}
								onValueChange={(value) => handleRowsPerPageChange(Number.parseInt(value, 10))}
							>
								<SelectTrigger className="h-8 w-[70px]" aria-labelledby={rowsPerPageLabelId}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="10">10</SelectItem>
									<SelectItem value="20">20</SelectItem>
									<SelectItem value="50">50</SelectItem>
									<SelectItem value="100">100</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<div className="flex items-center gap-2">
							<Button
								type="button"
								variant="outline"
								size="icon"
								className="h-8 w-8"
								aria-label="Vorige pagina"
								onClick={() => handlePageChange(Math.max(1, effectiveCurrentPage - 1))}
								disabled={effectiveCurrentPage === 1 || loading}
							>
								<LuChevronLeft className="h-4 w-4" aria-hidden="true" />
							</Button>
							<span className="text-sm text-muted-foreground">
								Pagina {effectiveCurrentPage} van {totalPages}
							</span>
							<Button
								type="button"
								variant="outline"
								size="icon"
								className="h-8 w-8"
								aria-label="Volgende pagina"
								onClick={() => handlePageChange(Math.min(totalPages, effectiveCurrentPage + 1))}
								disabled={effectiveCurrentPage === totalPages || loading}
							>
								<LuChevronRight className="h-4 w-4" aria-hidden="true" />
							</Button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
