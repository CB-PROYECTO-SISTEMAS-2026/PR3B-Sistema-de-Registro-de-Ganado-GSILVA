export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  secondName: string | null;
  lastName: string;
  role: string;
  farmId?: string;
  appliedVaccines?: string[];
  permissions?: string[];
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  firstName: string;
  secondName?: string;
  lastName: string;
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  firstName: string;
  secondName?: string;
  lastName: string;
  email: string;
  currentPassword?: string;
}
