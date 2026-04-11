import { useQuery } from '@tanstack/react-query';
import { fetchEmployeeById } from '../lib/employees.api';

export function useEmployeeProfile(id: string | null) {
  return useQuery({
    queryKey: ['employee', id],
    queryFn: ({ signal }) => fetchEmployeeById(id as string, signal),
    enabled: !!id,
    staleTime: 60 * 1000, // 60 seconds
  });
}
