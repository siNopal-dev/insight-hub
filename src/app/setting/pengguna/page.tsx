import { pageUser } from '@/lib/auth';
import { userManagementData, listAllDepartments } from '@/lib/user-management';
import { Shell } from '@/components/shell';
import { UserSettings } from '@/components/user-settings';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Kelola Pengguna' };

export default async function UsersPage() {
  const user = await pageUser(true);
  const [data, allDepartments] = await Promise.all([userManagementData(), listAllDepartments()]);
  return (
    <Shell user={user} settings>
      <UserSettings currentUserId={user.id} {...data} allDepartments={allDepartments} />
    </Shell>
  );
}
