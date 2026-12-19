package com.cyberlearn.service;

import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.mapper.QuizMapper;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.*;
import java.util.*;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class Catalog {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final QuizMapper mapper;

  public Catalog(JdbcTemplate db, ObjectMapper json, QuizMapper mapper) {
    this.db = db;
    this.json = json;
    this.mapper = mapper;
  }

  private JsonNode list(String sql, Object... args) {
    return json.valueToTree(db.queryForList(sql, args));
  }

  private JsonNode one(String sql, Object... args) {
    JsonNode r = list(sql, args).get(0);
    if (r == null) throw Problem.missing();
    return r;
  }

  @Cacheable(value = "courses", key = "@revisions.current('content')", sync = true)
  public JsonNode courses() {
    return list(
        "select id,title,description from courses where published and not deleted order by"
            + " position,id");
  }

  @Cacheable(value = "sections", key = "{@revisions.current('content'),#course}", sync = true)
  public JsonNode sections(long course) {
    return list(
        "select id,title,description,course_id as \"courseId\" from visible_sections where"
            + " course_id=? order by position,id",
        course);
  }

  @Cacheable(value = "lessons", key = "{@revisions.current('content'),#course}", sync = true)
  public JsonNode lessons(long course) {
    return list(
        "select l.id,l.title,l.minutes,l.section_id as \"sectionId\" from visible_lessons l join"
            + " sections s on s.id=l.section_id where s.course_id=? order by"
            + " s.position,s.id,l.position,l.id",
        course);
  }

  @Cacheable(value = "materials", key = "{@revisions.current('content'),#id}", sync = true)
  public JsonNode lesson(long id) {
    return one(
        "select id,title,minutes,content,section_id as \"sectionId\" from visible_lessons where"
            + " id=?",
        id);
  }

  @Cacheable(value = "tests", key = "{'list',@revisions.current('content')}", sync = true)
  public JsonNode tests() {
    return list(
        """
        select t.id,t.title,t.description,t.section_id as "sectionId",t.max_attempts as "maxAttempts",count(*) as total
        from visible_tests t join test_questions tq on tq.test_id=t.id join questions q on q.id=tq.question_id
        where q.published and not q.deleted group by t.id,t.title,t.description,t.section_id,t.max_attempts order by t.id
        """);
  }

  @Cacheable(value = "materials", key = "{'cards',@revisions.current('content')}", sync = true)
  public JsonNode cards() {
    return list(
        """
        select v.id,v.section_id as "sectionId",l.card_prompt as prompt,l.card_answer as answer
        from visible_lessons v join lessons l on l.id=v.id where trim(l.card_prompt)<>'' order by v.section_id,v.position,v.id
        """);
  }

  public QuizMapper.Snapshot snapshot(long id) {
    return mapper.map(
        db.queryForList(
            """
            select t.id tid,t.title,t.section_id,q.id,q.prompt,q.kind,q.difficulty,q.points,q.explanation,o.id oid,o.label,o.correct
            from visible_tests t join test_questions tq on tq.test_id=t.id join questions q on q.id=tq.question_id
            join answer_options o on o.question_id=q.id where t.id=? and q.published and not q.deleted order by tq.position,o.id
            """,
            id));
  }

  @Cacheable(value = "tests", key = "{@revisions.current('content'),#id}", sync = true)
  public JsonNode test(long id) {
    return json.valueToTree(snapshot(id).view());
  }

  @Cacheable(value = "achievements", sync = true)
  public JsonNode achievements() {
    return list("select id,code,title,description from achievements order by id");
  }

  @Cacheable(value = "rank", key = "{@revisions.current('rank'),#p.page(),#p.size()}", sync = true)
  public JsonNode rank(Paging p) {
    var rows =
        db.queryForList(
            """
            with tasks as (select user_id,count(*) n from (select user_id from user_answers where earned>0 union all select user_id from phishing_attempts where earned>0) r group by user_id),
            results as (select user_id,sum(best) score from (select user_id,test_id,max(score) best from test_attempts where finished is not null group by user_id,test_id) v group by user_id)
            select u.id,u.name,u.points,coalesce(n,0) tasks,coalesce(score,0) score,
            row_number() over(order by points desc,coalesce(n,0) desc,coalesce(score,0) desc,u.id) as position
            from users u left join tasks on tasks.user_id=u.id left join results on results.user_id=u.id where role='USER'
            order by position limit ? offset ?
            """,
            p.size(),
            p.offset());
    return json.valueToTree(
        new Page<>(
            rows,
            db.queryForObject("select count(*) from users where role='USER'", Long.class),
            p.page(),
            p.size()));
  }
}
