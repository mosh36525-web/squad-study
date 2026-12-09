import {mockDashboard} from './mock-data';import {createClient} from './supabase/server';import type {DashboardData,StudyTask} from './types';
export async function getDashboardData():Promise<DashboardData>{const supabase=await createClient();if(!supabase)return mockDashboard;const {data:{user}}=await supabase.auth.getUser();if(!user)return mockDashboard;
const [{data:profile},{data:sessions},{data:tasks},{data:memberships},{data:leaders}]=await Promise.all([
supabase.from('profiles').select('*').eq('id',user.id).maybeSingle(),
supabase.from('study_sessions').select('*').eq('user_id',user.id).gte('completed_at',new Date(new Date().setHours(0,0,0,0)).toISOString()).order('completed_at',{ascending:false}).limit(30),
supabase.from('tasks').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30),
supabase.from('group_members').select('group:study_groups(*,group_members(count))').eq('user_id',user.id).limit(4),
supabase.from('profiles').select('id,full_name,xp').order('xp',{ascending:false}).limit(3)
]);const taskRows=(tasks||[]) as StudyTask[];const groupRows=(memberships||[]).map((x:any)=>{const g=x.group;if(!g)return null;return {...g,members_count:g.group_members?.[0]?.count||0}}).filter(Boolean);const todayMinutes=(sessions||[]).reduce((sum:number,s:any)=>sum+s.duration_minutes,0);const leaderboard=(leaders||[]).map((u:any,i:number)=>({id:u.id,name:u.full_name||'طالب',xp:u.xp||0,avatar:(u.full_name||'ط').slice(0,1),rank:i+1}));return {...mockDashboard,profile:profile||{...mockDashboard.profile,id:user.id},sessions:sessions||[],tasks:taskRows,groups:groupRows.length?groupRows:[],todayMinutes,completedTasks:taskRows.filter(t=>t.completed).length,totalTasks:taskRows.length,leaderboard:leaderboard.length?leaderboard:mockDashboard.leaderboard};}
