import { test, expect, type Page } from '@playwright/test';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page: p }) => {
  await p.goto('/');
  await button(p, 'Регистрация').click();
  await p.locator('[name=name]').fill('Алина');
  await p.locator('[name=email]').fill('recovery' + Date.now() + '@test.example');
  await p.locator('[name=password]').fill('Browser-Test-Only33');
  await button(p, 'Зарегистрироваться').click();
  await expect(p.locator('.topic')).toHaveCount(3);
});

async function begin(p: Page) {
  await p.getByRole('link', { name: 'Практика', exact: true }).click();
  await button(p, 'Начать тест').first().click();
}

async function answer(p: Page) {
  await p.locator('label.choice').first().click();
  await button(p, 'Проверить ответ').click();
  await expect(p.locator('.feedback')).toBeVisible();
}

test('При сбое каталога урок можно прочитать и восстановить переход к следующему', async ({
  page: p,
}) => {
  const lessons = '**/api/courses/*/lessons';
  await p.setViewportSize({ width: 320, height: 568 });
  await p.route(lessons, (route) => route.abort('failed'));
  await p.goto('/learn/lesson/1');
  await expect(p.getByRole('heading', { name: 'Надёжные пароли' })).toBeVisible();
  await expect(p.getByRole('alert')).toContainText('порядок уроков');
  await expect(p.locator('article')).not.toContainText('Урок 0 из 0');
  await expect(button(p, 'Завершить урок')).toHaveCount(0);
  await p.unroute(lessons);
  await button(p, 'Повторить').click();
  await expect(p.locator('article')).toContainText('Урок 1 из 3');
  await button(p, 'Завершить урок').click();
  await expect(p.getByRole('heading', { name: 'Менеджеры паролей' })).toBeVisible();
});

test('Повторная загрузка истории возвращает завершённый тест', async ({ page: p }) => {
  await begin(p);
  for (let i = 0; i < 5; i++) {
    await answer(p);
    await button(p, i === 4 ? 'Завершить тест' : 'Дальше').click();
  }
  await expect(p.getByText('Итоги теста')).toBeVisible();
  const history = '**/api/progress/me/history*';
  const attempt = p.locator('a[href^="/practice/attempt/"]');
  await p.goto('/profile');
  await expect(attempt).toBeVisible();
  await p.route(history, (route) => route.abort('failed'));
  await p.reload();
  await expect(p.getByRole('alert')).toContainText('историю');
  await expect(p.getByText('Вы пока не завершили ни одного теста')).toHaveCount(0);
  await p.unroute(history);
  await button(p, 'Повторить').click();
  await expect(attempt).toBeVisible();
  await expect(p.getByRole('alert')).toHaveCount(0);
});

test('Перезагрузка сохраняет объяснение до перехода и новый вопрос после него', async ({ page: p }) => {
  await begin(p);
  await answer(p);
  await p.reload();
  await expect(p.locator('.feedback')).toBeVisible();
  await button(p, 'Дальше').click();
  await expect(p.getByText('2 из 5')).toBeVisible();
  await p.reload();
  await expect(p.getByText('2 из 5')).toBeVisible();
  await expect(p.locator('.feedback')).toHaveCount(0);
  await answer(p);
  await p.reload();
  await expect(p.locator('.feedback')).toBeVisible();
  await button(p, 'Дальше').click();
  await expect(p.getByText('3 из 5')).toBeVisible();
});

test('Остальные списки различают ошибку и пустой результат', async ({ page: p }) => {
  for (const [path, request, empty, ready] of [
    ['/practice/simulator', '**/api/phishing/history*', 'Здесь появятся ваши ответы', '.center.card'],
    ['/learn/cards', '**/api/cards', 'Карточки пока не добавлены', '.flash'],
    ['/rating', '**/api/leaderboard*', 'Пока нет участников', '.list .row'],
  ]) {
    await p.route(request, (route) => route.abort('failed'));
    await p.goto(path);
    await expect(p.getByRole('alert')).toBeVisible();
    await expect(p.getByText(empty)).toHaveCount(0);
    await p.unroute(request);
    await button(p, 'Повторить').click();
    await expect(p.locator(ready).first()).toBeVisible();
    await expect(p.getByRole('alert')).toHaveCount(0);
  }
});
