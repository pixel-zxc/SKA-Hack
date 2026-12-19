package com.cyberlearn;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.mapper.QuizMapper;
import com.cyberlearn.service.Revisions;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class ScoringTest {
  @Test
  void multipleRequiresExactSet() {
    var q =
        new QuestionView(
            1,
            "Тест",
            "MULTIPLE",
            "EASY",
            10,
            List.of(new Option(1, "A"), new Option(2, "B"), new Option(3, "C")));
    var key = new QuizMapper.Key(q, Set.of(1L, 3L), "Верны A и C");
    assertEquals(10, key.grade(Set.of(3L, 1L), 0).score());
    assertFalse(key.grade(Set.of(1L), 0).correct());
    assertFalse(key.grade(Set.of(1L, 2L, 3L), 0).correct());
    assertThrows(Problem.class, () -> key.grade(Set.of(12L), 0));
  }

  @Test
  void contentAndRankingRevisionsAreIndependent() {
    JdbcTemplate db = mock(JdbcTemplate.class);
    var revisions = new Revisions(db);
    revisions.contentChanged();
    verify(db).update("update revisions set version=version+1 where scope='content'");
    verifyNoMoreInteractions(db);
  }
}
