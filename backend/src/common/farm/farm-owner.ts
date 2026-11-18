export function farmOwnerId(user: {
  id: string;
  role: string;
  userId?: string | null;
}): string {
  return user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
}
