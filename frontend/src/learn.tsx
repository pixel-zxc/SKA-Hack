import { useEffect } from 'react';
import { Link, useOutletContext, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Layers,
  Clock,
  ArrowRight,
  ChevronRight,
  Check,
  LockKeyhole,
  Globe2,
  Fish,
  BookOpen,
  Lightbulb,
  CheckCircle2,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import {
  api,
  client,
  decl,
  get,
  useAction,
  useData,
  type Course,
  type Progress,
  type Lesson,
  type Section,
  type Test,
} from './api';
import { QuickGuide } from './guide';
import { Back, Bar, Busy, Empty, ErrorBox, LoadError, Header } from './shared';
import { Badges } from './profile';
import { TestCard } from './practice';
function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    queryFn: async () => {
      const courses = await get<Course[]>('/courses');
      const data = await Promise.all(
        courses.map(async (c) =>
          Promise.all([
            get<Section[]>('/courses/' + c.id + '/sections'),
            get<Lesson[]>('/courses/' + c.id + '/lessons'),
          ]),
        ),
      );
      return { courses, sections: data.flatMap((d) => d[0]), lessons: data.flatMap((d) => d[1]) };
    },
  });
}
function Topics({ sections, lessons, p }: { sections: Section[]; lessons: Lesson[]; p: Progress }) {
  return sections.length ? (
    <div className="topics">
      {sections.map((s, i) => {
        const items = lessons.filter((l) => l.sectionId === s.id),
          n = items.filter((l) => p.lessons.includes(l.id)).length,
          Icon = [LockKeyhole, Fish, Globe2, BookOpen][i % 4];
        return (
          <Link key={s.id} className={'card topic tint' + (i % 4)} to={'/learn/section/' + s.id}>
            <div className="between">
              <div className="tile">
                <Icon />
              </div>
              <ArrowUpRight size={19} />
            </div>
            <h3>{s.title}</h3>
            <div className="between small">
              <span>{decl(items.length, 'урок', 'урока', 'уроков')}</span>
              <b>
                {n === 0 ? 'Не начато' : n === items.length ? 'Пройдено' : n + ' из ' + items.length}
              </b>
            </div>
            <Bar percent={items.length ? (100 * n) / items.length : 0} />
          </Link>
        );
      })}
    </div>
  ) : (
    <Empty>Пока нет опубликованных разделов</Empty>
  );
}
export function Home() {
  const p = useOutletContext<Progress>(),
    catalog = useCatalog();
  if (!catalog.data) return catalog.error ? <ErrorBox error={catalog.error} /> : <Busy />;
  const { sections, lessons } = catalog.data;
  const last = lessons.find((l) => l.id === p.user.lastLessonId),
    next = last && !p.lessons.includes(last.id) ? last : lessons.find((l) => !p.lessons.includes(l.id));
  const section = sections.find((s) => s.id === next?.sectionId);
  return (
    <>
      <Header
        extra={<QuickGuide invitation />}
        title={'Привет, ' + p.user.name + '!'}
        sub={
          p.lessons.length
            ? 'Продолжайте обучение в своём темпе.'
            : 'Начните с первого урока или выберите интересную тему.'
        }
      />
      <div className="hero">
        <div>
          <div className="between small">
            <b>Прогресс обучения</b>
            <strong>{p.percent}%</strong>
          </div>
          <Bar percent={p.percent} />
          <div className="small">
            {p.lessons.length} из {p.total} уроков пройдено
          </div>
          <h2>{next?.title || 'Перейти к практике'}</h2>
          <p>
            {next ? (
              <>
                {section?.title} <span>·</span> {next.minutes} мин
              </>
            ) : (
              'Проверьте свои знания в тестах и симуляторе.'
            )}
          </p>
          <Link className="btn primary" to={next ? '/learn/lesson/' + next.id : '/practice'}>
            {next ? (last ? 'Продолжить обучение' : 'Начать обучение') : 'К заданиям'}
            <ArrowRight />
          </Link>
        </div>
        <img src="/security.svg" alt="" />
      </div>
      {last && last !== next && (
        <Link className="back mt-4" to={'/learn/lesson/' + last.id}>
          <BookOpen size={16} />
          Последний урок · {last.title}
        </Link>
      )}
      <div className="subhead">
        <h2>Разделы курса</h2>
        <Link to="/learn">
          Все разделы <ChevronRight />
        </Link>
      </div>
      <Topics sections={sections.slice(0, 3)} lessons={lessons} p={p} />
      <div className="subhead">
        <h2>Достижения</h2>
        <Link to="/profile">
          В профиль <ChevronRight />
        </Link>
      </div>
      <Badges compact />
    </>
  );
}
export function Learn() {
  const { id } = useParams(),
    p = useOutletContext<Progress>(),
    catalog = useCatalog(),
    tests = useData<Test[]>('/tests', !!id);
  if (!catalog.data) return catalog.error ? <ErrorBox error={catalog.error} /> : <Busy />;
  const { courses, sections, lessons } = catalog.data;
  if (!id)
    return (
      <>
        <Header
          title="Обучение"
          extra={
            <Link className="btn soft" to="/learn/cards">
              <Layers />
              Карточки для повторения
            </Link>
          }
          sub={p.percent + '% пройдено · ' + p.lessons.length + ' из ' + p.total + ' уроков'}
        />
        {!courses.length && <Empty>Пока нет доступных курсов</Empty>}
        {courses.map((c) => (
          <section key={c.id}>
            <h2>{c.title}</h2>
            <p className="mt-2 mb-5">{c.description}</p>
            <Topics sections={sections.filter((s) => s.courseId === c.id)} lessons={lessons} p={p} />
          </section>
        ))}
      </>
    );
  const s = sections.find((s) => s.id === +id);
  if (!s) return <Empty>Раздел не найден</Empty>;
  const items = lessons.filter((l) => l.sectionId === s.id);
  return (
    <div className="narrow">
      <Back to="/learn">К разделам</Back>
      <Header title={s.title} sub={s.description} />
      <div className="card list">
        {items.map((l, i) => (
          <Link className="row" key={l.id} to={'/learn/lesson/' + l.id}>
            {p.lessons.includes(l.id) ? (
              <span className="num done">
                <Check />
              </span>
            ) : (
              <span className="num">{i + 1}</span>
            )}
            <div className="grow">
              <h3>{l.title}</h3>
              <p>
                {l.minutes} мин ·{' '}
                {p.lessons.includes(l.id)
                  ? 'Завершён'
                  : l.id === p.user.lastLessonId
                    ? 'В процессе'
                    : 'К изучению'}
              </p>
            </div>
            <ChevronRight />
          </Link>
        ))}
        {!items.length && <Empty>В разделе пока нет уроков</Empty>}
      </div>
      <ErrorBox error={tests.error} />
      {tests.data
        ?.filter((t) => t.sectionId === s.id)
        .map((t) => (
          <TestCard key={t.id} t={t} />
        ))}
    </div>
  );
}
export function Reader() {
  const { id } = useParams(),
    p = useOutletContext<Progress>(),
    catalog = useCatalog(),
    nav = useNavigate();
  const lesson = useQuery({
    queryKey: ['/lessons/' + id],
    queryFn: () => get<Lesson>('/lessons/' + id),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const l = lesson.data;
  useEffect(() => {
    if (lesson.isSuccess && !lesson.isFetching) {
      void client.invalidateQueries({ queryKey: ['/progress/me'] });
      void client.invalidateQueries({ queryKey: ['/achievements/me'] });
    }
  }, [lesson.isSuccess, lesson.isFetching]);
  const list = catalog.data?.lessons.filter((item) => item.sectionId === l?.sectionId) || [];
  const pos = list.findIndex((item) => item.id === l?.id),
    hasPosition = pos >= 0 && !catalog.isError,
    next = hasPosition ? list[pos + 1] : undefined;
  const dest = next ? '/learn/lesson/' + next.id : '/learn/section/' + l?.sectionId;
  const finish = useAction(
    () => api.post('/lessons/' + id + '/complete'),
    () => nav(dest),
  );
  if (!l) return lesson.error ? <ErrorBox error={lesson.error} /> : <Busy />;
  const complete = p.lessons.includes(l.id);
  return (
    <div className="narrow">
      <Back to={'/learn/section/' + l.sectionId}>К урокам раздела</Back>
      <article className="card">
        <div className="line small text-accent">
          <BookOpen />
          {hasPosition ? `Урок ${pos + 1} из ${list.length}` : 'Урок'}
          <Clock />
          {l.minutes} мин {complete && <CheckCircle2 />}
        </div>
        <h1>{l.title}</h1>
        {l.content
          .split('\n')
          .filter(Boolean)
          .map((text, i) =>
            text.startsWith('## ') ? (
              <h2 key={i}>{text.slice(3)}</h2>
            ) : text.startsWith('> ') ? (
              <blockquote key={i}>{text.slice(2)}</blockquote>
            ) : text.startsWith('! ') ? (
              <div className="hint" key={i}>
                <Lightbulb />
                {text.slice(2)}
              </div>
            ) : (
              <p key={i}>{text}</p>
            ),
          )}
        <ErrorBox error={finish.error} />
        {!hasPosition ? (
          catalog.isFetching ? (
            <Busy />
          ) : (
            <LoadError
              message="Не удалось загрузить порядок уроков. Обновите список, чтобы продолжить."
              retry={() => catalog.refetch()}
            />
          )
        ) : (
          <div className="end">
            {complete ? (
              <Link to={dest} className="btn primary">
                {next ? 'Следующий урок' : 'К разделу'}
                <ArrowRight />
              </Link>
            ) : (
              <button
                className="btn primary"
                disabled={finish.isPending}
                onClick={() => finish.mutate()}
              >
                Завершить урок
                <Check />
              </button>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
