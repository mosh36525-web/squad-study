import type { DashboardData } from './types';
export const mockDashboard: DashboardData = {
  profile:{id:'demo-user',full_name:'أحمد محمد',avatar_url:null,xp:2850,streak:12}, todayMinutes:120, weeklyGoal:75, completedTasks:4, totalTasks:6,
  sessions:[
    {id:'s1',user_id:'demo-user',subject:'الرياضيات',duration_minutes:25,completed_at:new Date().toISOString(),session_type:'pomodoro'},
    {id:'s2',user_id:'demo-user',subject:'الفيزياء',duration_minutes:45,completed_at:new Date().toISOString(),session_type:'stopwatch'}
  ],
  tasks:[
    {id:'t1',user_id:'demo-user',title:'مراجعة قوانين التفاضل',subject:'الرياضيات',due_date:new Date().toISOString(),completed:true},
    {id:'t2',user_id:'demo-user',title:'حل مسائل الفصل الثالث',subject:'الفيزياء',due_date:new Date().toISOString(),completed:true},
    {id:'t3',user_id:'demo-user',title:'تلخيص المحاضرة الخامسة',subject:'الكيمياء',due_date:new Date().toISOString(),completed:false},
    {id:'t4',user_id:'demo-user',title:'اختبار ذاتي في التكامل',subject:'الرياضيات',due_date:new Date().toISOString(),completed:false}
  ],
  groups:[{id:'g1',name:'عباقرة الرياضيات',description:'نحل المسائل الصعبة معاً',members_count:128,subject:'الرياضيات',icon:'∑'},{id:'g2',name:'رحلة الفيزياء',description:'من المفاهيم إلى التطبيق',members_count:86,subject:'الفيزياء',icon:'⚛'}],
  leaderboard:[{id:'u1',name:'أحمد محمد',xp:12500,avatar:'أ',rank:1},{id:'u2',name:'علي حسن',xp:11200,avatar:'ع',rank:2},{id:'u3',name:'محمد خالد',xp:10800,avatar:'م',rank:3}]
};
