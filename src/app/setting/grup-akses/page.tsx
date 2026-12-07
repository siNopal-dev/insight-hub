import { pageUser } from '@/lib/auth';
import { accessGroupManagementData } from '@/lib/access-management';
import { Shell } from '@/components/shell';
import { AccessGroupSettings } from '@/components/access-group-settings';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Kelola Grup Akses' };

export default async function AccessGroupPage() {
  const user = await pageUser(true);
  const data = await accessGroupManagementData();
  return (
    <Shell user={user} settings>
      <AccessGroupSettings {...data} />
    </Shell>
  );
}
