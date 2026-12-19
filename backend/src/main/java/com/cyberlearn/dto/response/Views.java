package com.cyberlearn.dto.response;

import com.cyberlearn.entity.User;
import java.time.Instant;
import java.util.*;

public class Views {
  public record Me(
      long id,
      String name,
      String email,
      String role,
      int points,
      Long lastLessonId,
      Instant lastActive) {
    public static Me of(User u) {
      return new Me(u.id, u.name, u.email, u.role, u.points, u.lastLessonId, u.lastActive);
    }
  }

  public record Auth(String accessToken, Me user) {}

  public record Option(long id, String label) {}

  public record QuestionView(
      long id, String prompt, String kind, String difficulty, int points, List<Option> options) {}

  public record TestView(long id, String title, long sectionId, List<QuestionView> questions) {}

  public record Feedback(
      long questionId,
      Set<Long> selected,
      Set<Long> solution,
      boolean correct,
      String explanation,
      int score,
      int earned) {}

  public record Attempt(
      long id,
      TestView test,
      List<Feedback> answers,
      Instant finished,
      int score,
      int maximum,
      int hits,
      int percent) {}

  public record Page<T>(List<T> items, long total, int page, int size) {}

  public record Simulation(
      boolean correct, boolean phishing, Set<Integer> signs, String explanation, int earned) {}
}
