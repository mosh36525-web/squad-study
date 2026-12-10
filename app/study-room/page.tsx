import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { StudyRoomPanel } from '@/components/study-room-panel';
import { getDashboardData } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function StudyRoom() {
  const data = await getDashboardData();
  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-3 md:p-6 max-w-[1500px] mx-auto w-full pb-24 lg:pb-6">
        <Topbar />
        <div className="mb-4">
          <h1 className="text-xl font-extrabold">غرفة المذاكرة</h1>
          <p className="muted text-xs mt-1">
            اختر وضع التركيز أو الاستراحة، حدّد مادتك، واحفظ جلساتك لكسب نقاط XP.
          </p>
        </div>
        <StudyRoomPanel data={data} />
      </main>
    </div>
  );
}