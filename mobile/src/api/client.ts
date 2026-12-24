import axios from 'axios';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:3000/api';

let inMemoryJwtToken: string | null = null;

export function setMobileAuthToken(token: string | null): void {
  inMemoryJwtToken = token;
}

export const mobileApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

mobileApi.interceptors.request.use((config) => {
  if (inMemoryJwtToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryJwtToken}`;
  }
  return config;
});

export interface MobileLoginResponse {
  token: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    role: 'student' | 'admin' | 'trainer';
    campusId: string;
    campusName: string;
    mobileNumber: string;
    studentProfile?: {
      studentId: string;
      courseName: string;
      batchNumber: string;
      classTiming: string;
    } | null;
  };
}

export interface MobileComplaintInput {
  title: string;
  category: string;
  description: string;
  complaintDate: string;
  preferredContactMethod: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  campusId: string;
  courseName: string;
  batchNumber: string;
  classTiming: string;
  isAnonymous?: boolean;
  trainerUserId?: string;
  trainerName?: string;
  classSession?: string;
  specificIssue?: string;
}

export async function loginStudent(email: string, password: string): Promise<MobileLoginResponse> {
  const { data } = await mobileApi.post<MobileLoginResponse>('/auth/login', {
    email,
    password,
  });
  setMobileAuthToken(data.token);
  return data;
}

export async function submitMobileComplaint(payload: MobileComplaintInput) {
  const { data } = await mobileApi.post('/complaints', payload);
  return data.complaint;
}

export async function fetchMyComplaints() {
  const { data } = await mobileApi.get('/complaints?pageSize=30');
  return data.items;
}

export async function fetchMyNotifications() {
  const { data } = await mobileApi.get('/notifications');
  return data;
}

export async function registerDevicePushToken(
  expoPushToken: string,
  platform: 'ios' | 'android' | 'web'
) {
  const { data } = await mobileApi.post('/mobile/push-token', {
    expoPushToken,
    platform,
  });
  return data;
}
