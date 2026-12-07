import 'server-only';
import { pool } from './db';

export type ManagedCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
};
export type AccessGroupMapping = {
  access_group_id: string;
  access_group: string;
  category_id: string;
  category: string;
};

export type AccessGroup = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  all_categories: boolean;
};

export async function accessGroupManagementData() {
  const [categories, accessGroups, mappings] = await Promise.all([
    pool().query<ManagedCategory>(
      `SELECT id,name,slug,description,icon,sort_order,is_active
       FROM public.report_categories ORDER BY sort_order,name,id`,
    ),
    pool().query<AccessGroup>(
      `SELECT id,code,name,description,all_categories
       FROM public.access_groups WHERE is_active ORDER BY name,id`,
    ),
    pool().query<AccessGroupMapping>(
      `SELECT agc.access_group_id,ag.name AS access_group,
         agc.category_id,rc.name AS category
       FROM public.access_group_categories agc
       JOIN public.access_groups ag ON ag.id=agc.access_group_id
       JOIN public.report_categories rc ON rc.id=agc.category_id
       ORDER BY ag.name,rc.name`,
    ),
  ]);
  return {
    categories: categories.rows,
    accessGroups: accessGroups.rows,
    mappings: mappings.rows,
  };
}
