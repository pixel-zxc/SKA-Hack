import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Moon,
  Sun,
  Inbox,
  AlertCircle,
} from 'lucide-react';
import { errorText, type Page } from './api';
export function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/mark.svg" alt="" />
      CyberLearn
    </Link>
  );
}
export function Theme() {
  const [dark, setDark] = useState(localStorage.getItem('theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);
  return (
    <button
      type="button"
      className="icon theme"
      onClick={() => setDark(!dark)}
      title={dark ? 'Светлая тема' : 'Тёмная тема'}
      aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Busy() {
  return (
    <div className="center" role="status">
      <LoaderCircle className="animate-spin" /> Загрузка…
    </div>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  return error ? (
    <div className="error" role="alert">
      <AlertCircle size={18} />
      {errorText(error)}
    </div>
  ) : null;
}
export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="between flex-wrap">
      <div className="error grow" role="alert">
        <AlertCircle size={18} />
        {message}
      </div>
      <button className="btn outline" onClick={retry}>
        Повторить
      </button>
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="center card">
      <Inbox />
      {children}
    </div>
  );
}
export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft size={17} />
      {children}
    </Link>
  );
}
export function Header({ title, sub, extra }: { title: string; sub?: string; extra?: ReactNode }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {extra}
    </div>
  );
}
export function Pager<T>({ data, set }: { data?: Page<T>; set: (p: number) => void }) {
  if (!data || data.total <= data.size) return null;
  return (
    <div className="pager">
      <button
        className="icon"
        aria-label="Назад"
        disabled={!data.page}
        onClick={() => set(data.page - 1)}
      >
        <ChevronLeft />
      </button>
      {data.page + 1} из {Math.ceil(data.total / data.size)}
      <button
        className="icon"
        aria-label="Вперёд"
        disabled={(data.page + 1) * data.size >= data.total}
        onClick={() => set(data.page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
export function Bar({ percent }: { percent: number }) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: percent + '%' }} />
    </div>
  );
}
