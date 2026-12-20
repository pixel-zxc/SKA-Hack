import { useState } from 'react';
import { Navigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ChevronRight,
  Plus,
  Trash2,
  Check,
  Search,
  X,
} from 'lucide-react';
import { api, get, useAction, useData, type Progress, type Page } from './api';
import { QuickGuide } from './guide';
import { Busy, ErrorBox, LoadError, Empty, Pager, Header } from './shared';
const labels = {
  courses: 'Курсы',
  sections: 'Разделы',
  lessons: 'Уроки',
  questions: 'Вопросы',
  tests: 'Тесты',
  stats: 'Результаты',
};
type Material = Exclude<keyof typeof labels, 'stats'>;
type Item = { id: number; title: string; published: boolean; parentId: number | null };
type Row = Item & {
  name: string;
  points: number;
  lessons: number;
  scenarios: number;
  attempts: number;
  average: number | null;
};
type Form = {
  title: string;
  description: string;
  published: boolean;
  courseId: number;
  sectionId: number;
  position: number;
  cardPrompt: string;
  cardAnswer: string;
  content: string;
  minutes: number;
  prompt: string;
  kind: string;
  difficulty: string;
  explanation: string;
  points: number;
  options: { label: string; correct: boolean }[];
  maxAttempts: number;
  available: boolean;
  questionIds: number[];
};
const init: Form = {
  title: '',
  description: '',
  published: false,
  position: 1,
  sectionId: 0,
  courseId: 0,
  minutes: 5,
  content: '',
  cardPrompt: '',
  cardAnswer: '',
  prompt: '',
  kind: 'SINGLE',
  difficulty: 'EASY',
  explanation: '',
  points: 10,
  options: [
    { label: '', correct: true },
    { label: '', correct: false },
  ],
  maxAttempts: 0,
  available: true,
  questionIds: [],
};
const fields = {
  courses: ['title', 'description', 'position'],
  sections: ['title', 'description', 'position', 'courseId'],
  lessons: ['sectionId', 'title', 'position', 'minutes', 'content', 'cardPrompt', 'cardAnswer'],
  questions: ['sectionId', 'prompt', 'kind', 'difficulty', 'points', 'options', 'explanation'],
  tests: ['sectionId', 'title', 'description', 'maxAttempts', 'available', 'questionIds'],
};
const base = '/teacher/';
const tabs = Object.keys(labels) as (keyof typeof labels)[];
export function Studio() {
  const p = useOutletContext<Progress>();
  const [params] = useSearchParams();
  const type = tabs.find((t) => t === params.get('tab')) ?? 'courses';
  if (p.user.role === 'USER') return <Navigate to="/" replace />;
  return <Manager key={type} type={type} />;
}
function Manager({ type }: { type: keyof typeof labels }) {
  const [, setParams] = useSearchParams();
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [id, setId] = useState<number | null>(null);
  const list = useData<Page<Row>>(
    base + type + '?page=' + page + '&size=10&search=' + encodeURIComponent(search),
    id === null,
  );
  if (id !== null && type !== 'stats')
    return (
      <Editor
        type={type}
        id={id}
        close={() => {
          setId(null);
          setPage(0);
          setSearch('');
        }}
      />
    );
  return (
    <>
      <Header title="Управление" extra={<QuickGuide />} sub="Учебные материалы и результаты учеников." />
      <div className="chips">
        {tabs.map((t) => (
          <button
            key={t}
            className={t === type ? 'chosen' : ''}
            aria-pressed={t === type}
            onClick={() => setParams({ tab: t }, { replace: true })}
          >
            {labels[t]}
          </button>
        ))}
      </div>
      <div className="between mb-5">
        <label className="input search">
          <Search />
          <input
            placeholder="Поиск"
            aria-label="Поиск"
            value={search}
            maxLength={100}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {type !== 'stats' && (
          <button className="btn primary" onClick={() => setId(0)}>
            <Plus />
            Создать
          </button>
        )}
      </div>
      {list.isPending ? (
        <Busy />
      ) : list.isError ? (
        <LoadError message="Не удалось загрузить список." retry={() => list.refetch()} />
      ) : !list.data.items.length ? (
        <Empty>Записи не найдены</Empty>
      ) : (
        <div className="card list">
          {list.data.items.map((row) =>
            type === 'stats' ? (
              <div className="row" key={row.id}>
                <div className="grow">
                  <h3>{row.name}</h3>
                  <p>
                    Уроки {row.lessons} · Симулятор {row.scenarios} · Попытки {row.attempts} · Средний
                    результат {row.average !== null ? row.average + '%' : '—'}
                  </p>
                </div>
                <b>{row.points} б.</b>
              </div>
            ) : (
              <button className="row w-full text-left" key={row.id} onClick={() => setId(row.id)}>
                <div className="grow">
                  <h3>{row.title}</h3>
                  <p>
                    {row.published ? 'Опубликовано' : 'Скрыто'} · № {row.id}
                  </p>
                </div>
                <ChevronRight />
              </button>
            ),
          )}
          <Pager data={list.data} set={setPage} />
        </div>
      )}
    </>
  );
}
function useItems(type: Material, enabled: boolean, parent?: number) {
  return useQuery({
    queryKey: ['options', type, parent],
    enabled,
    queryFn: async () => {
      const items: Item[] = [];
      for (let page = 0; ; page++) {
        const r = await get<Page<Item>>(
          base + type + '?page=' + page + '&size=100' + (parent ? '&parent=' + parent : ''),
        );
        items.push(...r.items);
        if (items.length >= r.total || !r.items.length) return items;
      }
    },
  });
}
type Props = { type: Material; id: number; close: () => void };
function Editor(props: Props) {
  const { id, type } = props;
  const data = useData<Form>(base + type + '/' + id, !!id);
  if (id && !data.data)
    return data.error ? (
      <>
        <button className="back" onClick={props.close}>
          К списку
        </button>
        <ErrorBox error={data.error} />
      </>
    ) : (
      <Busy />
    );
  return <MaterialForm {...props} initial={{ ...init, ...data.data }} />;
}
function MaterialForm({ type, id, close, initial }: Props & { initial: Form }) {
  const [f, update] = useState(initial);
  const set = (change: Partial<Form>) => update({ ...f, ...change });
  const keys = [...fields[type], 'published'];
  const parents = useItems(type === 'sections' ? 'courses' : 'sections', type !== 'courses');
  const bank = useItems('questions', type === 'tests' && !!f.sectionId, f.sectionId);
  const save = useAction(
    async () => {
      const data = Object.fromEntries(keys.map((k) => [k, f[k as keyof Form]]));
      if (type === 'tests' && f.published && !f.questionIds.length)
        throw new Error('Для публикации выберите хотя бы один вопрос');
      return id ? api.put(base + type + '/' + id, data) : api.post(base + type, data);
    },
    close,
    true,
  );
  const remove = useAction(() => api.delete(base + type + '/' + id), close, true);
  function number(
    key: 'points' | 'maxAttempts' | 'minutes' | 'position',
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          required
          value={Number.isNaN(f[key]) ? '' : f[key]}
          onChange={(e) => set({ [key]: e.target.valueAsNumber })}
        />
      </label>
    );
  }
  function area(key: 'description' | 'content' | 'prompt' | 'explanation', label: string, max: number) {
    return (
      <label>
        {label}
        <textarea
          rows={key === 'content' ? 14 : 3}
          maxLength={max}
          value={f[key]}
          onChange={(e) => set({ [key]: e.target.value })}
          required
        />
      </label>
    );
  }
  function shift(i: number, d: number) {
    const ids = [...f.questionIds];
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    set({ questionIds: ids });
  }
  return (
    <div className="narrow">
      <button className="back" onClick={close}>
        <ArrowLeft />К списку
      </button>
      <Header title={id ? 'Редактирование' : 'Новый материал'} sub={labels[type]} />
      <form
        className="card padded editor"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {type !== 'courses' && (
          <label>
            {type === 'sections' ? 'Курс' : 'Раздел'}
            <select
              required
              value={(type === 'sections' ? f.courseId : f.sectionId) || ''}
              onChange={(e) =>
                set(
                  type === 'sections'
                    ? { courseId: +e.target.value }
                    : { sectionId: +e.target.value, questionIds: [] },
                )
              }
            >
              <option value="">Выберите из списка</option>
              {parents.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} · № {p.id}
                </option>
              ))}
            </select>
          </label>
        )}
        {type !== 'questions' && (
          <label>
            Название
            <input
              value={f.title}
              maxLength={180}
              required
              onChange={(e) => set({ title: e.target.value })}
            />
          </label>
        )}
        {keys.includes('description') && area('description', 'Описание', 2000)}
        {keys.includes('position') && number('position', 'Порядок', 0, 9999)}
        {type === 'lessons' && (
          <>
            {number('minutes', 'Время чтения в минутах', 1, 600)}
            {area('content', 'Текст урока', 50000)}
            <p className="small">
              Начните строку с «## » для подзаголовка, «&gt; » для примера или «! » для вывода.
            </p>
            <h3>Карточка для повторения</h3>
            <label>
              Вопрос (по желанию)
              <input
                value={f.cardPrompt}
                maxLength={500}
                onChange={(e) => set({ cardPrompt: e.target.value })}
              />
            </label>
            <label>
              Краткий ответ
              <textarea
                rows={3}
                value={f.cardAnswer}
                maxLength={1500}
                onChange={(e) => set({ cardAnswer: e.target.value })}
              />
            </label>
          </>
        )}
        {type === 'questions' && (
          <>
            {area('prompt', 'Текст вопроса', 2000)}
            <label>
              Тип вопроса
              <select
                value={f.kind}
                onChange={(e) =>
                  set({
                    kind: e.target.value,
                    options: f.options.map((o, i) => ({ ...o, correct: i === 0 })),
                  })
                }
              >
                <option value="SINGLE">Один ответ</option>
                <option value="MULTIPLE">Несколько ответов</option>
                <option value="SITUATION">Ситуация</option>
                <option value="ACTION">Выбор действия</option>
              </select>
            </label>
            <label>
              Сложность
              <select value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
                <option value="EASY">Легко</option>
                <option value="MEDIUM">Средне</option>
                <option value="HARD">Сложно</option>
              </select>
            </label>
            {number('points', 'Баллы', 1, 100)}
            <h3>Отметьте верные варианты</h3>
            {f.options.map((o, i) => (
              <div className="line" key={i}>
                <input
                  type={f.kind === 'MULTIPLE' ? 'checkbox' : 'radio'}
                  name="correct"
                  checked={o.correct}
                  aria-label={'Верный вариант ' + (i + 1)}
                  onChange={() =>
                    set({
                      options: f.options.map((v, j) => ({
                        ...v,
                        correct: f.kind === 'MULTIPLE' ? (i === j ? !v.correct : v.correct) : i === j,
                      })),
                    })
                  }
                />
                <input
                  value={o.label}
                  required
                  maxLength={500}
                  placeholder={'Вариант ' + (i + 1)}
                  onChange={(e) =>
                    set({
                      options: f.options.map((v, j) => (i === j ? { ...v, label: e.target.value } : v)),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon"
                  aria-label="Убрать вариант"
                  disabled={f.options.length <= 2}
                  onClick={() => set({ options: f.options.filter((_, j) => i !== j) })}
                >
                  <X />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn soft"
              disabled={f.options.length >= 10}
              onClick={() => set({ options: [...f.options, { label: '', correct: false }] })}
            >
              <Plus />
              Вариант
            </button>
            {area('explanation', 'Объяснение', 3000)}
          </>
        )}
        {type === 'tests' && (
          <>
            {number('maxAttempts', 'Лимит попыток (0 — без ограничений)', 0, 100)}
            <label className="line">
              <input
                type="checkbox"
                checked={f.available}
                onChange={(e) => set({ available: e.target.checked })}
              />
              Доступен для прохождения
            </label>
            <h3>Вопросы теста · {f.questionIds.length}</h3>
            <p>Добавьте вопросы из банка выбранного раздела. Новые создаются во вкладке «Вопросы».</p>
            {f.questionIds.map((qid, i) => (
              <div className="line" key={qid}>
                <span className="grow">
                  {i + 1}. {bank.data?.find((q) => q.id === qid)?.title || '№ ' + qid}
                </span>
                <button
                  aria-label="Выше"
                  className="icon"
                  type="button"
                  disabled={!i}
                  onClick={() => shift(i, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  aria-label="Ниже"
                  className="icon"
                  type="button"
                  disabled={i === f.questionIds.length - 1}
                  onClick={() => shift(i, 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  type="button"
                  className="icon"
                  aria-label="Убрать вопрос"
                  onClick={() => set({ questionIds: f.questionIds.filter((x) => x !== qid) })}
                >
                  <X />
                </button>
              </div>
            ))}
            <select
              aria-label="Добавить вопрос"
              disabled={!f.sectionId || f.questionIds.length >= 100}
              value=""
              onChange={(e) => set({ questionIds: [...f.questionIds, +e.target.value] })}
            >
              <option value="">Добавить вопрос</option>
              {bank.data
                ?.filter((o) => !f.questionIds.includes(o.id))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                    {!o.published && ' (скрыт)'}
                  </option>
                ))}
            </select>
          </>
        )}
        <label className="line">
          <input
            type="checkbox"
            checked={f.published}
            onChange={(e) => set({ published: e.target.checked })}
          />
          Опубликовать
        </label>
        <ErrorBox error={save.error || remove.error || parents.error || bank.error} />
        <div className="between">
          {!!id && (
            <button
              type="button"
              className="btn danger"
              disabled={remove.isPending || save.isPending}
              onClick={() => {
                if (confirm('Удалить материал? Вложенные материалы перестанут быть доступны.'))
                  remove.mutate();
              }}
            >
              <Trash2 />
              Удалить
            </button>
          )}
          <button className="btn primary" disabled={save.isPending || remove.isPending}>
            <Check />
            Сохранить
          </button>
        </div>
      </form>
    </div>
  );
}
