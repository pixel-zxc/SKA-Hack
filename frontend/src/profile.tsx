import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  Medal,
  ChevronRight,
  Pencil,
  Check,
  LockKeyhole,
  Printer,
  ArrowUpRight,
  Award,
  Star,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Rocket,
  Target,
  X,
} from 'lucide-react';
import {
  api,
  useAction,
  useData,
  decl,
  date,
  type Page,
  type Progress,
  type Certificate,
  type Badge,
} from './api';
import { QuickGuide } from './guide';
import { Logo, Theme, Bar, Busy, Empty, ErrorBox, LoadError, Header, Pager } from './shared';
type Result = {
  id: number;
  title: string;
  finished: string;
  score: number;
  maximum: number;
  total: number;
  hits: number;
};
type Position = {
  id: number;
  name: string;
  points: number;
  position: number;
  tasks: number;
  score: number;
};
export function Badges({ compact = false }: { compact?: boolean }) {
  const all = useData<Badge[]>('/achievements'),
    earned = useData<Badge[]>('/achievements/me');
  if (!all.data || !earned.data)
    return all.error || earned.error ? <ErrorBox error={all.error || earned.error} /> : <Busy />;
  const owned = new Set(earned.data.map((b) => b.id));
  const badges = [...all.data].sort((a, b) => Number(owned.has(b.id)) - Number(owned.has(a.id)));
  return (
    <div className="card badges">
      {badges.slice(0, compact ? 3 : undefined).map((b) => {
        const got = owned.has(b.id),
          Icon =
            (
              {
                START: Rocket,
                LESSON: BookOpen,
                SECTION: Medal,
                FIVE: Target,
                PERFECT: Star,
                GRAD: GraduationCap,
              } as Record<string, typeof Star>
            )[b.code] || Award;
        return (
          <div className={'badge ' + (got ? '' : 'locked')} key={b.id}>
            <span className="tile">
              <Icon />
            </span>
            <div>
              <h3>
                {b.title} {!got && <LockKeyhole size={13} aria-label="Закрыто" />}
              </h3>
              <div className="small">{b.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function Profile() {
  const p = useOutletContext<Progress>(),
    u = p.user,
    [edit, setEdit] = useState(false),
    [name, setName] = useState(u.name),
    [page, setPage] = useState(0);
  const change = useAction(
    () => api.put('/users/me', { name: name.trim() }),
    () => setEdit(false),
  );
  const history = useData<Page<Result>>('/progress/me/history?page=' + page + '&size=5'),
    cert = useData<Certificate[]>('/certificates/me');
  return (
    <>
      <Header title="Профиль" extra={<QuickGuide />} />
      <div className="card padded">
        <div className="line">
          <div className="avatar large">{u.name[0].toUpperCase()}</div>
          <div className="grow">
            {edit ? (
              <form
                className="line"
                onSubmit={(e) => {
                  e.preventDefault();
                  change.mutate();
                }}
              >
                <input
                  autoFocus
                  aria-label="Имя"
                  required
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                />
                <button
                  className="icon"
                  aria-label="Сохранить имя"
                  disabled={!name.trim() || change.isPending}
                >
                  <Check />
                </button>
                <button
                  type="button"
                  className="icon"
                  aria-label="Отменить"
                  onClick={() => setEdit(false)}
                >
                  <X />
                </button>
              </form>
            ) : (
              <div className="line">
                <h2>{u.name}</h2>
                <button
                  className="icon"
                  aria-label="Изменить имя"
                  onClick={() => {
                    setName(u.name);
                    setEdit(true);
                  }}
                >
                  <Pencil />
                </button>
              </div>
            )}
            <p>
              {u.email} ·{' '}
              {u.role === 'USER' ? 'Ученик' : u.role === 'TEACHER' ? 'Преподаватель' : 'Администратор'}
            </p>
          </div>
        </div>
        <ErrorBox error={change.error} />
        <div className="metrics">
          <div>
            <strong>{p.percent}%</strong>Прогресс
          </div>
          <div>
            <strong>
              {p.lessons.length} / {p.total}
            </strong>
            Уроки
          </div>
          <div>
            <strong>{p.tasks}</strong>Задания
          </div>
          <div>
            <strong>{u.points}</strong>Баллы
          </div>
        </div>
        <Bar percent={p.percent} />
      </div>
      <div className="subhead">
        <h2>Достижения</h2>
      </div>
      <Badges />
      <div className="subhead">
        <h2>История тестов</h2>
      </div>
      {history.isPending ? (
        <Busy />
      ) : history.isError ? (
        <LoadError message="Не удалось загрузить историю." retry={() => history.refetch()} />
      ) : history.data.items.length ? (
        <div className="card list">
          {history.data.items.map((h) => (
            <Link className="row" key={h.id} to={'/practice/attempt/' + h.id}>
              <div className="grow">
                <h3>{h.title}</h3>
                <p>
                  {date(h.finished)} · {h.score} из {h.maximum} баллов
                </p>
              </div>
              <b>{Math.floor((h.hits / h.total) * 100)}%</b>
              <ChevronRight />
            </Link>
          ))}
          <Pager data={history.data} set={setPage} />
        </div>
      ) : (
        <Empty>Вы пока не завершили ни одного теста</Empty>
      )}
      <div className="subhead">
        <h2>Сертификаты</h2>
      </div>
      <ErrorBox error={cert.error} />
      <div className="card list">
        {cert.data?.map((c) => (
          <Link key={c.number} className="row" to={'/verify/' + c.number}>
            <Award />
            <div className="grow">
              <h3>{c.title}</h3>
              <p>{date(c.issued)}</p>
            </div>
            <ArrowUpRight />
          </Link>
        ))}
        <div className="row">
          <GraduationCap />
          <p>
            Чтобы получить сертификат, пройдите все уроки курса, ответьте верно минимум на 80% вопросов
            каждого теста и распознайте все сообщения в симуляторе.
          </p>
        </div>
      </div>
    </>
  );
}
export function Verify() {
  const { number } = useParams(),
    cert = useData<Certificate>('/certificates/verify/' + number),
    c = cert.data;
  return (
    <div className="narrow verify">
      <div className="between">
        <Logo />
        <Theme />
      </div>
      {c ? (
        <>
          <div className="card certificate">
            <div className="line">
              <ShieldCheck />
              Подлинность подтверждена
            </div>
            <Award className="seal" />
            <h1>Сертификат</h1>
            <p>о прохождении программы CyberLearn</p>
            <h2>{c.name}</h2>
            <p>Программа «{c.title}»</p>
            <p>{date(c.issued)}</p>
            <div className="small">№ {c.number}</div>
            <a href={location.href}>{location.href}</a>
          </div>
          <div className="end">
            <button className="btn primary" onClick={() => window.print()}>
              <Printer />
              Печать или PDF
            </button>
          </div>
        </>
      ) : cert.error ? (
        <Empty>Сертификат не удалось подтвердить. Проверьте номер и повторите запрос.</Empty>
      ) : (
        <Busy />
      )}
    </div>
  );
}
export function Leaderboard() {
  const [page, setPage] = useState(0),
    p = useOutletContext<Progress>(),
    rank = useData<Page<Position>>('/leaderboard?page=' + page + '&size=10');
  return (
    <div className="narrow">
      <Header
        title="Рейтинг"
        sub="За каждое задание баллы начисляются один раз. При равенстве учитываются число решённых заданий и лучшие результаты тестов."
      />
      {rank.isPending ? (
        <Busy />
      ) : rank.isError ? (
        <LoadError message="Не удалось загрузить рейтинг." retry={() => rank.refetch()} />
      ) : rank.data.items.length ? (
        <div className="card list">
          {rank.data.items.map((r) => (
            <div key={r.id} className={'row ' + (r.id === p.user.id ? 'mine' : '')}>
              <div className="num">{r.position}</div>
              <div className="grow">
                <h3>
                  {r.name}
                  {r.id === p.user.id && ' · Вы'}
                </h3>
                <p>
                  {decl(r.tasks, 'задание', 'задания', 'заданий')} · Тесты {r.score}
                </p>
              </div>
              <span className="points">
                <Star />
                {r.points}
              </span>
            </div>
          ))}
          <Pager data={rank.data} set={setPage} />
        </div>
      ) : (
        <Empty>Пока нет участников</Empty>
      )}
    </div>
  );
}
