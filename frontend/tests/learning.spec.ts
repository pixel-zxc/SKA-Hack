import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const link = (p: Page, name: string) => p.getByRole('link', { name, exact: true });
const pass = 'Browser-Test-Only33';
async function login(p: Page, email: string, password = pass) {
  await p.goto('/');
  await p.locator('[name=email]').fill(email);
  await p.locator('[name=password]').fill(password);
  await button(p, 'Войти').click();
  await expect(p.getByText('Разделы курса')).toBeVisible();
}
test('Урок, сохранение, тест, объяснения и история', async ({ page: p }) => {
  const email = 'browser' + Date.now() + '@test.example';
  await p.goto('/learn');
  await button(p, 'Регистрация').click();
  await p.locator('[name=name]').fill('Ольга');
  await p.locator('[name=email]').fill(email);
  await p.locator('[name=password]').fill('abc');
  await button(p, 'Зарегистрироваться').click();
  await expect(p.locator('input:invalid')).toHaveCount(1);
  await p.locator('[name=password]').fill(pass);
  await button(p, 'Зарегистрироваться').click();
  await expect(p.locator('.topic')).toHaveCount(3);
  await p.locator('.topic').first().click();
  await p.getByText('Надёжные пароли', { exact: true }).click();
  await expect(p.getByText('Длина и непредсказуемость')).toBeVisible();
  await button(p, 'Завершить урок').click();
  await expect(p.getByRole('heading', { name: 'Менеджеры паролей' })).toBeVisible();
  await p.reload();
  await expect(p.getByRole('heading', { name: 'Менеджеры паролей' })).toBeVisible();
  await button(p, 'Выйти').click();
  await expect(button(p, 'Войти')).toBeVisible();
  await login(p, email);
  await expect(p.getByText('1 из 9 уроков пройдено')).toBeVisible();
  await link(p, 'Профиль').click();
  await expect(p.getByText('Вы пока не завершили ни одного теста')).toBeVisible();
  await link(p, 'Практика').click();
  await button(p, 'Начать тест').first().click();
  for (let n = 0; n < 5; n++) {
    await p.locator('label.choice').first().click();
    await button(p, 'Проверить ответ').click();
    await expect(p.getByText('Правильный ответ', { exact: true })).toBeVisible();
    if (n === 0) await expect(p.locator('.feedback')).toContainText('Неверно');
    await button(p, n === 4 ? 'Завершить тест' : 'Дальше').click();
  }
  await expect(p.getByText('Разбор ошибок')).toBeVisible();
  await expect(p.getByText('10 / 70')).toBeVisible();
  await link(p, 'Профиль').click();
  await expect(p.getByText('10 из 70 баллов', { exact: false })).toBeVisible();
  await p.goto('/studio');
  await expect(p.getByText('Разделы курса')).toBeVisible();
  await expect(link(p, 'Управление')).toHaveCount(0);
});
test('Мобильная навигация, карточки и симулятор', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 770 });
  await p.goto('/');
  await button(p, 'Войти в деморежиме').click();
  await expect(p.locator('.topic')).toHaveCount(3);
  const fits = async () =>
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await fits();
  await button(p, 'Тёмная тема').click();
  await expect(p.locator('html')).toHaveClass('dark');
  await link(p, 'Обучение').click();
  await link(p, 'Карточки для повторения').click();
  await p.getByText('Показать ответ').click();
  await expect(p.locator('.flash')).toContainText('утечку');
  await button(p, 'Ещё раз').click();
  await expect(p.getByText('Карточка 2 из 9')).toBeVisible();
  await fits();
  await link(p, 'Практика').click();
  await p.locator('a[href="/practice/simulator"]').click();
  if (await p.getByText('Все сообщения распознаны верно!').isVisible()) {
    await fits();
    return;
  }
  await p.locator('.chips button').first().click();
  await button(p, 'Это фишинг').click();
  await expect(p.locator('.feedback')).toBeVisible();
  await fits();
});
test('Ошибки API и состояние ожидания', async ({ page: p }) => {
  await p.goto('/');
  await p.locator('[name=email]').fill('invalid@test.example');
  await p.locator('[name=password]').fill(pass);
  await button(p, 'Войти').click();
  await expect(p.getByRole('alert')).toContainText('Неверный email или пароль');
  let resume!: () => void;
  const delayed = new Promise<void>((r) => (resume = r));
  await p.route('**/api/progress/me', async (route) => {
    await delayed;
    await route.continue();
  });
  await button(p, 'Войти в деморежиме').click();
  await expect(p.getByRole('status')).toBeVisible();
  resume();
  await expect(p.locator('.topic')).toHaveCount(3);
});
test('Преподаватель создаёт и снимает с публикации тест', async ({ page: p }) => {
  test.skip(!process.env.DEMO_TEACHER_PASSWORD, 'Нужен демонстрационный аккаунт');
  const title = 'Проверка ' + Date.now();
  await login(p, process.env.DEMO_TEACHER_EMAIL!, process.env.DEMO_TEACHER_PASSWORD);
  await link(p, 'Управление').click();
  await button(p, 'Тесты').click();
  await button(p, 'Создать').click();
  await p.getByLabel('Раздел').selectOption('1');
  await p.getByLabel('Название').fill(title);
  await p.getByLabel('Описание').fill('Пробный вопрос для проверки');
  const choices = p.getByLabel('Добавить вопрос');
  await expect(choices.locator('option')).not.toHaveCount(1);
  await choices.selectOption({ index: 1 });
  await p.getByLabel('Опубликовать').check();
  await button(p, 'Сохранить').click();
  await expect(p.getByText(title)).toBeVisible();
  await link(p, 'Практика').click();
  await expect(p.getByText(title)).toBeVisible();
  await link(p, 'Управление').click();
  await button(p, 'Тесты').click();
  await p.getByText(title).click();
  await p.getByLabel('Опубликовать').uncheck();
  await button(p, 'Сохранить').click();
  await expect(p.getByText(title)).toBeVisible();
  await link(p, 'Практика').click();
  await expect(p.getByText(title)).toHaveCount(0);
});

test('Полная программа и проверка сертификата без авторизации', async ({ page: p, browser }) => {
  test.setTimeout(120000);
  await p.goto('/');
  await button(p, 'Регистрация').click();
  await p.locator('[name=name]').fill('Мария');
  await p.locator('[name=email]').fill('graduate' + Date.now() + '@test.example');
  await p.locator('[name=password]').fill(pass);
  await button(p, 'Зарегистрироваться').click();
  await expect(p.locator('.topic')).toHaveCount(3);
  for (let section = 0; section < 3; section++) {
    await link(p, 'Обучение').click();
    await p.locator('.topic').nth(section).click();
    await p.locator('a.row').first().click();
    for (let lesson = 0; lesson < 3; lesson++) {
      await expect(p.locator('article')).toContainText('Урок ' + (lesson + 1) + ' из 3');
      await button(p, 'Завершить урок').click();
    }
    await button(p, 'Начать тест').click();
    const answers = [
      [[1], [0, 1, 3], [2], [0], [0, 1, 2]],
      [[2], [1], [0], [0, 2, 3], [1]],
      [[0, 1, 2], [2], [0], [1], [0, 2, 3]],
    ][section];
    for (let i = 0; i < 5; i++) {
      for (const ix of answers[i]) await p.locator('label.choice').nth(ix).click();
      await button(p, 'Проверить ответ').click();
      await expect(p.locator('.feedback.good')).toBeVisible();
      if (!section && !i) {
        await p.reload();
        await expect(p.locator('.feedback.good')).toBeVisible();
      }
      await button(p, i === 4 ? 'Завершить тест' : 'Дальше').click();
    }
    await expect(p.getByText('70 / 70')).toBeVisible();
  }
  await link(p, 'Практика').click();
  await link(p, 'К сообщениям').click();
  for (const danger of [true, false, true, true, true, false, true, false, true, false]) {
    await button(p, danger ? 'Это фишинг' : 'Обычное сообщение').click();
    await expect(p.locator('.feedback.good')).toBeVisible();
    await button(p, 'Дальше').click();
  }
  await expect(p.getByText('Все сообщения распознаны верно!')).toBeVisible();
  await link(p, 'Профиль').click();
  await expect(p.locator('.metrics')).toContainText('310');
  await expect(p.locator('.badge:not(.locked)')).toHaveCount(6);
  await p.locator('a[href^="/verify/"]').click();
  await expect(p.getByText('Подлинность подтверждена')).toBeVisible();
  const publicPage = await browser.newPage();
  await publicPage.goto(p.url());
  await expect(publicPage.locator('.certificate h2')).toHaveText('Мария');
  await publicPage.close();
});

test('Обзор ученика на телефоне можно пропустить и снова открыть из профиля', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto('/');
  await button(p, 'Войти в деморежиме').click();
  await button(p, 'Тёмная тема').click();
  const open = p.getByRole('button', { name: /Быстрый обзор/ });
  const guide = p.getByRole('dialog', { name: 'Обзор для ученика' });
  await expect(open).toBeVisible();
  await expect(guide).toBeHidden();
  await open.click();
  await expect(guide).toContainText('Выберите первый урок');
  await button(p, 'Далее').click();
  await expect(guide).toContainText('Шаг 2 из 5');
  await button(p, 'Назад').click();
  await button(p, 'Пропустить').click();
  await p.reload();
  await expect(p.locator('.topic')).toHaveCount(3);
  await expect(open).toHaveCount(0);

  await link(p, 'Профиль').click();
  await open.click();
  for (const target of ['/learn', '/learn/cards', '/practice', '/practice/simulator', '/profile']) {
    await expect(guide.getByRole('link')).toHaveAttribute('href', target);
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await button(p, target === '/profile' ? 'Готово' : 'Далее').click();
  }
  await expect(guide).toBeHidden();
  await open.click();
  await guide.getByRole('button', { name: /Шаг 2/ }).click();
  await link(p, 'Открыть карточки').click();
  await expect(p.locator('.flash')).toBeVisible();
});

test('Обзор преподавателя ведёт на нужную вкладку управления', async ({ page: p }) => {
  test.skip(!process.env.DEMO_TEACHER_PASSWORD, 'Нужен демонстрационный аккаунт');
  await login(p, process.env.DEMO_TEACHER_EMAIL!, process.env.DEMO_TEACHER_PASSWORD);
  const open = p.getByRole('button', { name: /Быстрый обзор/ });
  const guide = p.getByRole('dialog', { name: 'Обзор для преподавателя' });
  await open.click();
  await expect(guide).toContainText('Соберите программу');
  await guide.getByRole('button', { name: /Шаг 4/ }).click();
  await link(p, 'Открыть тесты').click();
  await expect(button(p, 'Тесты')).toHaveAttribute('aria-pressed', 'true');
  await p.reload();
  await expect(button(p, 'Тесты')).toHaveAttribute('aria-pressed', 'true');
  await open.click();
  await guide.getByRole('button', { name: /Шаг 3/ }).click();
  await p.keyboard.press('Escape');
  await expect(guide).toBeHidden();
  await open.click();
  await expect(guide).toContainText('Шаг 1 из 5');
  await guide.getByRole('button', { name: /Шаг 5/ }).click();
  const stats = '**/api/teacher/stats*';
  await p.route(stats, (route) => route.abort('failed'));
  await link(p, 'Открыть результаты').click();
  await expect(button(p, 'Результаты')).toHaveAttribute('aria-pressed', 'true');
  await expect(p.getByRole('alert')).toContainText('загрузить список');
  await expect(p.getByText('Записи не найдены')).toHaveCount(0);
  await p.unroute(stats);
  await button(p, 'Повторить').click();
  await expect(p.getByText(/Средний результат/).first()).toBeVisible();
});
