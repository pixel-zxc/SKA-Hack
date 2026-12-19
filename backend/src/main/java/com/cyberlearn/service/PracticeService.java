package com.cyberlearn.service;

import com.cyberlearn.dto.request.Inputs.*;
import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.entity.*;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.mapper.QuizMapper;
import com.cyberlearn.mapper.QuizMapper.Snapshot;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PracticeService {
  private final ProgressService progress;
  private final Catalog catalog;
  private final JdbcTemplate db;
  private final EntityManager em;
  private final QuizMapper json;

  public PracticeService(
      ProgressService p, Catalog c, JdbcTemplate db, EntityManager em, QuizMapper j) {
    progress = p;
    catalog = c;
    this.db = db;
    this.em = em;
    json = j;
  }

  private TestAttempt owned(long uid, long id, boolean open) {
    var a = em.find(TestAttempt.class, id);
    if (a == null || a.userId != uid) throw Problem.missing();
    if (open && a.finished != null) throw Problem.conflict("Попытка уже завершена");
    if (a.finished == null
        && !db.queryForObject(
            "select exists(select from visible_tests where id=?)", Boolean.class, a.testId))
      throw Problem.missing();
    return a;
  }

  public Attempt attempt(long uid, long id) {
    return view(owned(uid, id, false));
  }

  private Attempt view(TestAttempt a) {
    Snapshot test = json.decode(a.snapshot, Snapshot.class);
    var answers =
        db
            .queryForList(
                "select question_id,selected,earned from user_answers where attempt_id=? order by"
                    + " id",
                a.id)
            .stream()
            .map(
                row ->
                    test.key((long) row.get("question_id"))
                        .grade(
                            Set.of(json.decode((String) row.get("selected"), Long[].class)),
                            (int) row.get("earned")))
            .toList();
    return new Attempt(
        a.id, test.view(), answers, a.finished, a.score, a.maximum, a.hits, a.hits * 100 / a.total);
  }

  public Attempt start(long uid, long id) {
    var user = progress.active(uid);
    var limits =
        db.queryForList("select max_attempts from visible_tests where id=?", Integer.class, id);
    if (limits.isEmpty()) throw Problem.missing();
    var active =
        db.queryForList(
            "select id from test_attempts where user_id=? and test_id=? and finished is null",
            Long.class,
            uid,
            id);
    if (!active.isEmpty()) return attempt(uid, active.getFirst());
    int limit = limits.getFirst();
    if (limit > 0
        && db.queryForObject(
                "select count(*) from test_attempts where user_id=? and test_id=?",
                Long.class,
                uid,
                id)
            >= limit) throw Problem.conflict("Доступные попытки закончились");
    Snapshot test = catalog.snapshot(id);
    TestAttempt a = new TestAttempt();
    a.userId = uid;
    a.testId = id;
    a.title = test.title();
    a.started = Instant.now();
    a.snapshot = json.encode(test);
    a.total = test.keys().size();
    a.maximum = test.keys().stream().mapToInt(k -> k.question().points()).sum();
    em.persist(a);
    progress.evaluate(user, 0, false);
    return view(a);
  }

  public Feedback answer(long uid, long id, Answer data) {
    var user = progress.active(uid);
    var a = owned(uid, id, true);
    var key = json.decode(a.snapshot, Snapshot.class).key(data.questionId());
    if (db.queryForObject(
        "select exists(select from user_answers where attempt_id=? and question_id=?)",
        Boolean.class,
        id,
        data.questionId())) throw Problem.conflict("Ответ уже принят");
    int score = key.grade(data.options(), 0).score();
    boolean rewarded =
        db.queryForObject(
            "select exists(select from user_answers where user_id=? and question_id=? and"
                + " earned>0)",
            Boolean.class,
            uid,
            data.questionId());
    int earned = rewarded ? 0 : score;
    db.update(
        "insert into user_answers(user_id,attempt_id,question_id,selected,correct,earned) values"
            + " (?,?,?,?,?,?)",
        uid,
        id,
        data.questionId(),
        json.encode(data.options()),
        score > 0,
        earned);
    a.score += score;
    if (score > 0) a.hits++;
    progress.evaluate(user, earned, false);
    return key.grade(data.options(), earned);
  }

  public Attempt complete(long uid, long id) {
    var user = progress.active(uid);
    var a = owned(uid, id, true);
    if (db.queryForObject("select count(*) from user_answers where attempt_id=?", Integer.class, id)
        != a.total) throw Problem.conflict("Ответьте на все вопросы");
    a.finished = Instant.now();
    em.flush();
    progress.evaluate(user, 0, true);
    return view(a);
  }

  public List<?> scenarios() {
    return db.queryForList("select id,sender,subject,message from phishing_scenarios order by id");
  }

  public Simulation check(long uid, long id, Check data) {
    var user = progress.active(uid);
    var s = em.find(PhishingScenario.class, id);
    if (s == null) throw Problem.missing();
    if (db.queryForObject(
        "select exists(select from phishing_attempts where user_id=? and scenario_id=? and"
            + " earned>0)",
        Boolean.class,
        uid,
        id)) throw Problem.conflict("Сообщение уже разобрано");
    boolean correct = data.phishing() == s.phishing;
    Set<Integer> signs = Set.of(json.decode(s.signs, Integer[].class));
    int earned = correct ? 10 : 0;
    db.update(
        "insert into phishing_attempts(user_id,scenario_id,choice,selected,correct,earned) values"
            + " (?,?,?,?,?,?)",
        uid,
        id,
        data.phishing(),
        json.encode(data.signs()),
        correct,
        earned);
    progress.evaluate(user, earned, false);
    return new Simulation(correct, s.phishing, signs, s.explanation, earned);
  }
}
