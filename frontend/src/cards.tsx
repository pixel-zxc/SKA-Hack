import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, RotateCcw, Layers } from 'lucide-react';
import { type Section, type Course, get, useData } from './api';
import { useQuery } from '@tanstack/react-query';
import { Header, Back, Bar, Busy, Empty, LoadError } from './shared';
type Card = { id: number; sectionId: number; prompt: string; answer: string };
export function Cards() {
  const cards = useData<Card[]>('/cards');
  const sections = useQuery({
    queryKey: ['card-topics'],
    queryFn: async () =>
      (
        await Promise.all(
          (await get<Course[]>('/courses')).map((c) => get<Section[]>('/courses/' + c.id + '/sections')),
        )
      ).flat(),
  });
  const [topic, filter] = useState(0);
  const list = cards.data?.filter((c) => !topic || c.sectionId === topic) ?? [];
  return (
    <div className="narrow">
      <Back to="/learn">К обучению</Back>
      <Header
        title="Карточки для повторения"
        sub="Вспомните ответ и переверните карточку. Сложные вопросы можно отложить на второй круг."
      />
      {sections.isError && (
        <LoadError message="Не удалось загрузить темы." retry={() => sections.refetch()} />
      )}
      <div className="chips">
        <button className={!topic ? 'chosen' : ''} onClick={() => filter(0)}>
          Все темы
        </button>
        {sections.data
          ?.filter((s) => cards.data?.some((c) => c.sectionId === s.id))
          .map((s) => (
            <button className={topic === s.id ? 'chosen' : ''} key={s.id} onClick={() => filter(s.id)}>
              {s.title}
            </button>
          ))}
      </div>
      {cards.isPending ? (
        <Busy />
      ) : cards.isError ? (
        <LoadError message="Не удалось загрузить карточки." retry={() => cards.refetch()} />
      ) : list.length ? (
        <Deck key={topic + '-' + list.map((c) => c.id).join('-')} cards={list} />
      ) : (
        <Empty>Карточки пока не добавлены</Empty>
      )}
    </div>
  );
}
function Deck({ cards }: { cards: Card[] }) {
  const [deck, setDeck] = useState(cards),
    [again, repeat] = useState<Card[]>([]),
    [step, move] = useState(0),
    [open, flip] = useState(false);
  const card = deck[step];
  function restart() {
    setDeck(again.length ? again : cards);
    repeat([]);
    move(0);
    flip(false);
  }
  function next(retry: boolean) {
    if (retry) repeat([...again, card]);
    move(step + 1);
    flip(false);
  }
  if (!card)
    return (
      <div className="card padded">
        <h2>Карточки пройдены</h2>
        <p className="mt-3">
          Запомнили {deck.length - again.length} из {deck.length}.{' '}
          {again.length
            ? 'Осталось повторить ' + again.length + '.'
            : 'Теперь можно проверить знания в тестах.'}
        </p>
        <div className="actions">
          <button className="btn soft" onClick={restart}>
            <RotateCcw />
            {again.length ? 'Повторить сложные' : 'Сначала'}
          </button>
          <Link className="btn primary" to="/practice">
            К практике
            <ArrowRight />
          </Link>
        </div>
      </div>
    );
  return (
    <div className="card padded">
      <div className="between small">
        <span className="line">
          <Layers />
          Карточка {step + 1} из {deck.length}
        </span>
        <Link className="line text-accent" to={'/learn/lesson/' + card.id}>
          <BookOpen />К уроку
        </Link>
      </div>
      <Bar percent={(100 * (step + 1)) / deck.length} />
      <button className="flash" aria-pressed={open} onClick={() => flip(!open)}>
        <span className="small">{open ? 'Ответ' : 'Вопрос'}</span>
        <span>{open ? card.answer : card.prompt}</span>
        <span className="line">
          <RotateCcw />
          {open ? 'Показать вопрос' : 'Показать ответ'}
        </span>
      </button>
      {open && (
        <div className="actions">
          <button className="btn outline" onClick={() => next(true)}>
            <RotateCcw />
            Ещё раз
          </button>
          <button className="btn primary" onClick={() => next(false)}>
            <Check />
            Знаю
          </button>
        </div>
      )}
    </div>
  );
}
