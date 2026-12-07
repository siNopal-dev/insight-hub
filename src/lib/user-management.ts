import 'server-only';
import { pool } from './db';

export type ManagedUser = {
  id: string;
  username: string;
  full_name: string;
  role: 'admin' | 'user';
  department_id: string | null;
  department: string | null;
  access_group_id: string | null;
  access_group: string | null;
  is_active: boolean;
  has_password: boolean;
};
export type Choice = { id: string; name: string };
export type ManagedDepartment = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
};

export async function userManagementData() {
  const [users, departments, accessGroups] = await Promise.all([
    pool().query<ManagedUser>(
      `SELECT p.id,p.username,p.full_name,p.role,p.department_id,d.name AS department,
        p.access_group_id,g.name AS access_group,p.is_active,
        (p.password_hash IS NOT NULL) AS has_password
       FROM public.profiles p
       LEFT JOIN public.departments d ON d.id=p.department_id
       LEFT JOIN public.access_groups g ON g.id=p.access_group_id
       ORDER BY p.is_active DESC,p.full_name,p.username,p.id`,
    ),
    pool().query<Choice>('SELECT id,name FROM public.departments WHERE is_active ORDER BY name,id'),
    pool().query<Choice>(
      'SELECT id,name FROM public.access_groups WHERE is_active ORDER BY name,id',
    ),
  ]);
  return {
    users: users.rows,
    departments: departments.rows,
    accessGroups: accessGroups.rows,
  };
}

export async function listAllDepartments() {
  const { rows } = await pool().query<ManagedDepartment>(
    `SELECT id,name,description,is_active
     FROM public.departments ORDER BY is_active DESC,name,id`,
  );
  return rows;
}
