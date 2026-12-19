import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Routes,
  Route,
  useLocation,
  useNavigate,
  Outlet,
} from 'react-router-dom';
import { useEffect, useState, type FormEvent } from 'react';
import { QueryClientProvider, useMutation } from '@tanstack/react-query';
import {
  Home as House,
  BookOpen,
  FlaskConical,
  Trophy,
  UserRound,
  GraduationCap,
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  Play,
  LogOut,
  Star,
} from 'lucide-react';
import { api, client, refresh, setToken, type Session, useData, type Progress } from './api';
import { Busy, ErrorBox, Theme, Logo } from './shared';
import { Cards } from './cards';
import { Home, Learn, Reader } from './learn';
import { Practice, Simulator, Quiz } from './practice';
import { Profile, Leaderboard, Verify } from './profile';
import { Studio } from './studio';
import '@fontsource-variable/manrope';
import './style.css';

function Login({ accept }: { accept: (s: Session) => void }) {
  const [signup, setSignup] = useState(false),
    [show, setShow] = useState(false);
  const config = useData<{ demo: boolean }>('/auth/config');
  const login = useMutation({
    mutationFn: async ({
      route,
      body,
    }: {
      route: string;
      body?: Record<string, FormDataEntryValue>;
    }) => {
      if (body?.name !== undefined && !String(body.name).trim()) throw new Error('Введите имя');
      if (body && new TextEncoder().encode(String(body.password)).length > 72)
        throw new Error('Пароль должен занимать не более 72 байт');
      return (await api.post<Session>('/auth/' + route, body)).data;
    },
    onSuccess: accept,
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    login.mutate({
      route: signup ? 'register' : 'login',
      body: Object.fromEntries(new FormData(e.currentTarget)),
    });
  }
  return (
    <div className="auth">
      <div className="auth-brand">
        <Logo />
      </div>
      <div className="auth-theme">
        <Theme />
      </div>
      <div className="intro">
        <div className="intro-art">
          <img src="/security.svg" alt="" />
        </div>
        <h1>
          Кибербезопасность
          <br />
          <span>шаг за шагом</span>
        </h1>
        <p>
          Учитесь защищать свои данные на практике.
          <br />
          Короткие уроки, тесты и симуляции фишинга.
        </p>
      </div>
      <div className="auth-side">
        <div className="login">
          <h1>{signup ? 'Создать аккаунт' : 'С возвращением!'}</h1>
          <p>{signup ? 'Начните обучение бесплатно' : 'Войдите, чтобы продолжить обучение'}</p>
          <div className="switcher">
            {['Вход', 'Регистрация'].map((l, i) => (
              <button
                key={i}
                className={+signup === i ? 'on' : ''}
                disabled={login.isPending}
                onClick={() => {
                  setSignup(!!i);
                  setShow(false);
                  login.reset();
                }}
              >
                {l}
              </button>
            ))}
          </div>
          <form onSubmit={submit} key={String(signup)}>
            {signup && (
              <label>
                Имя
                <div className="input">
                  <UserRound />
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    placeholder="Ваше имя"
                  />
                </div>
              </label>
            )}
            <label>
              Электронная почта
              <div className="input">
                <Mail />
                <input
                  name="email"
                  type="email"
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </div>
            </label>
            <label>
              Пароль
              <div className="input">
                <LockKeyhole />
                <input
                  name="password"
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  type={show ? 'text' : 'password'}
                  placeholder={signup ? 'Не менее 10 символов' : 'Введите пароль'}
                  minLength={signup ? 10 : 1}
                  maxLength={72}
                  required
                />
                <button
                  type="button"
                  aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            <ErrorBox error={login.error} />
            <button className="btn primary" disabled={login.isPending}>
              {login.isPending ? 'Подождите…' : signup ? 'Зарегистрироваться' : 'Войти'} <ArrowRight />
            </button>
          </form>
          {config.data?.demo && (
            <>
              <div className="divide">или</div>
              <button
                className="btn outline demo"
                disabled={login.isPending}
                onClick={() => login.mutate({ route: 'demo' })}
              >
                <Play /> Войти в деморежиме
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
const tabs = [
  ['/', 'Главная', House],
  ['/learn', 'Обучение', BookOpen],
  ['/practice', 'Практика', FlaskConical],
  ['/rating', 'Рейтинг', Trophy],
  ['/profile', 'Профиль', UserRound],
  ['/studio', 'Управление', GraduationCap],
] as const;
function Layout({ exit }: { exit: () => void }) {
  const progress = useData<Progress>('/progress/me');
  const logout = useMutation({ mutationFn: () => api.post('/auth/logout'), onSuccess: exit });
  if (!progress.data)
    return progress.error ? (
      <div className="center">
        <ErrorBox error={progress.error} />
        <button className="btn outline" onClick={() => progress.refetch()}>
          Повторить
        </button>
      </div>
    ) : (
      <Busy />
    );
  const u = progress.data.user;
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Logo />
          <nav>
            {tabs
              .filter(([url]) => url !== '/studio' || u.role !== 'USER')
              .map(([url, label, Icon]) => (
                <NavLink key={url} to={url}>
                  <Icon />
                  {label}
                </NavLink>
              ))}
          </nav>
          <div className="tools">
            <Link to="/rating" className="points" title="Баллы">
              <Star />
              {u.points}
            </Link>
            <Theme />
            <Link className="avatar" to="/profile" title={u.name}>
              {u.name[0].toUpperCase()}
            </Link>
            <button
              className="icon"
              title="Выйти"
              aria-label="Выйти"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <ErrorBox error={logout.error || progress.error} />
        <Outlet context={progress.data} />
      </main>
    </>
  );
}
function App() {
  const [logged, setLogged] = useState<boolean | null>(null);
  const { pathname } = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    function out() {
      setLogged(false);
    }
    window.addEventListener('signedout', out);
    client
      .fetchQuery({
        queryKey: ['/auth/config'],
        queryFn: async () => (await api.get<{ session: boolean }>('/auth/config')).data,
      })
      .then((c) => (c.session ? refresh().then(() => setLogged(true)) : out()))
      .catch(out);
    return () => window.removeEventListener('signedout', out);
  }, []);
  function exit() {
    setToken('');
    client.clear();
    setLogged(false);
    nav('/', { replace: true });
  }
  if (pathname.startsWith('/verify/'))
    return (
      <Routes>
        <Route path="/verify/:number" element={<Verify />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  if (logged === null) return <Busy />;
  if (!logged)
    return (
      <Login
        accept={(s) => {
          client.clear();
          setToken(s.accessToken);
          setLogged(true);
        }}
      />
    );
  return (
    <Routes>
      <Route element={<Layout exit={exit} />}>
        <Route index element={<Home />} />
        <Route path="learn/cards" element={<Cards />} />
        <Route path="learn" element={<Learn />} />
        <Route path="learn/section/:id" element={<Learn />} />
        <Route path="learn/lesson/:id" element={<Reader key={pathname} />} />
        <Route path="practice" element={<Practice />} />
        <Route path="practice/simulator" element={<Simulator />} />
        <Route path="practice/attempt/:id" element={<Quiz key={pathname} />} />
        <Route path="rating" element={<Leaderboard />} />
        <Route path="profile" element={<Profile />} />
        <Route path="studio" element={<Studio />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
