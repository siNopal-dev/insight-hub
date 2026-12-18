import { z } from 'zod';
export function allowedEmbedHosts(value = process.env.REPORT_EMBED_HOSTS || 'app.powerbi.com') {
  return value
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter((x) => /^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/.test(x));
}
export function validEmbedUrl(value: string, hosts = allowedEmbedHosts()) {
  try {
    const u = new URL(value);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.includes(u.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}
export const loginSchema = z
  .object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(256) })
  .strict();
const profileFields = {
  username: z.string().trim().min(1, 'Username wajib diisi.').max(100),
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi.').max(160),
  role: z.enum(['admin', 'user']),
  departmentId: z.uuid().nullable(),
  accessGroupId: z.uuid().nullable(),
};
export const createUserSchema = z
  .object({ ...profileFields, password: z.string().min(5).max(128) })
  .strict();
export const updateUserSchema = z
  .object({
    ...profileFields,
    password: z.union([z.literal(''), z.string().min(5).max(128)]),
    isActive: z.boolean(),
  })
  .strict();
export const departmentSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama departemen wajib diisi.').max(100),
    description: z.string().trim().max(500),
  })
  .strict();
const categoryName = z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100);
const categorySlug = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug harus huruf kecil dan strip, contoh: cost-control');
export const categorySchema = z
  .object({
    name: categoryName,
    slug: categorySlug,
    description: z.string().trim().max(500),
    icon: z.string().trim().max(10),
    accessGroupId: z.uuid(),
  })
  .strict();
export const updateCategorySchema = z
  .object({
    name: categoryName,
    slug: categorySlug,
    accessGroupId: z.uuid(),
    originalAccessGroupId: z.uuid(),
  })
  .strict();
export const accessGroupMappingSchema = z
  .object({
    accessGroupId: z.uuid(),
    categoryId: z.uuid(),
  })
  .strict();
export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama departemen wajib diisi.').max(100),
    description: z.string().trim().max(500),
    isActive: z.boolean(),
  })
  .strict();
export const reportSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(1, 'Judul wajib diisi.').max(160),
    categoryId: z.uuid(),
    description: z.string().trim().max(1000),
    embedUrl: z
      .string()
      .trim()
      .max(2048)
      .refine((v) => validEmbedUrl(v), 'Gunakan URL HTTPS dari domain Power BI yang diizinkan.'),
  })
  .strict();
export function filterReports<T extends { title: string; category: string; description: string }>(
  reports: T[],
  category: string,
  keyword: string,
) {
  const query = keyword.trim().toLocaleLowerCase('id');
  return reports.filter(
    (r) =>
      (category === 'all' || category === r.category) &&
      `${r.title} ${r.description || ''}`.toLocaleLowerCase('id').includes(query),
  );
}
