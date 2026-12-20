import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  MailOpen,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { api, client, date, decl, useAction, useData, type Progress, type Test, type Page } from './api';
import { Back, Bar, Busy, Empty, ErrorBox, LoadError, Header, Pager } from './shared';
type Question = {
  id: number;
  prompt: string;
  kind: string;
  difficulty: string;
  points: number;
  options: { id: number; label: string }[];
};
type Feedback = {
  questionId: number;
  selected: number[];
  solution: number[];
  correct: boolean;
  explanation: string;
  score: number;
  earned: number;
};
type Attempt = {
  id: number;
  test: { id: number; title: string; sectionId: number; questions: Question[] };
  answers: Feedback[];
  finished: string | null;
  score: number;
  maximum: number;
  hits: number;
  percent: number;
};
type Scenario = { id: number; sender: string; subject: string; message: string };
type Result = {
  correct: boolean;
  phishing: boolean;
  signs: number[];
  explanation: string;
  earned: number;
};
type History = {
  id: number;
  subject: string;
  correct: boolean;
  answered: string;
  earned: number;
  choice: boolean;
};
export function TestCard({ t }: { t: Test }) {
  const nav = useNavigate(),
    p = useOutletContext<Progress>(),
    status = p.tests.find((a) => a.testId === t.id);
  const start = useAction(
    async () => (await api.post<Attempt>('/tests/' + t.id + '/attempts')).data,
    (a) => {
      client.setQueryData(['/tests/attempts/' + a.id], a);
      nav('/practice/attempt/' + a.id);
    },
  );
  const exhausted = !status?.active && t.maxAttempts > 0 && (status?.tries ?? 0) >= t.maxAttempts;
  return (
    <div className="card testrow">
      <div className="row">
        <span className="tile">
          <ClipboardCheck />
        </span>
        <div className="grow">
          <div className="small">
            Тест · {decl(t.total, 'вопрос', 'вопроса', 'вопросов')}{' '}
            {t.maxAttempts > 0 && ' · Попытки ' + (status?.tries || 0) + ' из ' + t.maxAttempts}
            {status?.best != null && ' · Лучший результат ' + status.best + '%'}
          </div>
          <h3>{t.title}</h3>
          <p>{t.description}</p>
        </div>
        <button
          className="btn soft"
          disabled={exhausted || start.isPending}
          onClick={() => start.mutate()}
        >
          {status?.active
            ? 'Продолжить'
            : exhausted
              ? 'Нет попыток'
              : status
                ? 'Повторить'
                : 'Начать тест'}{' '}
          <ArrowRight />
        </button>
      </div>
      <ErrorBox error={start.error} />
    </div>
  );
}
export function Practice() {
  const tests = useData<Test[]>('/tests'),
    scenarios = useData<Scenario[]>('/phishing/scenarios'),
    p = useOutletContext<Progress>();
  return (
    <>
      <Header title="Практика" sub="Применяйте знания в повседневных ситуациях." />
      <div className="card simulation">
        <div className="tile">
          <MailOpen />
        </div>
        <div className="grow">
          <h2>Симулятор фишинга</h2>
          <p>Разберите учебные сообщения и найдите признаки обмана.</p>
          <div className="small mt-3">
            {p.scenarios.length} из {scenarios.data?.length ?? '…'} сообщений распознано верно
          </div>
        </div>
        <Link className="btn primary" to="/practice/simulator">
          {scenarios.data?.length === p.scenarios.length ? 'Итоги' : 'К сообщениям'}
          <ArrowRight />
        </Link>
      </div>
      <div className="subhead">
        <h2>Тесты по разделам</h2>
      </div>
      <ErrorBox error={tests.error || scenarios.error} />
      {tests.isLoading && <Busy />}
      {tests.data?.map((t) => (
        <TestCard key={t.id} t={t} />
      ))}
      {tests.data?.length === 0 && <Empty>Нет доступных тестов</Empty>}
    </>
  );
}
function solution(q: Question, f: Feedback) {
  return (
    <div className={'feedback ' + (f.correct ? 'good' : 'bad')}>
      <strong>
        {f.correct ? <CheckCircle2 /> : <XCircle />}
        {f.correct ? 'Верно' : 'Неверно'} · +{f.earned} баллов
      </strong>
      <p>
        <b>Правильный ответ</b> —{' '}
        {q.options
          .filter((o) => f.solution.includes(o.id))
          .map((o) => o.label)
          .join(', ')}
      </p>
      <p>{f.explanation}</p>
      {f.score > f.earned && (
        <p>За этот вопрос вы уже получали баллы. В результате теста учтено {f.score}.</p>
      )}
    </div>
  );
}
function toggle(values: number[], id: number) {
  return values.includes(id) ? values.filter((x) => x !== id) : [...values, id];
}
export function Quiz() {
  const { id } = useParams(),
    path = '/tests/attempts/' + id,
    attempt = useData<Attempt>(path),
    a = attempt.data;
  const [params, setParams] = useSearchParams();
  const [selected, select] = useState<number[]>([]);
  // Keep the last explanation visible until the learner explicitly advances.
  const questions = a?.test.questions ?? [],
    answered = a?.answers.length ?? 0,
    advanced = Number(params.get('question')) === answered + 1 && answered < questions.length,
    i = advanced ? answered : Math.max(0, answered - 1);
  const q = questions[i],
    f = a?.answers.find((f) => f.questionId === q?.id);
  const check = useAction(
    async () =>
      (await api.post<Feedback>(path + '/answers', { questionId: q.id, options: selected })).data,
    (result) => {
      client.setQueryData([path], {
        ...a,
        score: a!.score + result.score,
        hits: a!.hits + Number(result.correct),
        answers: [...a!.answers, result],
      });
    },
  );
  const finish = useAction(
    async () => (await api.post<Attempt>(path + '/complete')).data,
    (result) => client.setQueryData([path], result),
  );
  if (!a) return attempt.error ? <ErrorBox error={attempt.error} /> : <Busy />;
  const wrong = a.answers.filter((f) => !f.correct);
  return (
    <div className="narrow">
      <Back to="/practice">К практике</Back>
      {a.finished ? (
        <>
          <div className="card padded">
            <div className="line text-accent">
              <ClipboardCheck />
              Итоги теста
            </div>
            <h1>{a.test.title}</h1>
            <div className="metrics">
              <div>
                <strong>
                  {a.score} / {a.maximum}
                </strong>
                Баллы за тест
              </div>
              <div>
                <strong>{a.percent}%</strong>Верных ответов
              </div>
              <div>
                <strong>{wrong.length}</strong>Ошибок
              </div>
            </div>
            <p>
              {wrong.length
                ? 'Повторите уроки раздела и разберите ошибки ниже.'
                : 'Отличная работа! Все ответы верны.'}{' '}
              {a.percent >= 80 ? 'Тест зачтён.' : 'Для зачёта нужно не менее 80% верных ответов.'}
            </p>
            <div className="actions">
              <Link className="btn soft" to={'/learn/section/' + a.test.sectionId}>
                <BookOpen />К урокам
              </Link>
              <Link className="btn primary" to="/practice">
                К практике
                <ArrowRight />
              </Link>
            </div>
          </div>
          {wrong.length > 0 && <h2 className="mt-8">Разбор ошибок</h2>}
          {wrong.map((answer) => {
            const question = questions.find((q) => q.id === answer.questionId)!;
            return (
              <div key={question.id} className="card padded mt-4">
                <h3>{question.prompt}</h3>
                <p>
                  Ваш выбор —{' '}
                  {question.options
                    .filter((o) => answer.selected.includes(o.id))
                    .map((o) => o.label)
                    .join(', ')}
                </p>
                {solution(question, answer)}
              </div>
            );
          })}
        </>
      ) : (
        <div className="card padded">
          <div className="between small">
            <b>{a.test.title}</b>
            <span>
              {i + 1} из {questions.length}
            </span>
          </div>
          <Bar percent={(100 * (i + 1)) / questions.length} />
          <div className="small mt-7">
            {q.kind === 'MULTIPLE' ? 'Выберите несколько вариантов' : 'Выберите один вариант'} ·{' '}
            {q.points} баллов ·{' '}
            {q.difficulty === 'EASY' ? 'Легко' : q.difficulty === 'HARD' ? 'Сложно' : 'Средне'}
          </div>
          <h2 className="mt-3 mb-5">{q.prompt}</h2>
          {q.options.map((o) => (
            <label
              key={o.id}
              className={
                'choice ' +
                (f
                  ? f.solution.includes(o.id)
                    ? 'good'
                    : f.selected.includes(o.id)
                      ? 'bad'
                      : ''
                  : selected.includes(o.id)
                    ? 'chosen'
                    : '')
              }
            >
              <input
                name="answer"
                type={q.kind === 'MULTIPLE' ? 'checkbox' : 'radio'}
                disabled={!!f || check.isPending}
                checked={(f?.selected || selected).includes(o.id)}
                onChange={() => select(q.kind === 'MULTIPLE' ? toggle(selected, o.id) : [o.id])}
              />
              {o.label}
            </label>
          ))}
          {f && solution(q, f)}
          <ErrorBox error={check.error || finish.error} />
          <div className="end">
            {!f ? (
              <button
                className="btn primary"
                disabled={!selected.length || check.isPending}
                onClick={() => check.mutate()}
              >
                Проверить ответ
              </button>
            ) : i === questions.length - 1 ? (
              <button
                className="btn primary"
                disabled={finish.isPending}
                onClick={() => finish.mutate()}
              >
                Завершить тест
              </button>
            ) : (
              <button
                className="btn primary"
                onClick={() => {
                  setParams({ question: String(i + 2) }, { replace: true });
                  select([]);
                  window.scrollTo(0, 0);
                }}
              >
                Дальше
                <ArrowRight />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
const flags = [
  'Давление и спешка',
  'Запрос секретных данных',
  'Подозрительный адрес',
  'Неожиданная оплата',
  'Незнакомое вложение',
  'Отключение защиты',
];
export function Simulator() {
  const p = useOutletContext<Progress>(),
    scenarios = useData<Scenario[]>('/phishing/scenarios');
  const [pos, setPos] = useState<number | null>(null),
    [signs, setSigns] = useState<number[]>([]),
    [page, setPage] = useState(0);
  const history = useData<Page<History>>('/phishing/history?page=' + page + '&size=5');
  const list = scenarios.data || [],
    index = pos ?? list.findIndex((s) => !p.scenarios.includes(s.id)),
    s = list[index];
  const check = useAction(
    async (phishing: boolean) =>
      (await api.post<Result>('/phishing/scenarios/' + s.id + '/check', { phishing, signs })).data,
  );
  const result = check.data;
  function answer(v: boolean) {
    setPos(index);
    check.mutate(v);
  }
  function next() {
    const rest = list
      .map((_, i) => (i + index + 1) % list.length)
      .find((i) => !p.scenarios.includes(list[i].id) && !(i === index && result?.correct));
    setPos(rest ?? -1);
    setSigns([]);
    check.reset();
    window.scrollTo(0, 0);
  }
  if (!scenarios.data) return scenarios.error ? <ErrorBox error={scenarios.error} /> : <Busy />;
  return (
    <div className="narrow">
      <Back to="/practice">К практике</Back>
      <Header
        title="Симулятор фишинга"
        sub={'Верно распознано ' + p.scenarios.length + ' из ' + list.length + ' сообщений'}
      />
      {s ? (
        <div className="card padded">
          <div className="message">
            <div className="line small">
              <MailOpen />
              {s.sender}
            </div>
            <h3>{s.subject}</h3>
            <p>{s.message}</p>
          </div>
          <h3 className="mt-6">Какие признаки вы заметили?</h3>
          <p className="small mt-1">Можно пропустить этот шаг. Баллы зависят от оценки сообщения.</p>
          <div className="chips">
            {flags.map((f, i) => (
              <button
                key={i}
                className={
                  result
                    ? result.signs.includes(i)
                      ? 'good'
                      : signs.includes(i)
                        ? 'bad'
                        : ''
                    : signs.includes(i)
                      ? 'chosen'
                      : ''
                }
                aria-pressed={signs.includes(i)}
                disabled={!!result || check.isPending}
                onClick={() => setSigns(toggle(signs, i))}
              >
                {f}
              </button>
            ))}
          </div>
          {!result ? (
            <div className="actions">
              <button className="btn outline" disabled={check.isPending} onClick={() => answer(false)}>
                <ShieldCheck />
                Обычное сообщение
              </button>
              <button className="btn primary" disabled={check.isPending} onClick={() => answer(true)}>
                <ShieldAlert />
                Это фишинг
              </button>
            </div>
          ) : (
            <>
              <div className={'feedback ' + (result.correct ? 'good' : 'bad')}>
                <strong>
                  {result.correct ? 'Верно' : 'Неверно'} ·{' '}
                  {result.phishing ? 'Фишинг' : 'Обычное сообщение'} · +{result.earned} баллов
                </strong>
                <p>{result.explanation}</p>
                {result.signs.length > 0 && (
                  <p>
                    Признаки —{' '}
                    {result.signs
                      .map((v) => flags[v])
                      .join(', ')
                      .toLowerCase()}
                    .
                  </p>
                )}
                <p>Ваш выбор — {signs.map((v) => flags[v]).join(', ') || 'ничего не отмечено'}.</p>
              </div>
              <div className="end">
                <button className="btn primary" disabled={check.isPending} onClick={next}>
                  {result.correct ? 'Дальше' : 'Продолжить'}
                  <ArrowRight />
                </button>
              </div>
            </>
          )}
          <ErrorBox error={check.error} />
        </div>
      ) : (
        <Empty>{list.length ? 'Все сообщения распознаны верно!' : 'Сообщений пока нет'}</Empty>
      )}
      <div className="subhead">
        <h2>История ответов</h2>
      </div>
      {history.isPending ? (
        <Busy />
      ) : history.isError ? (
        <LoadError message="Не удалось загрузить историю." retry={() => history.refetch()} />
      ) : history.data.items.length ? (
        <div className="card list">
          {history.data.items.map((h) => (
            <div key={h.id} className="row">
              <div className="grow">
                <h3>{h.subject}</h3>
                <p>
                  {date(h.answered)} · {h.choice ? 'Фишинг' : 'Обычное сообщение'}
                </p>
              </div>
              {h.correct ? (
                <span className="positive">+{h.earned}</span>
              ) : (
                <span className="line">
                  <RotateCcw />
                  Ошибка
                </span>
              )}
            </div>
          ))}
          <Pager data={history.data} set={setPage} />
        </div>
      ) : (
        <Empty>Здесь появятся ваши ответы</Empty>
      )}
    </div>
  );
}
