import { supabase } from './supabase';

export interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  department?: string;
  role?: string;
  employment_type?: string;
  status?: string;
  is_online?: boolean;
  performance_score?: number;
  join_date?: string;
  manager_id?: string;
  created_at: string;
  updated_at: string;
}

export async function fetchEmployees(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  department?: string[];
  status?: string[];
  employmentType?: string[];
  signal?: AbortSignal;
}) {
  const { page = 1, pageSize = 10, search, department, status, employmentType, signal } = params;
  
  let query = supabase
    .from('employees')
    .select('*', { count: 'exact' });

  if (search) {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,employee_code.ilike.%${search}%`);
  }

  if (department && department.length > 0) {
    query = query.in('department', department);
  }

  if (status && status.length > 0) {
    query = query.in('status', status);
  }

  if (employmentType && employmentType.length > 0) {
    query = query.in('employment_type', employmentType);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  query = query.range(from, to).order('created_at', { ascending: false });

  const { data, count, error } = await query;
  
  if (error) throw error;

  return { 
    data: data as Employee[], 
    count: count || 0
  };
}

export async function fetchEmployeeById(id: string, signal?: AbortSignal) {
  let query = supabase
    .from('employees')
    .select(`
      *,
      employee_timeline (*),
      employee_skills (*)
    `)
    .eq('id', id)
    .single();

  const { data, error } = await query;
  
  if (error) throw error;
  return data;
}

export async function updateEmployee(id: string, payload: Partial<Employee>) {
  const { data, error } = await supabase
    .from('employees')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select();
    
  if (error) throw error;
  return data;
}

export async function archiveEmployee(id: string) {
  return updateEmployee(id, { status: 'Terminated' });
}
