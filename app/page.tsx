import {Sidebar} from '@/components/sidebar';import {Topbar} from '@/components/topbar';import {Dashboard} from '@/components/dashboard';import {getDashboardData} from '@/lib/api';
export const dynamic='force-dynamic';
export default async function Home(){const data=await getDashboardData();return <div className="min-h-screen flex"><Sidebar/><main className="dashboard-page min-w-0 flex-1 w-full p-2 md:p-3 xl:p-3 pb-24 lg:pb-3"><Topbar/><Dashboard data={data}/></main></div>}
