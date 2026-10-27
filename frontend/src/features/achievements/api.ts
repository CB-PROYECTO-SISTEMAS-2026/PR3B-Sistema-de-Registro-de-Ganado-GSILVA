import { apiFetch } from "@/lib/api/client";
export interface Achievement { id: string; title: string; description: string; goal: number; progress: number; percent: number; complete: boolean }
export interface AchievementSummary { achievements: Achievement[]; completed: number; total: number; calculatedAt: string; note: string }
export function getAchievements(token: string) { return apiFetch<AchievementSummary>("/achievements", { token }); }
