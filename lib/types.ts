export type Profile = { id:string; full_name:string; avatar_url:string|null; xp:number; streak:number; created_at?:string };
export type StudySession = { id:string; user_id:string; subject:string; duration_minutes:number; completed_at:string; session_type:'pomodoro'|'stopwatch' };
export type StudyTask = { id:string; user_id:string; title:string; subject:string|null; due_date:string|null; completed:boolean; created_at?:string };
export type StudyGroup = { id:string; name:string; description:string; members_count:number; subject:string; icon:string };
export type LeaderboardEntry = { id:string; name:string; xp:number; avatar:string; rank:number };
export type DashboardData = { profile:Profile; todayMinutes:number; weeklyGoal:number; completedTasks:number; totalTasks:number; sessions:StudySession[]; tasks:StudyTask[]; groups:StudyGroup[]; leaderboard:LeaderboardEntry[] };
