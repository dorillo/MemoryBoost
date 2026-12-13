CREATE TABLE users (
 id serial PRIMARY KEY,
 login varchar(32) UNIQUE NOT NULL,
 password_hash text NOT NULL,
 name varchar(48) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 settings jsonb NOT NULL DEFAULT '{"theme":"light","reminders":false}',
 admin boolean NOT NULL DEFAULT false
);
CREATE TABLE logins (
 digest bytea PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 expires timestamptz NOT NULL DEFAULT now() + interval '30 days'
);
CREATE INDEX ON logins(user_id);
CREATE TABLE games (
 id serial PRIMARY KEY, code varchar(24) UNIQUE NOT NULL,
 category varchar(24) NOT NULL,
 title varchar(40) NOT NULL, description varchar(160) NOT NULL,
 base_difficulty smallint NOT NULL DEFAULT 1 CHECK(base_difficulty BETWEEN 1 AND 10),
 is_active boolean NOT NULL DEFAULT true
);
INSERT INTO games(code,category,title,description) VALUES
 ('memory','memory','Парные карточки','Запомните рисунки и найдите все пары одинаковых карточек.'),
 ('math','attention','Счёт в уме','Выполните цепочку действий и выберите итоговое число.'),
 ('logic','logic','Логические истории','Читайте подсказки и находите верное решение в каждой истории.');
CREATE TABLE game_sessions (
 id uuid NOT NULL,
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 game_id integer NOT NULL REFERENCES games ON DELETE RESTRICT,
 started_at timestamptz NOT NULL, finished_at timestamptz NOT NULL CHECK(finished_at>=started_at),
 reaction_avg_ms integer NOT NULL CHECK(reaction_avg_ms>=0),
 errors_count integer NOT NULL CHECK(errors_count>=0),
 attempts integer NOT NULL CHECK(attempts>0 AND errors_count<=attempts),
 difficulty_level smallint NOT NULL CHECK(difficulty_level BETWEEN 1 AND 10),
 elapsed bigint NOT NULL CHECK(elapsed>0),
 score integer NOT NULL CHECK(score>=0),
 PRIMARY KEY(user_id,id)
);
CREATE INDEX ON game_sessions(user_id,started_at DESC);
CREATE INDEX ON game_sessions(game_id);
CREATE TABLE user_game_progress (
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 game_id integer NOT NULL REFERENCES games ON DELETE CASCADE,
 current_difficulty smallint NOT NULL CHECK(current_difficulty BETWEEN 1 AND 10),
 last_session_at timestamptz NOT NULL,
 PRIMARY KEY(user_id,game_id)
);
CREATE TABLE achievements (
 id serial PRIMARY KEY, code text UNIQUE NOT NULL, title text NOT NULL,
 description text NOT NULL, condition jsonb NOT NULL
);
INSERT INTO achievements(code,title,description,condition) VALUES
 ('start','Первый шаг','Завершить одну тренировку','{"total":1}'),
 ('exact','Точно в цель','Пройти игру без ошибок','{"perfect":1}'),
 ('variety','Кругозор','Попробовать все три игры','{"variety":3}'),
 ('ten','В ритме','Завершить 10 тренировок','{"total":10}'),
 ('top','На вершине','Закончить игру на уровне 10','{"level":10}'),
 ('regular','Хорошая привычка','Заниматься в 7 разных дней','{"days":7}');
CREATE TABLE user_achievements (
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 achievement_id integer NOT NULL REFERENCES achievements ON DELETE CASCADE,
 awarded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,achievement_id)
);
CREATE TABLE reports (
 id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 body varchar(1000) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 closed boolean NOT NULL DEFAULT false
);
