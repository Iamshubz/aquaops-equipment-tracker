export type UserRole = 'ADMIN' | 'USER';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  sessionId: string;
  sessionExpiresAt: Date;
}
