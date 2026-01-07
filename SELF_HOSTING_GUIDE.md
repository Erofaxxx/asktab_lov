# Руководство по самостоятельному хостингу AskTab

## Оглавление
1. [Обзор проекта](#обзор-проекта)
2. [Требования к хостингу](#требования-к-хостингу)
3. [Варианты миграции](#варианты-миграции)
4. [Вариант 1: Self-hosted Supabase](#вариант-1-self-hosted-supabase-рекомендуемый)
5. [Вариант 2: Полная миграция на Node.js + PostgreSQL](#вариант-2-полная-миграция-на-nodejs--postgresql)
6. [Настройка базы данных](#настройка-базы-данных)
7. [Edge Functions: возможности переноса](#edge-functions-возможности-переноса)
8. [Настройка файлового хранилища](#настройка-файлового-хранилища)
9. [Деплой фронтенда](#деплой-фронтенда)
10. [Переменные окружения](#переменные-окружения)

---

## Обзор проекта

**AskTab** — веб-приложение для анализа данных с ИИ, построенное на:

| Компонент | Технология |
|-----------|------------|
| Frontend | React 18 + Vite + TypeScript |
| UI | shadcn/ui + Tailwind CSS |
| Backend | Supabase (PostgreSQL + Auth + Storage + Edge Functions) |
| AI API | Внешний сервис `https://server.asktab.ru/api/analyze` |

### Зависимости от Supabase

Проект использует 4 сервиса Supabase:

1. **PostgreSQL Database** — хранение пользователей, чатов, сообщений, метаданных файлов
2. **Auth** — аутентификация по логину/паролю
3. **Storage** — хранение загруженных CSV/Excel файлов
4. **Edge Functions** — 3 serverless функции на Deno

---

## Требования к хостингу

### Минимальные требования для Beget

| Требование | Минимум | Рекомендуется |
|------------|---------|---------------|
| VPS/VDS | 1 CPU, 1 GB RAM | 2 CPU, 2 GB RAM |
| Диск | 10 GB SSD | 20+ GB SSD |
| ОС | Ubuntu 20.04+ | Ubuntu 22.04 LTS |
| PostgreSQL | 14+ | 17 |
| Node.js | 18+ | 20 LTS |
| Docker | 20.10+ | 24+ (для Supabase) |

> **Важно:** Обычный shared-хостинг Beget **НЕ подойдёт**. Нужен VPS/VDS или Cloud-сервер.

---

## Варианты миграции

### Сравнение вариантов

| Критерий | Self-hosted Supabase | Node.js Backend |
|----------|---------------------|-----------------|
| Сложность | Средняя | Высокая |
| Изменения кода | Минимальные | Значительные |
| Время | 2-4 часа | 2-5 дней |
| Поддержка | Документация Supabase | Самостоятельно |
| Ресурсы сервера | 4+ GB RAM | 2 GB RAM |
| MySQL совместимость | Нет | Да (с переписыванием) |

**Рекомендация:** Используйте **Вариант 1 (Self-hosted Supabase)**, если ваш VPS имеет минимум 4 GB RAM.

---

## Вариант 1: Self-hosted Supabase (Рекомендуемый)

### Шаг 1: Подготовка VPS

```bash
# Подключитесь к серверу
ssh root@your-server-ip

# Обновите систему
apt update && apt upgrade -y

# Установите Docker и Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
apt install docker-compose-plugin -y

# Установите Git
apt install git -y
```

### Шаг 2: Установка Supabase

```bash
# Клонируйте репозиторий Supabase
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker

# Скопируйте пример конфигурации
cp .env.example .env
```

### Шаг 3: Настройка .env для Supabase

Отредактируйте файл `.env`:

```bash
nano .env
```

**Критичные настройки:**

```env
# Измените на ваш домен
SITE_URL=https://your-domain.ru
API_EXTERNAL_URL=https://api.your-domain.ru

# ОБЯЗАТЕЛЬНО измените секреты (сгенерируйте новые!)
# Генерация: openssl rand -base64 32
POSTGRES_PASSWORD=ваш_надёжный_пароль_postgres
JWT_SECRET=ваш_секретный_ключ_jwt_минимум_32_символа
ANON_KEY=сгенерируйте_anon_key
SERVICE_ROLE_KEY=сгенерируйте_service_role_key

# SMTP для отправки писем (опционально)
SMTP_HOST=smtp.yandex.ru
SMTP_PORT=465
SMTP_USER=your-email@yandex.ru
SMTP_PASS=your-app-password
SMTP_SENDER_NAME=AskTab

# Дополнительные настройки
ENABLE_EMAIL_SIGNUP=true
ENABLE_EMAIL_AUTOCONFIRM=true
```

### Генерация JWT ключей

```bash
# Установите node для генерации ключей
apt install nodejs npm -y

# Создайте скрипт генерации
cat > generate-keys.js << 'EOF'
const crypto = require('crypto');

const jwtSecret = crypto.randomBytes(32).toString('base64');

// Создаём ANON_KEY
const anonPayload = {
  role: 'anon',
  iss: 'supabase',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60) // 10 лет
};

// Создаём SERVICE_ROLE_KEY
const servicePayload = {
  role: 'service_role',
  iss: 'supabase',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60)
};

function base64url(str) {
  return Buffer.from(str).toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createJWT(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const headerB64 = base64url(JSON.stringify(header));
  const payloadB64 = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${headerB64}.${payloadB64}.${signature}`;
}

console.log('JWT_SECRET=' + jwtSecret);
console.log('ANON_KEY=' + createJWT(anonPayload, jwtSecret));
console.log('SERVICE_ROLE_KEY=' + createJWT(servicePayload, jwtSecret));
EOF

node generate-keys.js
```

### Шаг 4: Запуск Supabase

```bash
# Запустите все сервисы
docker compose up -d

# Проверьте статус
docker compose ps

# Просмотр логов
docker compose logs -f
```

Supabase Studio будет доступен на `http://your-server-ip:3000`

### Шаг 5: Настройка Nginx (reverse proxy)

```bash
apt install nginx certbot python3-certbot-nginx -y

# Создайте конфигурацию
cat > /etc/nginx/sites-available/supabase << 'EOF'
# API
server {
    listen 80;
    server_name api.your-domain.ru;

    location / {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

# Studio (админка)
server {
    listen 80;
    server_name studio.your-domain.ru;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}

# Frontend
server {
    listen 80;
    server_name your-domain.ru www.your-domain.ru;
    root /var/www/asktab/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
EOF

ln -s /etc/nginx/sites-available/supabase /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# Получите SSL сертификаты
certbot --nginx -d your-domain.ru -d api.your-domain.ru -d studio.your-domain.ru
```

### Шаг 6: Импорт схемы базы данных

```bash
# Подключитесь к PostgreSQL
docker compose exec db psql -U postgres

# Или используйте файл миграции из проекта
cat supabase/migrations/20260105190057_remix_migration_from_pg_dump.sql | \
  docker compose exec -T db psql -U postgres -d postgres
```

**Или через Supabase Studio:**
1. Откройте `https://studio.your-domain.ru`
2. SQL Editor → New Query
3. Вставьте содержимое файла `supabase/migrations/20260105190057_remix_migration_from_pg_dump.sql`
4. Run

### Шаг 7: Создание Storage Bucket

В Supabase Studio:
1. Storage → New bucket
2. Name: `user-files`
3. Public: **No** (приватный)
4. Создайте политики доступа:

```sql
-- Политики для storage.objects (bucket: user-files)

-- Пользователи могут загружать файлы в свою папку
CREATE POLICY "Users can upload own files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Пользователи могут читать свои файлы
CREATE POLICY "Users can read own files"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Пользователи могут удалять свои файлы
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);
```

### Шаг 8: Настройка Auth Trigger

Создайте триггер для автоматического создания профиля при регистрации:

```sql
-- В Supabase Studio → SQL Editor

-- Создание функции (если не импортирована)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, telegram_username, promo_code)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'telegram_username',
    NEW.raw_user_meta_data->>'promo_code'
  );
  RETURN NEW;
END;
$$;

-- Создание триггера
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### Шаг 9: Деплой Edge Functions

Supabase Edge Functions работают на Deno. Для self-hosted версии нужно использовать `supabase-edge-runtime`:

```bash
# В директории supabase/docker добавьте в docker-compose.yml:
```

```yaml
  functions:
    image: supabase/edge-runtime:latest
    restart: unless-stopped
    depends_on:
      - db
    environment:
      - JWT_SECRET=${JWT_SECRET}
      - SUPABASE_URL=http://kong:8000
      - SUPABASE_ANON_KEY=${ANON_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}
      - TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN}
      - TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID}
    volumes:
      - /path/to/your/asktab/supabase/functions:/home/deno/functions
    ports:
      - "9000:9000"
```

**Или разверните функции как отдельный Node.js сервис** (см. Вариант 2).

### Шаг 10: Обновление фронтенда

Измените `.env` файл в проекте:

```env
VITE_SUPABASE_URL=https://api.your-domain.ru
VITE_SUPABASE_PUBLISHABLE_KEY=ваш_новый_anon_key
```

Соберите и задеплойте:

```bash
npm install
npm run build

# Скопируйте на сервер
scp -r dist/* root@your-server-ip:/var/www/asktab/dist/
```

---

## Вариант 2: Полная миграция на Node.js + PostgreSQL

Этот вариант требует значительных изменений кода, но даёт больше контроля и работает на меньших ресурсах.

### Архитектура замены

```
┌─────────────────────────────────────────────────────────────┐
│                         БЫЛО                                 │
├─────────────────────────────────────────────────────────────┤
│  Frontend (React) → Supabase Client → Supabase Cloud        │
│                     ↓                                        │
│                     Auth, Database, Storage, Edge Functions │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                        СТАНЕТ                                │
├─────────────────────────────────────────────────────────────┤
│  Frontend (React) → REST API → Node.js/Express Backend      │
│                                ↓                             │
│                     PostgreSQL + JWT Auth + MinIO/Local FS  │
└─────────────────────────────────────────────────────────────┘
```

### Необходимые изменения в коде

#### 1. Создание Node.js Backend

Создайте новую папку `backend/` и структуру:

```
backend/
├── src/
│   ├── index.ts
│   ├── config/
│   │   └── database.ts
│   ├── middleware/
│   │   └── auth.ts
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── chats.ts
│   │   ├── messages.ts
│   │   ├── files.ts
│   │   └── analyze.ts
│   ├── services/
│   │   └── storage.ts
│   └── utils/
│       └── jwt.ts
├── package.json
└── tsconfig.json
```

#### 2. Package.json для backend

```json
{
  "name": "asktab-backend",
  "version": "1.0.0",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "pg": "^8.11.3",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "multer": "^1.4.5-lts.1",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "uuid": "^9.0.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/pg": "^8.10.9",
    "@types/bcryptjs": "^2.4.6",
    "@types/jsonwebtoken": "^9.0.5",
    "@types/multer": "^1.4.11",
    "@types/cors": "^2.8.17",
    "@types/uuid": "^9.0.7",
    "tsx": "^4.7.0",
    "typescript": "^5.3.3"
  }
}
```

#### 3. Пример базового сервера

```typescript
// backend/src/index.ts
import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import authRoutes from './routes/auth';
import chatsRoutes from './routes/chats';
import messagesRoutes from './routes/messages';
import filesRoutes from './routes/files';
import analyzeRoutes from './routes/analyze';

const app = express();

app.use(cors());
app.use(express.json());

// Database connection
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Routes
app.use('/auth', authRoutes);
app.use('/chats', chatsRoutes);
app.use('/messages', messagesRoutes);
app.use('/files', filesRoutes);
app.use('/functions/v1', analyzeRoutes);

app.listen(3001, () => {
  console.log('Backend running on port 3001');
});
```

#### 4. Пример маршрута авторизации

```typescript
// backend/src/routes/auth.ts
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../index';

const router = Router();

// Регистрация
router.post('/signup', async (req, res) => {
  const { username, password, telegram_username } = req.body;

  try {
    // Проверка уникальности
    const existing = await pool.query(
      'SELECT id FROM profiles WHERE username = $1',
      [username]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Хеширование пароля
    const hashedPassword = await bcrypt.hash(password, 10);

    // Создание пользователя
    const result = await pool.query(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id`,
      [`${username}@temp.local`, hashedPassword]
    );

    const userId = result.rows[0].id;

    // Создание профиля
    await pool.query(
      `INSERT INTO profiles (id, username, telegram_username)
       VALUES ($1, $2, $3)`,
      [userId, username, telegram_username]
    );

    // Генерация токена
    const token = jwt.sign(
      { sub: userId, email: `${username}@temp.local` },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    res.json({
      access_token: token,
      user: { id: userId, email: `${username}@temp.local` }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Вход
router.post('/token', async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      'SELECT id, password_hash FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { sub: user.id, email },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    res.json({
      access_token: token,
      user: { id: user.id, email }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
```

#### 5. Изменения в схеме БД для самостоятельного хостинга

```sql
-- Добавьте таблицу users вместо auth.users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Измените foreign keys в существующих таблицах
ALTER TABLE profiles DROP CONSTRAINT profiles_id_fkey;
ALTER TABLE profiles ADD CONSTRAINT profiles_id_fkey
    FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE chats DROP CONSTRAINT chats_user_id_fkey;
ALTER TABLE chats ADD CONSTRAINT chats_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- И так далее для остальных таблиц...
```

#### 6. Изменения во фронтенде

Замените Supabase клиент на REST API вызовы:

```typescript
// src/lib/api.ts
const API_URL = import.meta.env.VITE_API_URL;

export const api = {
  async signUp(username: string, password: string, telegram?: string) {
    const res = await fetch(`${API_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, telegram_username: telegram })
    });
    return res.json();
  },

  async signIn(username: string, password: string) {
    const res = await fetch(`${API_URL}/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `${username}@temp.local`,
        password
      })
    });
    const data = await res.json();
    if (data.access_token) {
      localStorage.setItem('token', data.access_token);
    }
    return data;
  },

  async getChats() {
    const res = await fetch(`${API_URL}/chats`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });
    return res.json();
  },

  // ... остальные методы
};
```

---

## Настройка базы данных

### PostgreSQL (Рекомендуется)

```bash
# Установка PostgreSQL
apt install postgresql postgresql-contrib -y

# Создание пользователя и базы
sudo -u postgres psql
```

```sql
CREATE USER asktab WITH PASSWORD 'secure_password';
CREATE DATABASE asktab OWNER asktab;
GRANT ALL PRIVILEGES ON DATABASE asktab TO asktab;
\q
```

```bash
# Импорт схемы
psql -U asktab -d asktab -f supabase/migrations/20260105190057_remix_migration_from_pg_dump.sql
```

### MySQL (Требует конвертации)

MySQL **не рекомендуется** из-за:
- Нет нативной поддержки UUID (нужен CHAR(36) или BINARY(16))
- Нет RLS (Row Level Security)
- Отличия в синтаксисе триггеров

Если всё же нужен MySQL, потребуется конвертация схемы:

```sql
-- MySQL версия (пример)
CREATE TABLE profiles (
    id CHAR(36) PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    promo_code VARCHAR(255),
    telegram_username VARCHAR(255)
);

CREATE TABLE chats (
    id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id CHAR(36) NOT NULL,
    title VARCHAR(255) DEFAULT 'Новый чат',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- И так далее...
```

---

## Edge Functions: возможности переноса

### Анализ текущих Edge Functions

| Функция | Назначение | Сложность переноса |
|---------|------------|-------------------|
| `chat-with-julius` | Прокси к AI API | Средняя |
| `delete-user` | Удаление аккаунта | Низкая |
| `notify-new-user` | Telegram уведомление | Низкая |

### Условия для переноса

#### Вариант A: Supabase Edge Runtime (Self-hosted)
- Требует Docker
- Полная совместимость с Deno
- Работает из коробки

#### Вариант B: Конвертация в Node.js
Все три функции можно переписать на Node.js/Express:

```typescript
// routes/analyze.ts - замена chat-with-julius
import { Router } from 'express';
import { pool } from '../index';
import FormData from 'form-data';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import iconv from 'iconv-lite';

const router = Router();

router.post('/chat-with-julius', async (req, res) => {
  const { message, chat_id, file_ids } = req.body;

  // Получить историю чата
  const historyResult = await pool.query(
    `SELECT role, content, metadata FROM messages
     WHERE chat_id = $1
     ORDER BY timestamp ASC LIMIT 10`,
    [chat_id]
  );

  // Загрузить файл
  let fileBuffer = null;
  let filename = 'data.csv';

  if (file_ids?.length > 0) {
    const fileResult = await pool.query(
      'SELECT * FROM user_files WHERE id = $1',
      [file_ids[0]]
    );

    if (fileResult.rows.length > 0) {
      const fileInfo = fileResult.rows[0];
      filename = fileInfo.file_name;
      const filePath = path.join(process.env.UPLOAD_DIR!, fileInfo.file_path);
      fileBuffer = fs.readFileSync(filePath);

      // Конвертация кодировки для CSV
      if (filename.endsWith('.csv')) {
        const content = iconv.decode(fileBuffer, 'win1251');
        fileBuffer = Buffer.from(content, 'utf8');
      }
    }
  }

  // Отправка в AI API
  const formData = new FormData();
  formData.append('file', fileBuffer, filename);
  formData.append('query', message);
  formData.append('chat_history', JSON.stringify(historyResult.rows));

  const apiResponse = await fetch('https://server.asktab.ru/api/analyze', {
    method: 'POST',
    body: formData,
    timeout: 180000
  });

  const apiData = await apiResponse.json();
  res.json(apiData);
});

export default router;
```

#### Вариант C: Cloudflare Workers / Vercel Edge Functions
Если нужны Edge Functions без self-hosted Supabase:
- Cloudflare Workers (бесплатно до 100k запросов/день)
- Vercel Edge Functions
- AWS Lambda@Edge

---

## Настройка файлового хранилища

### Вариант A: Локальная файловая система

```typescript
// backend/src/services/storage.ts
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Создаём директорию если не существует
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userId = req.user.id; // из JWT
    const userDir = path.join(UPLOAD_DIR, userId);

    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }

    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `${Date.now()}-${uuidv4()}${ext}`;
    cb(null, filename);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.csv', '.xlsx', '.xls', '.xlsm'];
    const ext = path.extname(file.originalname).toLowerCase();

    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});
```

### Вариант B: MinIO (S3-совместимое хранилище)

```bash
# Установка MinIO через Docker
docker run -d \
  --name minio \
  -p 9000:9000 \
  -p 9001:9001 \
  -e MINIO_ROOT_USER=admin \
  -e MINIO_ROOT_PASSWORD=secure_password \
  -v /data/minio:/data \
  minio/minio server /data --console-address ":9001"
```

```typescript
// Использование MinIO с AWS SDK
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

const s3 = new S3Client({
  endpoint: 'http://localhost:9000',
  region: 'us-east-1',
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY!,
    secretAccessKey: process.env.MINIO_SECRET_KEY!,
  },
  forcePathStyle: true,
});
```

---

## Деплой фронтенда

### Сборка проекта

```bash
# В корне проекта
npm install
npm run build
```

### Деплой на Nginx

```bash
# Копирование файлов
scp -r dist/* root@your-server:/var/www/asktab/

# Права доступа
chown -R www-data:www-data /var/www/asktab
chmod -R 755 /var/www/asktab
```

### Конфигурация Nginx для SPA

```nginx
server {
    listen 80;
    server_name your-domain.ru;
    root /var/www/asktab;
    index index.html;

    # SPA routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Кеширование статики
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
    gzip_min_length 1000;
}
```

---

## Переменные окружения

### Frontend (.env)

```env
# Self-hosted Supabase
VITE_SUPABASE_URL=https://api.your-domain.ru
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key

# Или для Node.js backend
VITE_API_URL=https://api.your-domain.ru
```

### Backend (.env)

```env
# Database
DATABASE_URL=postgresql://asktab:password@localhost:5432/asktab

# Auth
JWT_SECRET=your_jwt_secret_minimum_32_characters

# Storage
UPLOAD_DIR=/var/www/uploads
# или для MinIO
MINIO_ENDPOINT=http://localhost:9000
MINIO_ACCESS_KEY=admin
MINIO_SECRET_KEY=secure_password
MINIO_BUCKET=user-files

# Telegram (опционально)
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id

# AI Service
AI_API_URL=https://server.asktab.ru/api/analyze
```

---

## Чеклист миграции

### Вариант 1: Self-hosted Supabase

- [ ] VPS с 4+ GB RAM
- [ ] Установлен Docker и Docker Compose
- [ ] Клонирован репозиторий Supabase
- [ ] Настроен .env с JWT ключами
- [ ] Запущены Docker контейнеры
- [ ] Настроен Nginx reverse proxy
- [ ] Получены SSL сертификаты
- [ ] Импортирована схема БД
- [ ] Создан storage bucket
- [ ] Настроены storage policies
- [ ] Создан auth trigger
- [ ] Задеплоены edge functions
- [ ] Обновлён .env фронтенда
- [ ] Собран и задеплоен фронтенд
- [ ] Протестирована регистрация
- [ ] Протестирован вход
- [ ] Протестирована загрузка файлов
- [ ] Протестирован анализ данных

### Вариант 2: Node.js Backend

- [ ] VPS с 2+ GB RAM
- [ ] Установлен Node.js 18+
- [ ] Установлен PostgreSQL
- [ ] Создана база данных
- [ ] Импортирована схема (с модификациями)
- [ ] Создан Node.js backend
- [ ] Реализованы auth endpoints
- [ ] Реализованы chat/messages endpoints
- [ ] Реализована загрузка файлов
- [ ] Реализован прокси к AI API
- [ ] Настроен PM2 для Node.js
- [ ] Настроен Nginx
- [ ] Получены SSL сертификаты
- [ ] Модифицирован фронтенд (API клиент)
- [ ] Собран и задеплоен фронтенд
- [ ] Полное тестирование

---

## Поддержка и отладка

### Логи

```bash
# Supabase логи
cd supabase/docker && docker compose logs -f

# Nginx логи
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log

# PostgreSQL логи
tail -f /var/log/postgresql/postgresql-17-main.log

# Node.js (если используете PM2)
pm2 logs asktab-backend
```

### Частые проблемы

| Проблема | Решение |
|----------|---------|
| CORS ошибки | Проверьте заголовки в Nginx/Express |
| Auth не работает | Проверьте JWT_SECRET совпадает везде |
| Файлы не загружаются | Проверьте права на папку uploads |
| 502 Bad Gateway | Проверьте что backend запущен |
| База не доступна | Проверьте pg_hba.conf и firewall |

---

## Заключение

**Рекомендуемый путь для Beget VPS:**

1. Если VPS имеет **4+ GB RAM** → Self-hosted Supabase
2. Если VPS имеет **2-4 GB RAM** → Node.js backend
3. Для shared-хостинга → Проект **не подходит**, нужен VPS

**Примерное время:**
- Self-hosted Supabase: 2-4 часа
- Node.js backend: 2-5 дней (зависит от опыта)

**Важно:** Сохраните резервную копию текущей базы данных Supabase перед миграцией!

```bash
# Экспорт данных из Supabase
npx supabase db dump --db-url "postgresql://postgres:password@db.kvezfoonafmdlguprmsx.supabase.co:5432/postgres" > backup.sql
```
