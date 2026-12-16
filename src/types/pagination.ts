/** Standard JSON envelope returned by get_*_paginated RPCs. */
export interface PaginatedRpcResponse<T> {
	data: T[];
	total_count: number;
	limit: number;
	offset: number;
}
