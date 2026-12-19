package com.cyberlearn.service;

import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.entity.User;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.repository.Users;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ProgressService {
  private final Users users;
  private final JdbcTemplate db;
  private final Catalog catalog;
  private final Revisions revisions;

  public ProgressService(Users u, JdbcTemplate db, Catalog c, Revisions r) {
    users = u;
    this.db = db;
    catalog = c;
    revisions = r;
  }

  public User active(long uid) {
    User u = users.lock(uid);
    if (u == null) throw Problem.denied();
    u.lastActive = Instant.now();
    return u;
  }

  public Me me(long uid) {
    return Me.of(users.findById(uid).orElseThrow(Problem::denied));
  }

  public Me rename(long uid, String name) {
    var u = active(uid);
    u.name = name.strip();
    revisions.rankingChanged();
    return Me.of(u);
  }

  public JsonNode lesson(long uid, long id, boolean complete) {
    JsonNode material = catalog.lesson(id);
    var u = active(uid);
    u.lastLessonId = id;
    if (complete)
      db.update(
          "insert into user_progress(user_id,lesson_id) values (?,?) on conflict do nothing",
          uid,
          id);
    evaluate(u, 0, false);
    return material;
  }

  private Long count(String sql, long uid) {
    return db.queryForObject(sql, Long.class, uid);
  }

  private void award(long uid, String code) {
    db.update(
        "insert into user_achievements(user_id,achievement_id) select ?,id from achievements where"
            + " code=? on conflict do nothing",
        uid,
        code);
  }

  private long tasks(long uid) {
    return db.queryForObject(
        "select (select count(*) from user_answers where user_id=? and earned>0)+(select count(*)"
            + " from phishing_attempts where user_id=? and earned>0)",
        Long.class,
        uid,
        uid);
  }

  public void evaluate(User u, int earned, boolean finished) {
    long uid = u.id;
    u.points += earned;
    if (earned > 0 || finished) revisions.rankingChanged();
    award(uid, "START");
    if (count("select count(*) from user_progress where user_id=?", uid) > 0) award(uid, "LESSON");
    if (tasks(uid) >= 5) award(uid, "FIVE");
    if (finished
        && count(
                "select count(*) from test_attempts where user_id=? and hits=total and finished is"
                    + " not null",
                uid)
            > 0) award(uid, "PERFECT");
    var sections =
        db.queryForList(
            """
            select s.course_id,c.title,
              exists(select from visible_lessons l where l.section_id=s.id)
              and not exists(select from visible_lessons l where l.section_id=s.id and not exists(
               select from user_progress p where p.user_id=? and p.lesson_id=l.id))
              and not exists(select from visible_tests t where t.section_id=s.id and not exists(
               select from test_attempts a where a.test_id=t.id and a.user_id=? and a.finished is not null and a.hits*5>=a.total*4)) as done
            from visible_sections s join courses c on s.course_id=c.id
            """,
            uid,
            uid);
    if (sections.stream().anyMatch(s -> Boolean.TRUE.equals(s.get("done")))) award(uid, "SECTION");
    if (count(
            "select count(*) from phishing_scenarios s where not exists(select from"
                + " phishing_attempts a where a.user_id=? and a.scenario_id=s.id and a.earned>0)",
            uid)
        > 0) return;
    var courses = new HashMap<Long, String>();
    for (var s : sections) courses.put((Long) s.get("course_id"), (String) s.get("title"));
    for (var s : sections) if (!(boolean) s.get("done")) courses.remove((Long) s.get("course_id"));
    courses.forEach(
        (id, title) -> {
          db.update(
              "insert into certificates(user_id,course_id,number,name,title) values(?,?,?,?,?) on"
                  + " conflict do nothing",
              uid,
              id,
              UUID.randomUUID(),
              u.name,
              title);
          award(uid, "GRAD");
        });
  }

  public Map<String, Object> progress(long uid) {
    var lessons =
        db.queryForList(
            "select lesson_id from user_progress p join visible_lessons l on p.lesson_id=l.id where"
                + " user_id=? order by completed",
            Long.class,
            uid);
    long total = db.queryForObject("select count(*) from visible_lessons", Long.class);
    var tests =
        db.queryForList(
            """
            select test_id as "testId",count(*) as tries,max(id) filter(where finished is null) as active,
            max(hits*100/total) filter(where finished is not null) as best
            from test_attempts where user_id=? group by test_id
            """,
            uid);
    var scenarios =
        db.queryForList(
            "select scenario_id from phishing_attempts where user_id=? and earned>0",
            Long.class,
            uid);
    return Map.of(
        "user",
        me(uid),
        "lessons",
        lessons,
        "total",
        total,
        "percent",
        total == 0 ? 0 : Math.round(100.0 * lessons.size() / total),
        "tasks",
        tasks(uid),
        "tests",
        tests,
        "scenarios",
        scenarios);
  }

  public Page<?> history(long uid, Paging page, boolean simulation) {
    String from =
        simulation
            ? " from phishing_attempts a join phishing_scenarios s on a.scenario_id=s.id where"
                  + " user_id=?"
            : " from test_attempts where user_id=? and finished is not null";
    String columns =
        simulation
            ? "a.id,scenario_id as \"scenarioId\",subject,choice,correct,earned,answered,selected"
            : "id,test_id as \"testId\",title,score,maximum,hits,total,finished";
    var rows =
        db.queryForList(
            "select "
                + columns
                + from
                + " order by "
                + (simulation ? "answered" : "finished")
                + " desc limit ? offset ?",
            uid,
            page.size(),
            page.offset());
    return new Page<>(rows, count("select count(*)" + from, uid), page.page(), page.size());
  }

  public List<?> badges(long uid) {
    return db.queryForList(
        "select a.id,a.code,a.title,a.description,u.awarded from achievements a join"
            + " user_achievements u on a.id=u.achievement_id where u.user_id=? order by"
            + " u.awarded,a.id",
        uid);
  }

  public List<?> certificates(long uid) {
    return db.queryForList(
        "select number,name,title,issued from certificates where user_id=? order by issued desc",
        uid);
  }

  public Map<String, Object> verify(UUID number) {
    return db
        .queryForList("select number,name,title,issued from certificates where number=?", number)
        .stream()
        .findFirst()
        .orElseThrow(Problem::missing);
  }
}
