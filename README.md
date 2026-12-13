# MemoryBoost

Тренажёр памяти, внимания и логики. Первая игра доступна без регистрации. После входа сохраняются история, награды и независимый уровень каждой игры. На устройстве с установленным приложением можно заниматься без сети.

![Главная страница с рекомендацией и двумя другими играми](docs/screens/home.png)

## Архитектура

Браузер загружает HTML5, CSS и модули JavaScript с Nginx. Canvas показывает ход игры и шаги вычислений. Элементы управления остаются обычными кнопками. Запросы JSON идут на тот же домен, по пути /api. FastAPI проверяет входные данные, читает серверную сессию и записывает данные через Psycopg в PostgreSQL 17. База доступна только в закрытой сети Compose.

| Каталог | Содержимое |
| --- | --- |
| web | Оболочка приложения, манифест, шрифты, графика и стили |
| web/js | Маршруты, экраны, запросы и очередь в IndexedDB |
| web/js/games | Три игры, генераторы и банк логических задач |
| backend/app | API, расчёт уровня, авторизация и команда администратора |
| backend/migrations | Последовательные SQL-миграции |
| ops | Сборка кеша, настройки Nginx и обслуживание базы |
| backend/tests, tests | Pytest, проверка генераторов, Playwright и axe |
| docs | Документация и примеры экранов |

## Локальный запуск

Понадобятся Docker с Compose 2.24.4 или новее, Git, POSIX-оболочка и OpenSSL. В Windows используйте WSL. Выполните в терминале.

```sh
git clone https://github.com/dorillo/MemoryBoost.git
cd MemoryBoost
sh ops/init.sh
docker compose up -d --build --wait
docker compose ps
```

Откройте [localhost:8080](http://localhost:8080). Используйте именно этот адрес, он записан в ORIGIN. Локальный HTTP предназначен только для localhost. Для запуска с телефона через интернет нужен HTTPS. При первом запуске создаются две случайные строки доступа в .env с правами владельца. Сценарий не перезаписывает существующий файл. Образ API сам применяет миграции. Не меняйте уже применённые SQL-файлы, добавляйте следующие по номеру.

Для остановки используйте `docker compose stop`, для повторного запуска — `docker compose up -d --wait`. Не добавляйте флаг удаления томов. Проверить работу можно по [health](http://localhost:8080/api/health).

## Развёртывание

На чистом сервере подготовьте DNS, Docker Compose, OpenSSL, Git и Certbot. Убедитесь, что порты 80 и 443 свободны. На сервере с существующим обратным прокси потребуется отдельная настройка маршрута. Команды для нового развёртывания выполняются из клонированного каталога. Подставьте имя своего домена.

```sh
DOMAIN=example.org
sh ops/init.sh "https://$DOMAIN"
printf 'DOMAIN=%s\nCOMPOSE_FILE=compose.yaml:compose.prod.yaml\n' "$DOMAIN" >> .env
mkdir -p /var/www/memoryboost-acme
certbot certonly --standalone -d "$DOMAIN"
docker compose config -q
docker compose up -d --build --wait
docker compose exec -T web nginx -t
curl -fsS "https://$DOMAIN/api/health"
```

Для продления создайте исполняемый сценарий вне репозитория, который переходит в каталог проекта и выполняет `docker compose exec -T web nginx -s reload`. Затем выполните `certbot reconfigure --cert-name "$DOMAIN" --webroot -w /var/www/memoryboost-acme --deploy-hook /absolute/path/to/renew`. Проверьте таймер Certbot и автозапуск Docker. Nginx получает только каталог сертификата выбранного домена. Рабочие контейнеры используют политику unless-stopped.

## Обновление

В рабочем каталоге выполните команды по очереди. При ошибке остановитесь и проверьте журнал. Действующий файл окружения сохраняйте.

```sh
sh ops/backup.sh
git pull --ff-only
docker compose up -d --build --wait
docker compose ps
docker compose exec -T web nginx -t
```

Проверьте /api/health на своём домене и вход в аккаунт. Закройте все старые вкладки приложения и откройте его снова для активации обновления. Порядок восстановления и создание администратора описаны в [руководстве](docs/admin.md).

## Документы

- [Объяснение проекта для защиты](EXPLANATION.md)
- [Требования и результаты проверки](REQUIREMENTS.md)
- [Техническое задание без данных участников](docs/spec.md)
- [Пояснительная записка](docs/report.md) и [расчёт сложности](docs/algorithm.md)
- [Руководство пользователя](docs/user.md) и [руководство администратора](docs/admin.md)
- [Программа, методика и результаты испытаний](docs/tests.md)
- [Дизайн-система](docs/design.md) и [экранные макеты](docs/screens.md)
