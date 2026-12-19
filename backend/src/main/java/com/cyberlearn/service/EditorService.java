package com.cyberlearn.service;

import com.cyberlearn.dto.request.Editorial.*;
import com.cyberlearn.dto.response.Views.Page;
import com.cyberlearn.enums.*;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.*;
import jakarta.validation.Validator;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class EditorService {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final Validator validator;
  private final Revisions revisions;

  public EditorService(JdbcTemplate db, ObjectMapper j, Validator v, Revisions r) {
    this.db = db;
    json = j;
    validator = v;
    revisions = r;
  }

  private static String camel(String key) {
    return java.util.regex.Pattern.compile("_([a-z])")
        .matcher(key)
        .replaceAll(m -> m.group(1).toUpperCase(Locale.ROOT));
  }

  private String where(Material type) {
    return switch (type) {
      case courses -> " not deleted ";
      case sections -> " not deleted and course_id in (select id from courses where not deleted) ";
      default ->
          " not deleted and section_id in (select id from sections where "
              + where(Material.sections)
              + ") ";
    };
  }

  private void require(Material type, long id) {
    if (!db.queryForObject(
        "select exists(select from " + type + " where id=? and " + where(type) + ")",
        Boolean.class,
        id)) throw Problem.missing();
  }

  public Map<String, Object> get(Material type, long id) {
    var row =
        db.queryForList("select * from " + type + " where id=? and " + where(type), id).stream()
            .findFirst()
            .orElseThrow(Problem::missing);
    var dto = new HashMap<String, Object>();
    row.forEach(
        (k, v) -> {
          if (!k.equals("deleted")) dto.put(camel(k), v);
        });
    if (type == Material.questions)
      dto.put(
          "options",
          db.queryForList(
              "select label,correct from answer_options where question_id=? order by id", id));
    if (type == Material.tests)
      dto.put(
          "questionIds",
          db.queryForList(
              "select question_id from test_questions where test_id=? order by position",
              Long.class,
              id));
    return dto;
  }

  public Page<?> list(Material type, Paging page, String search, Long parent) {
    String title = type == Material.questions ? "prompt" : "title";
    String parentKey =
        switch (type) {
          case courses -> "null::bigint";
          case sections -> "course_id";
          default -> "section_id";
        };
    String query =
        " from "
            + type
            + " where "
            + where(type)
            + " and "
            + title
            + " ilike ? and (?::bigint is null or "
            + parentKey
            + "=?)";
    String term = "%" + search + "%";
    var items =
        db.queryForList(
            "select id,"
                + title
                + " as title,published,"
                + parentKey
                + " as \"parentId\""
                + query
                + " order by id desc limit ? offset ?",
            term,
            parent,
            parent,
            page.size(),
            page.offset());
    return new Page<>(
        items,
        db.queryForObject("select count(*)" + query, Long.class, term, parent, parent),
        page.page(),
        page.size());
  }

  private void validate(Object form) {
    if (!validator.validate(form).isEmpty())
      throw Problem.invalid("Заполните все поля и проверьте допустимые значения");
    if (form instanceof LessonForm l && l.cardPrompt().isBlank() != l.cardAnswer().isBlank())
      throw Problem.invalid("Заполните обе стороны карточки или оставьте их пустыми");
    if (form instanceof QuestionForm q) {
      int n = (int) q.options().stream().filter(OptionForm::correct).count();
      if (n == 0 || (q.kind() != Kind.MULTIPLE && n != 1) || (q.kind() == Kind.MULTIPLE && n < 2))
        throw Problem.invalid("Отметьте верные варианты в соответствии с типом вопроса");
      if (q.options().stream()
              .map(o -> o.label().strip().toLowerCase(Locale.ROOT))
              .distinct()
              .count()
          != q.options().size()) throw Problem.invalid("Варианты ответа должны отличаться");
    }
    if (form instanceof TestForm t) {
      var ids = t.questionIds();
      if (t.published() && ids.isEmpty()) throw Problem.invalid("Для публикации нужен вопрос");
      if (new HashSet<>(ids).size() != ids.size())
        throw Problem.invalid("Удалите повторяющиеся вопросы");
      var valid =
          db.queryForList(
              "select id from questions where section_id=? and not deleted and (published or ?)",
              Long.class,
              t.sectionId(),
              !t.published());
      if (!valid.containsAll(ids))
        throw Problem.invalid("Выберите опубликованные вопросы из того же раздела");
    }
  }

  public Map<String, Object> save(Material type, Long id, JsonNode body) {
    db.queryForObject("select version from revisions where scope='content' for update", Long.class);
    Object form;
    try {
      form = json.convertValue(body, type.form);
    } catch (IllegalArgumentException ex) {
      throw Problem.invalid("Проверьте поля материала");
    }
    if (form == null) throw Problem.invalid("Отсутствуют данные");
    validate(form);
    if (id != null) require(type, id);
    JsonNode data = json.valueToTree(form);
    if (data.has("courseId")) require(Material.courses, data.get("courseId").longValue());
    if (data.has("sectionId")) require(Material.sections, data.get("sectionId").longValue());
    if (id != null
        && type == Material.questions
        && db.queryForObject(
            "select exists(select from test_questions tq join tests t on t.id=tq.test_id where"
                + " tq.question_id=? and not t.deleted and t.section_id<>?)",
            Boolean.class,
            id,
            data.get("sectionId").longValue()))
      throw Problem.conflict("Сначала уберите вопрос из связанных тестов");
    // Column names come exclusively from the validated record type.
    Map<String, Object> fields = new LinkedHashMap<>();
    data.fields()
        .forEachRemaining(
            e -> {
              if (!e.getValue().isArray())
                fields.put(
                    e.getKey().replaceAll("([A-Z])", "_$1").toLowerCase(Locale.ROOT),
                    json.convertValue(e.getValue(), Object.class));
            });
    if (id == null) {
      String columns = String.join(",", fields.keySet()),
          parameters = String.join(",", Collections.nCopies(fields.size(), "?"));
      id =
          db.queryForObject(
              "insert into " + type + "(" + columns + ") values (" + parameters + ") returning id",
              Long.class,
              fields.values().toArray());
    } else {
      String set = String.join(",", fields.keySet().stream().map(k -> k + "=?").toList());
      db.update("update " + type + " set " + set + " where id=" + id, fields.values().toArray());
    }
    if (form instanceof QuestionForm q) {
      db.update("delete from answer_options where question_id=?", id);
      for (var o : q.options())
        db.update(
            "insert into answer_options(question_id,label,correct) values(?,?,?)",
            id,
            o.label(),
            o.correct());
    }
    if (form instanceof TestForm t) {
      db.update("delete from test_questions where test_id=?", id);
      int position = 0;
      for (long questionId : t.questionIds())
        db.update(
            "insert into test_questions(test_id,question_id,position) values(?,?,?)",
            id,
            questionId,
            ++position);
    }
    revisions.contentChanged();
    return get(type, id);
  }

  public void delete(Material type, long id) {
    db.queryForObject("select version from revisions where scope='content' for update", Long.class);
    require(type, id);
    db.update("update " + type + " set published=false,deleted=true where id=?", id);
    if (type == Material.questions) db.update("delete from test_questions where question_id=?", id);
    revisions.contentChanged();
  }

  public Page<?> stats(Paging p, String search) {
    String term = "%" + search + "%";
    var results =
        db.queryForList(
            """
            select u.id,u.name,u.points,u.last_active as "lastActive",
            (select count(*) from user_progress p where p.user_id=u.id) lessons,
            (select count(*) from phishing_attempts a where a.user_id=u.id and earned>0) scenarios,
            (select count(*) from test_attempts t where t.user_id=u.id and t.finished is not null) attempts,
            (select round(avg(hits*100.0/total)) from test_attempts t where t.user_id=u.id and t.finished is not null) average
            from users u where role='USER' and name ilike ? order by u.last_active desc,u.id limit ? offset ?
            """,
            term,
            p.size(),
            p.offset());
    return new Page<>(
        results,
        db.queryForObject(
            "select count(*) from users where role='USER' and name ilike ?", Long.class, term),
        p.page(),
        p.size());
  }
}
