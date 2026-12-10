import {Sidebar} from '@/components/sidebar';import {Topbar} from '@/components/topbar';import {Dashboard} from '@/components/dashboard';import {getDashboardData} from '@/lib/api';
export const dynamic='force-dynamic';
export default async function Home(){const data=await getDashboardData();return <div className="min-h-screen flex app-shell"><Sidebar/><main className="min-w-0 flex-1 p-2.5 md:p-3.5 xl:p-5 max-w-[1600px] mx-auto w-full pb-24 lg:pb-6 app-main"><Topbar/><Dashboard data={data}/></main></div>}
