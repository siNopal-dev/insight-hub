import { z } from 'zod';
import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { hashPassword } from '@/lib/passwords';
import { rateLimit } from '@/lib/rate-limit';
import { updateUserSchema } from '@/lib/validation';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const id = z.uuid().parse((await context.params).id);
    const data = updateUserSchema.parse(raw);
    const passwordHash = data.password ? await hashPassword(data.password) : null;
    await transaction(async (db) => {
      // Serialize admin mutations, including checks that at least one active admin remains.
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284002]);
      const result = await db.query<{
        role: string;
        is_active: boolean;
        department_id: string | null;
        access_group_id: string | null;
        password_hash: string | null;
      }>(
        'SELECT role,is_active,department_id,access_group_id,password_hash FROM public.profiles WHERE id=$1 FOR UPDATE',
        [id],
      );
      const current = result.rows[0];
      if (!current) throw new HttpError(404, 'Pengguna tidak ditemukan.');
      if (data.isActive && !current.password_hash && !passwordHash)
        throw new HttpError(400, 'Tetapkan password sebelum mengaktifkan pengguna.');
      if (id === session.user.id && (!data.isActive || data.role !== 'admin'))
        throw new HttpError(
          400,
          'Anda tidak dapat menonaktifkan atau menurunkan role akun sendiri.',
        );
      if (
        current.is_active &&
        current.role === 'admin' &&
        (!data.isActive || data.role !== 'admin')
      ) {
        const admins = await db.query<{ total: string }>(
          "SELECT count(*)::text AS total FROM public.profiles WHERE is_active AND role='admin'",
        );
        if (Number(admins.rows[0].total) <= 1)
          throw new HttpError(400, 'Setidaknya satu admin aktif harus tersedia.');
      }
      if (data.departmentId && data.departmentId !== current.department_id) {
        const department = await db.query(
          'SELECT 1 FROM public.departments WHERE id=$1 AND is_active FOR SHARE',
          [data.departmentId],
        );
        if (!department.rowCount) throw new HttpError(400, 'Pilih departemen yang aktif.');
      }
      if (data.accessGroupId && data.accessGroupId !== current.access_group_id) {
        const group = await db.query(
          'SELECT 1 FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
          [data.accessGroupId],
        );
        if (!group.rowCount) throw new HttpError(400, 'Pilih grup akses yang aktif.');
      }
      try {
        await db.query(
          `UPDATE public.profiles SET username=$2,full_name=$3,role=$4,department_id=$5,
           access_group_id=$6,is_active=$7,password_hash=COALESCE($8,password_hash),
           updated_at=now() WHERE id=$1`,
          [
            id,
            data.username,
            data.fullName,
            data.role,
            data.departmentId,
            data.accessGroupId,
            data.isActive,
            passwordHash,
          ],
        );
      } catch (e) {
        if ((e as { code?: string }).code === '23505')
          throw new HttpError(409, 'Username sudah digunakan.');
        throw e;
      }
      if (passwordHash || !data.isActive)
        await db.query('DELETE FROM insight_hub_private.sessions WHERE user_id=$1', [id]);
    });
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const id = z.uuid().parse((await context.params).id);
    if (id === session.user.id)
      throw new HttpError(400, 'Anda tidak dapat menghapus akun sendiri.');
    await transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284002]);
      const result = await db.query<{ role: string; is_active: boolean }>(
        'SELECT role,is_active FROM public.profiles WHERE id=$1 FOR UPDATE',
        [id],
      );
      const current = result.rows[0];
      if (!current) throw new HttpError(404, 'Pengguna tidak ditemukan.');
      if (current.role === 'admin' && current.is_active) {
        const admins = await db.query<{ total: string }>(
          "SELECT count(*)::text AS total FROM public.profiles WHERE is_active AND role='admin'",
        );
        if (Number(admins.rows[0].total) <= 1)
          throw new HttpError(400, 'Setidaknya satu admin aktif harus tersedia.');
      }
      await db.query('UPDATE public.profiles SET is_active=false,updated_at=now() WHERE id=$1', [
        id,
      ]);
      await db.query('DELETE FROM insight_hub_private.sessions WHERE user_id=$1', [id]);
    });
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
