import { useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  ChartColumn,
  Check,
  ClipboardCheck,
  Compass,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  MailOpen,
  MessageCircleQuestion,
  X,
} from 'lucide-react';
import type { Progress } from './api';

const studentSteps = [
  {
    icon: BookOpen,
    title: 'Выберите первый урок',
    text: 'В «Обучении» откройте раздел и выберите урок. Изучите материал и нажмите «Завершить урок». На главной появится ваш прогресс.',
    label: 'Открыть обучение',
    to: '/learn',
  },
  {
    icon: Layers,
    title: 'Повторите сложное',
    text: 'Вспомните ответ и переверните карточку. Нажмите «Знаю» или «Ещё раз». В конце можно повторить только отложенные карточки.',
    label: 'Открыть карточки',
    to: '/learn/cards',
  },
  {
    icon: ClipboardCheck,
    title: 'Проверьте себя в тесте',
    text: 'В «Практике» выберите тест. После каждого ответа вы увидите объяснение. Для зачёта нужно верно ответить минимум на 80% вопросов.',
    label: 'Перейти к тестам',
    to: '/practice',
  },
  {
    icon: MailOpen,
    title: 'Распознайте фишинг',
    text: 'Прочитайте учебное сообщение и отметьте подозрительные детали. Решите, есть ли обман. Сравните свои наблюдения с разбором.',
    label: 'Открыть симулятор',
    to: '/practice/simulator',
  },
  {
    icon: Award,
    title: 'Следите за результатами',
    text: 'В профиле собраны попытки и достижения. Чтобы получить сертификат, завершите все уроки, сдайте каждый тест и верно распознайте все сообщения.',
    label: 'Открыть профиль',
    to: '/profile',
  },
];

const teacherSteps = [
  {
    icon: GraduationCap,
    title: 'Соберите программу',
    text: 'В «Управлении» создайте и опубликуйте курс. На вкладке «Разделы» добавьте тему, выберите её курс и опубликуйте раздел.',
    label: 'Открыть курсы',
    to: '/studio?tab=courses',
  },
  {
    icon: FileText,
    title: 'Добавьте урок',
    text: 'На вкладке «Уроки» нажмите «Создать». Выберите раздел, добавьте текст и время чтения. Для карточки заполните вопрос и ответ. Опубликуйте урок и сохраните.',
    label: 'Открыть уроки',
    to: '/studio?tab=lessons',
  },
  {
    icon: MessageCircleQuestion,
    title: 'Подготовьте вопросы',
    text: 'Выберите раздел и тип вопроса. Добавьте варианты, отметьте верные и объясните решение. Укажите вес в баллах и опубликуйте вопрос.',
    label: 'Открыть вопросы',
    to: '/studio?tab=questions',
  },
  {
    icon: ListChecks,
    title: 'Опубликуйте тест',
    text: 'Соберите вопросы одного раздела и задайте лимит попыток. Ноль снимает ограничение. Включите «Доступен для прохождения» и «Опубликовать», затем сохраните.',
    label: 'Открыть тесты',
    to: '/studio?tab=tests',
  },
  {
    icon: ChartColumn,
    title: 'Посмотрите результаты',
    text: 'Найдите ученика по имени. Сравните число пройденных уроков, попыток и средний результат тестов. Так легче выбрать тему для повторения.',
    label: 'Открыть результаты',
    to: '/studio?tab=stats',
  },
];

export function QuickGuide({ invitation = false }: { invitation?: boolean }) {
  const { user } = useOutletContext<Progress>();
  const teacher = user.role !== 'USER';
  const steps = teacher ? teacherSteps : studentSteps;
  const key = `cyberlearn:guide:${user.id}:${user.role}`;
  const [hidden, setHidden] = useState(() => localStorage.getItem(key) === 'seen');
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  function dismiss() {
    dialog.current?.close();
    setHidden(true);
    localStorage.setItem(key, 'seen');
  }

  if (invitation && hidden) return null;
  return (
    <div className="line">
      <button className="btn soft" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Compass />
        Быстрый обзор
        {invitation && <span className="guide-time">1 мин</span>}
      </button>
      {invitation && (
        <button
          className="icon"
          aria-label="Скрыть приглашение"
          title="Обзор останется в профиле"
          onClick={dismiss}
        >
          <X />
        </button>
      )}
      <dialog
        className="guide"
        ref={dialog}
        aria-label={teacher ? 'Обзор для преподавателя' : 'Обзор для ученика'}
        onClose={() => setIndex(0)}
      >
        <div className="between">
          <span className="line text-accent font-bold">
            <Compass /> {teacher ? 'Для преподавателя' : 'Для ученика'}
          </span>
          <button className="icon" aria-label="Закрыть обзор" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <div className="guide-steps">
          {steps.map(({ icon: Icon, title }, i) => (
            <button
              key={title}
              aria-label={`Шаг ${i + 1}. ${title}`}
              aria-current={i === index ? 'step' : undefined}
              title={title}
              onClick={() => setIndex(i)}
            >
              <Icon />
            </button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div className="small">
            Шаг {index + 1} из {steps.length}
          </div>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </div>
        <Link to={step.to} className="line text-accent" onClick={() => dialog.current?.close()}>
          {step.label} <ArrowUpRight />
        </Link>
        <div className="between guide-controls">
          {index === 0 ? (
            <button className="btn outline" onClick={dismiss}>
              Пропустить
            </button>
          ) : (
            <button className="btn outline" onClick={() => setIndex(index - 1)}>
              <ArrowLeft /> Назад
            </button>
          )}
          <button className="btn primary" onClick={last ? dismiss : () => setIndex(index + 1)}>
            {last ? (
              <>
                Готово <Check />
              </>
            ) : (
              <>
                Далее <ArrowRight />
              </>
            )}
          </button>
        </div>
      </dialog>
    </div>
  );
}
