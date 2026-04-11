import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateEmployee, archiveEmployee, Employee } from '../lib/employees.api';
import { useToast } from './use-toast'; // Adjust based on the actual toast hook location

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Employee> }) => updateEmployee(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast({
        title: 'Employee Updated',
        description: 'The employee profile has been updated successfully.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to update employee: ${(error as Error).message}`,
        variant: 'destructive',
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveEmployee(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast({
        title: 'Employee Archived',
        description: 'The employee has been marked as Terminated.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to archive employee: ${(error as Error).message}`,
        variant: 'destructive',
      });
    },
  });

  return {
    updateEmployee: updateMutation.mutate,
    updateEmployeeAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    archiveEmployee: archiveMutation.mutate,
    archiveEmployeeAsync: archiveMutation.mutateAsync,
    isArchiving: archiveMutation.isPending,
  };
}
