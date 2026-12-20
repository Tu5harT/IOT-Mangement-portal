export type UserRole = 'admin' | 'user';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiError {
  message: string;
  errors?: ApiFieldError[];
}
