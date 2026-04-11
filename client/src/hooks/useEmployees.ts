import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchEmployees } from '../lib/employees.api';
import { useEffect } from 'react';

export interface EmployeesFilters {
  search?: string;
  department?: string[];
  status?: string[];
  employmentType?: string[];
}

export function useEmployees(filters: EmployeesFilters, page: number, pageSize: number) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['employees', filters, page, pageSize],
    queryFn: ({ signal }) => fetchEmployees({ ...filters, page, pageSize, signal }),
    staleTime: 30 * 1000,
    // Add keepPreviousData equivalent for React Query v5
    placeholderData: (previousData) => previousData,
  });

  // Prefetch next page
  useEffect(() => {
    if (query.data && query.data.count > page * pageSize) {
      queryClient.prefetchQuery({
        queryKey: ['employees', filters, page + 1, pageSize],
        queryFn: ({ signal }) => fetchEmployees({ ...filters, page: page + 1, pageSize, signal }),
        staleTime: 30 * 1000,
      });
    }
  }, [query.data, page, pageSize, filters, queryClient]);

  return query;
}
