create table courses(
 id bigserial primary key, title varchar(180) not null, description text not null, position int not null, published boolean not null, deleted boolean not null default false
);
create table sections(
 id bigserial primary key, course_id bigint not null references courses, title varchar(180) not null, description text not null, position int not null, published boolean not null, deleted boolean not null default false
);
create index sections_order on sections(course_id,position,id);
create table lessons(
 id bigserial primary key, section_id bigint not null references sections, title varchar(180) not null, content text not null, minutes int not null check(minutes>0), position int not null, published boolean not null, deleted boolean not null default false
);
create index lessons_order on lessons(section_id,position,id);
create table tests(
 id bigserial primary key, section_id bigint not null references sections, title varchar(180) not null, description text not null, max_attempts int not null check(max_attempts>=0), available boolean not null, published boolean not null, deleted boolean not null default false
);
create index tests_section on tests(section_id);
create table questions(
 id bigserial primary key, section_id bigint not null references sections, prompt text not null, kind varchar(20) not null check(kind in ('SINGLE','MULTIPLE','SITUATION','ACTION')), difficulty varchar(20) not null, explanation text not null, points int not null check(points between 1 and 100), published boolean not null, deleted boolean not null default false
);
create index questions_section on questions(section_id);
create table answer_options(
 id bigserial primary key, question_id bigint not null references questions on delete cascade, label text not null, correct boolean not null
);
create index options_question on answer_options(question_id,id);
create table test_questions(
 id bigserial primary key, test_id bigint not null references tests on delete cascade, question_id bigint not null references questions, position int not null, unique(test_id,question_id), unique(test_id,position)
);
create index tq_question on test_questions(question_id);
create table users(
 id bigserial primary key, name varchar(80) not null, email varchar(254) not null unique, password_hash varchar(100) not null, role varchar(12) not null check(role in ('USER','TEACHER','ADMIN')),
 last_lesson_id bigint references lessons, last_active timestamptz not null default now(), points int not null default 0 check(points>=0)
);
create index ranking on users(points desc,id) where role='USER';
create table refresh_tokens(
 id bigserial primary key, user_id bigint not null references users on delete cascade, digest varchar(64) not null unique, family uuid not null, expires timestamptz not null, revoked boolean not null default false
);
create index token_family on refresh_tokens(family);
create index token_expiry on refresh_tokens(expires);
create table user_progress(
 id bigserial primary key, user_id bigint not null references users on delete cascade, lesson_id bigint not null references lessons, completed timestamptz not null default now(), unique(user_id,lesson_id)
);
create table test_attempts(
 id bigserial primary key, user_id bigint not null references users on delete cascade, test_id bigint not null references tests, started timestamptz not null default now(), finished timestamptz, snapshot text not null, title varchar(180) not null,
 score int not null default 0, maximum int not null, total int not null, hits int not null default 0
);
create unique index active_attempt on test_attempts(user_id,test_id) where finished is null;
create index attempts_history on test_attempts(user_id,finished desc);
create index attempts_test on test_attempts(user_id,test_id);
create table user_answers(
 id bigserial primary key, user_id bigint not null references users on delete cascade, attempt_id bigint not null references test_attempts on delete cascade,
 question_id bigint not null references questions, selected text not null, correct boolean not null, earned int not null check(earned>=0),
 unique(attempt_id,question_id), answered timestamptz not null default now()
);
create unique index one_question_reward on user_answers(user_id,question_id) where earned>0;
create table achievements(id bigserial primary key, code varchar(40) not null unique, title varchar(100) not null, description text not null);
create table user_achievements(
 id bigserial primary key, user_id bigint not null references users on delete cascade, achievement_id bigint not null references achievements, awarded timestamptz not null default now(), unique(user_id,achievement_id)
);
create table phishing_scenarios(id bigserial primary key, sender text not null, subject text not null, message text not null, phishing boolean not null, signs text not null, explanation text not null);
create table phishing_attempts(
 id bigserial primary key, user_id bigint not null references users on delete cascade, scenario_id bigint not null references phishing_scenarios, choice boolean not null, selected text not null, correct boolean not null, earned int not null, answered timestamptz not null default now()
);
create index simulation_history on phishing_attempts(user_id,answered desc);
create unique index one_scenario_reward on phishing_attempts(user_id,scenario_id) where earned>0;
create table certificates(
 id bigserial primary key, user_id bigint not null references users on delete cascade, course_id bigint not null references courses, number uuid unique not null, name varchar(80) not null, title varchar(180) not null, issued timestamptz not null default now(), unique(user_id,course_id)
);
create table revisions(scope varchar(20) primary key, version bigint not null default 1);
insert into revisions(scope) values ('content'),('rank');
create view visible_sections as select s.* from sections s join courses c on s.course_id=c.id where s.published and c.published and not s.deleted and not c.deleted;
create view visible_lessons as select l.* from lessons l join visible_sections s on s.id=l.section_id where l.published and not l.deleted;
create view visible_tests as select t.* from tests t join visible_sections s on s.id=t.section_id where t.published and not t.deleted and t.available and exists(select from test_questions tq join questions q on q.id=tq.question_id where tq.test_id=t.id and q.published and not q.deleted);
