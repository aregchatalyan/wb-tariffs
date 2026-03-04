# WB Tariffs Service

Сервис для автоматического получения тарифов Wildberries (коробы) и синхронизации данных в Google Таблицы.

## Что делает сервис

| Задача | Расписание (по умолчанию) |
|---|---|
| Запрос тарифов у WB API и сохранение в PostgreSQL | каждый час в 00 минут |
| Обновление данных во всех Google Таблицах из БД | каждый час в 05 минут |

- Данные хранятся **одной записью на пару (дата, склад)**. Ежечасные запросы **перезаписывают** запись того же дня — история накапливается по дням.
- Данные в Google Таблицах отсортированы по **базовой ставке доставки** (коэффициенту) по возрастанию.
- Поддерживается произвольное количество Google Таблиц (список ID через запятую).

---

## Структура проекта

```
wb-tariffs-service/
├── src/
│   ├── config/index.js          # Чтение env-переменных
│   ├── db/knex.js               # Подключение к PostgreSQL
│   ├── services/
│   │   ├── wb.service.js        # Запрос WB API + сохранение в БД
│   │   └── sheets.service.js    # Запись данных в Google Таблицы
│   ├── jobs/
│   │   ├── fetchTariffs.job.js  # Cron-задача: WB → БД
│   │   └── updateSheets.job.js  # Cron-задача: БД → Google Sheets
│   └── index.js                 # Точка входа
├── migrations/
│   └── 20240101000000_create_wb_tariffs.js
├── Dockerfile
├── docker-compose.yml
├── knexfile.js
├── .env.example
├── google-credentials.example.json
└── README.md
```

---

## Предварительные требования

- [Docker](https://docs.docker.com/get-docker/) и [Docker Compose](https://docs.docker.com/compose/install/) (v2+)
- Токен API Wildberries
- Сервисный аккаунт Google с доступом к Google Sheets API

---

## Шаг 1 — Настройка Wildberries API

1. Войдите в [личный кабинет WB](https://seller.wildberries.ru/).
2. Перейдите в **Настройки → Доступ к API**.
3. Создайте или скопируйте существующий токен с правами на получение тарифов.

---

## Шаг 2 — Настройка Google Sheets

### 2.1 Создание проекта и сервисного аккаунта

1. Откройте [Google Cloud Console](https://console.cloud.google.com/).
2. Создайте новый проект (или выберите существующий).
3. Перейдите в **APIs & Services → Library** и включите **Google Sheets API**.
4. Перейдите в **APIs & Services → Credentials → Create Credentials → Service Account**.
5. Задайте имя, нажмите **Done**.
6. Откройте созданный сервисный аккаунт → вкладка **Keys → Add Key → Create new key → JSON**.
7. Сохраните скачанный файл как `google-credentials.json` в корне проекта.

### 2.2 Создание Google Таблиц

1. Создайте одну или несколько Google Таблиц.
2. В каждой таблице добавьте лист с именем **`stocks_coefs`**.
3. Откройте настройки доступа таблицы (**Share**) и добавьте **email сервисного аккаунта** (вида `xxx@project-id.iam.gserviceaccount.com`) с правом **Editor**.
4. Скопируйте **ID таблицы** из URL:
   ```
   https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit
   ```

---

## Шаг 3 — Конфигурация

### 3.1 Файл `.env`

Скопируйте шаблон и заполните значения:

```bash
cp .env.example .env
```

Обязательные переменные:

| Переменная | Описание |
|---|---|
| `WB_API_KEY` | Токен API Wildberries |
| `POSTGRES_PASSWORD` | Пароль для PostgreSQL |
| `GOOGLE_SPREADSHEET_IDS` | ID таблиц через запятую |

Пример `.env`:

```dotenv
WB_API_KEY=eyJhbGciOiJFUzI1NiIsInR5cCI...

POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=wb_tariffs
POSTGRES_USER=postgres
POSTGRES_PASSWORD=supersecret

GOOGLE_CREDENTIALS_PATH=./google-credentials.json
GOOGLE_SPREADSHEET_IDS=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms,1abc...xyz

CRON_WB_FETCH=0 * * * *
CRON_SHEETS_UPDATE=5 * * * *

LOG_LEVEL=info
```

### 3.2 Файл `google-credentials.json`

Поместите скачанный JSON сервисного аккаунта в корень проекта:

```bash
cp ~/Downloads/your-service-account-key.json ./google-credentials.json
```

> Файл монтируется в контейнер как read-only volume и **не попадает в git** (`.gitignore`).

---

## Шаг 4 — Запуск

```bash
docker compose up
```

Сервис при старте:
1. Дождётся готовности PostgreSQL.
2. Применит миграции (создаст таблицу `wb_tariffs`).
3. **Немедленно** выполнит первый запрос к WB API и обновит Google Таблицы.
4. Запустит cron-задачи по расписанию.

Запуск в фоне:

```bash
docker compose up -d
docker compose logs -f app
```

Остановка:

```bash
docker compose down
```

Остановка с удалением данных PostgreSQL:

```bash
docker compose down -v
```

---

## Структура БД

### Таблица `wb_tariffs`

| Колонка | Тип | Описание |
|---|---|---|
| `id` | integer PK | Автоинкремент |
| `tariff_date` | date | День, к которому относится тариф |
| `warehouse_name` | varchar | Название склада WB |
| `box_delivery_base` | decimal | Базовая ставка доставки (коэффициент) |
| `box_delivery_liter` | decimal | Ставка доставки за литр |
| `box_storage_base` | decimal | Базовая ставка хранения |
| `box_storage_liter` | decimal | Ставка хранения за литр |
| `box_delivery_and_storage_expr` | text | Выражение из API WB |
| `dt_next_box` | timestamp | Следующее изменение тарифа |
| `dt_till_max` | timestamp | Максимальная дата действия |
| `created_at` | timestamp | Дата первой записи |
| `updated_at` | timestamp | Дата последнего обновления |

Уникальный индекс: `(tariff_date, warehouse_name)` — гарантирует одну запись на пару (день, склад).

---

## Формат данных в Google Таблицах

Лист `stocks_coefs`, колонки (отсортировано по **базовой ставке** по возрастанию):

| Дата | Склад | Базовая ставка доставки | Ставка доставки за литр | Базовая ставка хранения | Ставка хранения за литр | Выражение | Следующее изменение | Макс. дата |
|---|---|---|---|---|---|---|---|---|

---

## Переменные окружения — справка

| Переменная | По умолчанию | Описание |
|---|---|---|
| `WB_API_KEY` | — | **Обязательно.** Токен WB API |
| `POSTGRES_HOST` | `postgres` | Хост PostgreSQL |
| `POSTGRES_PORT` | `5432` | Порт PostgreSQL |
| `POSTGRES_DB` | `wb_tariffs` | Имя базы данных |
| `POSTGRES_USER` | `postgres` | Пользователь БД |
| `POSTGRES_PASSWORD` | — | **Обязательно.** Пароль БД |
| `GOOGLE_CREDENTIALS_PATH` | `./google-credentials.json` | Путь к JSON сервисного аккаунта |
| `GOOGLE_SPREADSHEET_IDS` | — | **Обязательно.** ID таблиц через запятую |
| `CRON_WB_FETCH` | `0 * * * *` | Расписание запроса WB API |
| `CRON_SHEETS_UPDATE` | `5 * * * *` | Расписание обновления Google Таблиц |
| `LOG_LEVEL` | `info` | Уровень логирования (`debug`, `info`, `warn`, `error`) |

---

## Частые проблемы

**`403 Forbidden` при обращении к Google Sheets**
→ Убедитесь, что email сервисного аккаунта добавлен как **Editor** во все таблицы.

**`401 Unauthorized` от WB API**
→ Проверьте значение `WB_API_KEY` в `.env`.

**Лист `stocks_coefs` не найден**
→ Убедитесь, что в каждой таблице существует лист с точным именем `stocks_coefs`.

**Контейнер `app` перезапускается**
→ Запустите `docker compose logs app` для просмотра ошибок.
