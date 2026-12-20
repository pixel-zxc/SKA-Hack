import axios from 'axios';
import { QueryClient, useQuery, useMutation } from '@tanstack/react-query';
export type User = {
  id: number;
  name: string;
  email: string;
  role: 'USER' | 'TEACHER' | 'ADMIN';
  points: number;
  lastLessonId: number | null;
  lastActive: string;
};
export type Progress = {
  user: User;
  lessons: number[];
  total: number;
  percent: number;
  tasks: number;
  scenarios: number[];
  tests: { testId: number; active: number | null; tries: number; best: number | null }[];
};
export type Course = { id: number; title: string; description: string };
export type Section = Course & { courseId: number };
export type Lesson = { id: number; title: string; sectionId: number; minutes: number; content: string };
export type Test = Course & { sectionId: number; total: number; maxAttempts: number };
export type Badge = { id: number; code: string; title: string; description: string; awarded?: string };
export type Page<T> = { items: T[]; total: number; page: number; size: number };
export type Certificate = { name: string; title: string; issued: string; number: string };
export type Session = { accessToken: string; user: User };
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 }, mutations: { retry: false } },
});
// In IDEA the browser connects to the loopback-only API directly.
const localApi = import.meta.env.VITE_LOCAL_API === 'true';
export const api = axios.create({
  baseURL: localApi ? 'http://localhost:8090/api' : '/api',
  withCredentials: localApi,
  headers: { 'X-CyberLearn': '1' },
  timeout: 15000,
});
let token = '';
export function setToken(value: string) {
  token = value;
}
let refreshing: Promise<Session> | undefined;
export async function refresh(): Promise<Session> {
  if (!refreshing) {
    const work = async () => {
      const { data } = await api.post<Session>('/auth/refresh');
      setToken(data.accessToken);
      return data;
    };
    refreshing = Promise.resolve(
      navigator.locks ? navigator.locks.request('cyberlearn-session', work) : work(),
    ).finally(() => (refreshing = undefined));
  }
  return refreshing;
}
api.interceptors.request.use((c) => {
  if (token && !c.url?.startsWith('/auth/')) c.headers.Authorization = 'Bearer ' + token;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const c = e.config;
    if (e.response?.status === 401 && c && !c.url.startsWith('/auth/') && !c.retried && token) {
      c.retried = true;
      try {
        if (c.headers.Authorization === 'Bearer ' + token) await refresh();
      } catch (err) {
        setToken('');
        client.clear();
        window.dispatchEvent(new Event('signedout'));
        throw err;
      }
      return api.request(c);
    }
    throw e;
  },
);
export const errorText = (e: unknown) =>
  axios.isAxiosError(e)
    ? (e.response?.data?.message ??
      (
        {
          401: 'Войдите снова',
          403: 'Недостаточно прав',
          404: 'Материал недоступен',
          429: 'Повторите попытку через минуту',
        } as Record<number, string>
      )[e.response?.status || 0] ??
      'Не удалось связаться с сервером. Попробуйте ещё раз.')
    : e instanceof Error
      ? e.message
      : 'Произошла ошибка';
export const get = async <T>(path: string) => (await api.get<T>(path)).data;
export function useData<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => get<T>(path), enabled });
}
export function useAction<T, V = void>(
  fn: (v: V) => Promise<T>,
  after?: (data: T) => void,
  editorial = false,
) {
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      after?.(data);
      const changes = [
        '/progress/',
        '/achievements/me',
        '/leaderboard',
        '/certificates/me',
        '/phishing/history',
      ];
      return client.invalidateQueries({
        predicate: (q) =>
          editorial || changes.some((prefix) => String(q.queryKey[0]).startsWith(prefix)),
      });
    },
  });
}
export const date = (s: string) =>
  new Date(s).toLocaleDateString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric' });
export const decl = (n: number, s: string, f: string, m: string) =>
  n + ' ' + (n % 100 >= 11 && n % 100 <= 14 ? m : n % 10 === 1 ? s : n % 10 >= 2 && n % 10 <= 4 ? f : m);
