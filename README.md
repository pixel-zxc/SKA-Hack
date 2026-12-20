# CyberLearn

Учебная платформа по кибербезопасности. Ученики изучают защиту аккаунтов, распознают фишинг и проверяют знания. Преподаватели создают материалы и отслеживают результаты.

## Запуск через Docker

Установите Docker с Compose v2. В Windows запустите Docker Desktop в режиме Linux-контейнеров. Для первой сборки нужен интернет. Java, Maven и Node.js отдельно устанавливать не нужно.

Если проект уже скачан, откройте терминал в папке с `docker-compose.yml` и выполните только последнюю команду.

```sh
git clone https://github.com/pixel-zxc/SKA-Hack.git
cd SKA-Hack
docker compose --env-file .env.example up -d --build --wait
```

Откройте [localhost:3000](http://localhost:3000) и нажмите **«Войти в деморежиме»**. Для личного прогресса выберите «Регистрация». Для входа преподавателя используйте `teacher@cyberlearn.example` и пароль `Teach-2026!Lesson`.

| Действие | Команда |
| --- | --- |
| Проверить состояние | `docker compose --env-file .env.example ps` |
| Посмотреть журнал сервера | `docker compose --env-file .env.example logs --tail=80 backend` |
| Остановить с сохранением данных | `docker compose --env-file .env.example down` |

Настройки `.env.example` предназначены для локальной демонстрации. Перед публикацией на сервере [настройте окружение](GUIDE.md#перед-внешним-развёртыванием).

## Запуск в IntelliJ IDEA

Для разработки запустите Docker Desktop и откройте корень проекта с `pom.xml`. Выберите **JDK 21** в Project SDK и в **Settings → Build Tools → Maven → Runner → JRE**. Запустите конфигурацию **CyberLearn Maven** и откройте [localhost:3000](http://localhost:3000). Если приложение уже запущено через Docker, сначала остановите его, чтобы освободить порт 3000.

При ошибке `UnsupportedClassVersionError` с версиями 65 и 61 проверьте в PowerShell, какую Java использует Maven.

```powershell
.\mvnw.cmd -version
```

Если видите Java 17, укажите в `JAVA_HOME` фактическую папку JDK 21, которая содержит `bin\javac.exe`. Перезапустите IDEA и повторите проверку.

## Основные возможности

- **Ученик** проходит уроки, повторяет материал по карточкам, решает тесты с объяснениями и разбирает учебные сообщения в симуляторе фишинга. В профиле доступны история попыток, достижения и сертификаты.
- **Преподаватель** в разделе «Управление» создаёт курсы и разделы, публикует уроки и вопросы, собирает тесты, задаёт лимит попыток и смотрит результаты учеников.
- **«Быстрый обзор»** на главной показывает пять шагов для вашей роли. Открыть его снова можно из профиля.

## REST API

Базовый адрес — `http://localhost:3000/api`. В таблице пути указаны относительно него. Для запросов с телом используйте JSON.

| Метод и путь | Назначение |
| --- | --- |
| `POST /auth/register`, `POST /auth/login` | Регистрация и вход |
| `GET /courses`, `GET /courses/{id}/lessons` | Курсы и уроки курса |
| `GET /lessons/{id}`, `POST /lessons/{id}/complete` | Открыть и завершить урок |
| `GET /cards`, `GET /tests` | Карточки и тесты |
| `POST /tests/{id}/attempts` | Начать попытку по ID теста |
| `POST /tests/attempts/{id}/answers`, `POST /tests/attempts/{id}/complete` | Отправить ответ и завершить тест по ID попытки |
| `GET /phishing/scenarios`, `POST /phishing/scenarios/{id}/check` | Получить сообщения и проверить решение |
| `GET /progress/me`, `GET /progress/me/history` | Прогресс и история тестов |
| `GET /certificates/verify/{number}` | Публичная проверка сертификата |
| `GET /teacher/stats` | Результаты учеников для преподавателя |
| `GET /teacher/{type}`, `POST /teacher/{type}` | Список и создание материалов |
| `PUT /teacher/{type}/{id}`, `DELETE /teacher/{type}/{id}` | Изменение и скрытие материала |

Для `{type}` используйте `courses`, `sections`, `lessons`, `questions` или `tests`. Методы `/teacher` доступны преподавателю и администратору.

### Пример запроса в PowerShell

Войдите в деморежим и запросите список курсов. Для защищённых методов передавайте поле `accessToken` из ответа в заголовке `Authorization`.

```powershell
$api = "http://localhost:3000/api"
$session = Invoke-RestMethod -Method Post -Uri "$api/auth/demo" -Headers @{"X-CyberLearn" = "1"}
Invoke-RestMethod -Uri "$api/courses" -Headers @{Authorization = "Bearer $($session.accessToken)"}
```

Все методы и схемы данных доступны в [Swagger UI для Docker](http://localhost:3000/swagger-ui/index.html) и [OpenAPI JSON](http://localhost:3000/v3/api-docs). При запуске из IDEA используйте [Swagger UI на порту 8090](http://localhost:8090/swagger-ui/index.html).

[Подробное руководство, архитектура и тесты](GUIDE.md) · [Сценарий демонстрации](DEMO.md)
