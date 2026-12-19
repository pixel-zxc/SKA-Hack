package com.cyberlearn.mapper;

import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.exception.Problem;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class QuizMapper {
  private final ObjectMapper json;

  public QuizMapper(ObjectMapper json) {
    this.json = json;
  }

  public record Key(QuestionView question, Set<Long> solution, String explanation) {
    public Feedback grade(Set<Long> selected, int earned) {
      if (selected.isEmpty()
          || (!question.kind().equals("MULTIPLE") && selected.size() != 1)
          || !question.options().stream().map(Option::id).toList().containsAll(selected))
        throw Problem.invalid("Проверьте выбранные варианты");
      boolean right = solution.equals(selected);
      return new Feedback(
          question.id(),
          selected,
          solution,
          right,
          explanation,
          right ? question.points() : 0,
          earned);
    }
  }

  public record Snapshot(long id, String title, long sectionId, List<Key> keys) {
    public TestView view() {
      return new TestView(id, title, sectionId, keys.stream().map(Key::question).toList());
    }

    public Key key(long id) {
      return keys.stream()
          .filter(k -> k.question().id() == id)
          .findFirst()
          .orElseThrow(Problem::missing);
    }
  }

  public String encode(Object data) {
    try {
      return json.writeValueAsString(data);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  public <T> T decode(String data, Class<T> type) {
    try {
      return json.readValue(data, type);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  public Snapshot map(List<Map<String, Object>> rows) {
    if (rows.isEmpty()) throw Problem.missing();
    var first = rows.getFirst();
    Map<Long, Key> keys = new LinkedHashMap<>();
    for (var r : rows) {
      Long id = (Long) r.get("id"), option = (Long) r.get("oid");
      Key k =
          keys.computeIfAbsent(
              id,
              v ->
                  new Key(
                      new QuestionView(
                          id,
                          (String) r.get("prompt"),
                          (String) r.get("kind"),
                          (String) r.get("difficulty"),
                          (int) r.get("points"),
                          new ArrayList<>()),
                      new HashSet<>(),
                      (String) r.get("explanation")));
      k.question().options().add(new Option(option, (String) r.get("label")));
      if ((boolean) r.get("correct")) k.solution().add(option);
    }
    return new Snapshot(
        (long) first.get("tid"),
        (String) first.get("title"),
        (long) first.get("section_id"),
        List.copyOf(keys.values()));
  }
}
