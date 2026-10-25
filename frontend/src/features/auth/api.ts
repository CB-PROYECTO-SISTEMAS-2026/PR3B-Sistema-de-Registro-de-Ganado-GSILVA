import { apiFetch } from "@/lib/api/client";
import type {
  AuthResponse,
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  SignupPayload,
  UpdateProfilePayload,
} from "./types";

export function loginRequest(payload: LoginPayload) {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function signupRequest(payload: SignupPayload) {
  return apiFetch<AuthResponse>("/auth/signup", {
    method: "POST",
    body: payload,
  });
}

export function forgotPasswordRequest(email: string) {
  return apiFetch<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export function resetPasswordRequest(token: string, newPassword: string) {
  return apiFetch<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: { token, newPassword },
  });
}

export function cancelResetRequest(token: string) {
  return apiFetch<{ message: string }>("/auth/cancel-reset", {
    method: "POST",
    body: { token },
  });
}

export function changePasswordRequest(
  token: string,
  payload: ChangePasswordPayload,
) {
  return apiFetch<{ message: string }>("/auth/change-password", {
    method: "PATCH",
    body: payload,
    token,
  });
}
export function updateProfileRequest(
  token: string,
  payload: UpdateProfilePayload,
) {
  return apiFetch<{ message: string; user: AuthUser }>("/auth/me", {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function updateUserVaccinesRequest(token: string, vaccines: string[]) {
  return apiFetch<{ message: string; user: AuthUser }>('/auth/me/vaccines', {
    method: 'PATCH',
    body: { vaccines },
    token,
  });
}
export function getCurrentUser(token: string) {
  return apiFetch<AuthUser>("/auth/me", { token });
}

export function refreshRequest() {
  return apiFetch<AuthResponse>("/auth/refresh", { method: "POST" });
}

export function logoutRequest() {
  return apiFetch<{ message: string }>("/auth/logout", { method: "POST" });
}
