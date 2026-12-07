import { randomUUID } from 'node:crypto';
import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { hashPassword } from '@/lib/passwords';
import { rateLimit } from '@/lib/rate-limit';
import { createUserSchema } from '@/lib/validation';
import { userManagementData } from '@/lib/user-management';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireSession(true);
    const { listAllDepartments } = await import('@/lib/user-management');
    const data = await userManagementData();
    const allDepartments = await listAllDepartments();
    return reply({ ...data, allDepartments });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = createUserSchema.parse(raw);
    const passwordHash = await hashPassword(data.password);
    const id = randomUUID();
    await transaction(async (db) => {
      if (data.departmentId) {
        const result = await db.query(
          'SELECT 1 FROM public.departments WHERE id=$1 AND is_active FOR SHARE',
          [data.departmentId],
        );
        if (!result.rowCount) throw new HttpError(400, 'Pilih departemen yang aktif.');
      }
      if (data.accessGroupId) {
        const result = await db.query(
          'SELECT 1 FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
          [data.accessGroupId],
        );
        if (!result.rowCount) throw new HttpError(400, 'Pilih grup akses yang aktif.');
      }
      try {
        await db.query(
          `INSERT INTO public.profiles
           (id,username,full_name,role,department_id,access_group_id,is_active,password_hash,created_at,updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,true,$7,now(),now())`,
          [
            id,
            data.username,
            data.fullName,
            data.role,
            data.departmentId,
            data.accessGroupId,
            passwordHash,
          ],
        );
      } catch (e) {
        if ((e as { code?: string }).code === '23505')
          throw new HttpError(409, 'Username sudah digunakan.');
        throw e;
      }
    });
    return reply({ ok: true, id }, 201);
  } catch (e) {
    return failure(e);
  }
}
