package com.cyberlearn;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.cyberlearn.service.AuthService;
import com.fasterxml.jackson.databind.*;
import jakarta.servlet.http.Cookie;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.*;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(
    properties = {"app.demo=false", "app.secure=true", "springdoc.api-docs.enabled=true"})
@Testcontainers
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class FlowTest {
  @Container
  static final PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:17-alpine");

  @Container
  static final GenericContainer<?> redis =
      new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);

  @DynamicPropertySource
  static void setup(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", pg::getJdbcUrl);
    r.add("spring.datasource.username", pg::getUsername);
    r.add("spring.datasource.password", pg::getPassword);
    r.add("app.jwt", () -> UUID.randomUUID().toString() + UUID.randomUUID());
    r.add("spring.data.redis.host", redis::getHost);
    r.add("spring.data.redis.port", redis::getFirstMappedPort);
  }

  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;
  @Autowired StringRedisTemplate cache;
  @Autowired AuthService auth;
  private static String learner, teacher;
  private static final String pass = "Only-For-Tests!62";

  private MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder b, Object value)
      throws Exception {
    return b.contentType("application/json").content(json.writeValueAsBytes(value));
  }

  private JsonNode ok(MockHttpServletRequestBuilder b, String jwt) throws Exception {
    if (jwt != null) b.header("Authorization", "Bearer " + jwt);
    var response = mvc.perform(b).andExpect(status().isOk()).andReturn().getResponse();
    return json.readTree(response.getContentAsByteArray());
  }

  private String login(String email) throws Exception {
    return ok(body(post("/api/auth/login"), Map.of("email", email, "password", pass)), null)
        .get("accessToken")
        .asText();
  }

  @Test
  @Order(1)
  void registrationRotationAndLogout() throws Exception {
    var form = Map.of("name", "Лена", "email", "lena@test.example", "password", pass);
    var result =
        mvc.perform(body(post("/api/auth/register"), form))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    Cookie cookie = result.getCookie("refresh");
    assertNotNull(cookie);
    assertTrue(cookie.isHttpOnly() && cookie.getSecure());
    var first = json.readTree(result.getContentAsByteArray()).get("accessToken").asText();
    mvc.perform(body(post("/api/auth/register"), form)).andExpect(status().isConflict());
    mvc.perform(
            body(
                post("/api/auth/register"),
                Map.of(
                    "email", "admin@test.example", "name", "A", "password", pass, "role", "ADMIN")))
        .andExpect(status().isBadRequest());
    var rotated =
        mvc.perform(post("/api/auth/refresh").cookie(cookie).header("X-CyberLearn", "1"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getCookie("refresh");
    assertNotEquals(cookie.getValue(), rotated.getValue());
    mvc.perform(post("/api/auth/logout").header("X-CyberLearn", "1").cookie(rotated))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + first))
        .andExpect(status().isUnauthorized());
    learner = login("lena@test.example");
    assertEquals("USER", ok(get("/api/users/me"), learner).path("role").asText());
    mvc.perform(get("/api/teacher/stats").header("Authorization", "Bearer " + learner))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/courses")).andExpect(status().isUnauthorized());
    auth.create("Анна", "teacher@test.example", pass, "TEACHER");
    teacher = login("teacher@test.example");
    assertEquals(1, ok(get("/api/teacher/stats"), teacher).path("total").asInt());
    assertTrue(ok(get("/v3/api-docs"), null).path("paths").has("/api/lessons/{id}"));
  }

  @Test
  @Order(2)
  void curriculumAndProgress() throws Exception {
    assertEquals(3, ok(get("/api/courses/1/sections"), learner).size());
    assertEquals(9, ok(get("/api/cards"), learner).size());
    for (int i = 1; i <= 9; i++) {
      String path = "/api/lessons/" + i;
      assertTrue(ok(get(path), learner).get("content").asText().length() > 600);
      ok(post(path + "/complete"), learner);
    }
    ok(post("/api/lessons/1/complete"), learner);
    learner = login("lena@test.example");
    assertEquals(9, ok(get("/api/progress/me"), learner).path("lessons").size());
    assertEquals(2, ok(get("/api/achievements/me"), learner).size());
    assertEquals(0, ok(get("/api/certificates/me"), learner).size());
  }

  private JsonNode test(int testId, boolean wrong) throws Exception {
    String path = "/api/tests/" + testId;
    var view = ok(get(path), learner);
    assertEquals(5, view.get("questions").size());
    var start = ok(post(path + "/attempts"), learner);
    for (String field : List.of("correct", "solution", "explanation")) {
      assertTrue(view.findValues(field).isEmpty());
      assertTrue(start.findValues(field).isEmpty());
    }
    assertEquals(start.path("id"), ok(post(path + "/attempts"), learner).path("id"));
    String attempt = "/api/tests/attempts/" + start.get("id").asLong();
    mvc.perform(get(attempt).header("Authorization", "Bearer " + teacher))
        .andExpect(status().isNotFound());
    mvc.perform(post(attempt + "/complete").header("Authorization", "Bearer " + learner))
        .andExpect(status().isConflict());
    int i = 0;
    for (JsonNode q : view.get("questions")) {
      long question = q.get("id").asLong();
      boolean right = !wrong || i++ != 0;
      var ids =
          db.queryForList(
              "select id from answer_options where question_id=? and correct=?",
              Long.class,
              question,
              right);
      Map<String, Object> input =
          Map.of("questionId", question, "options", right ? ids : List.of(ids.getFirst()));
      var result = ok(body(post(attempt + "/answers"), input), learner);
      assertEquals(right, result.path("correct").asBoolean());
      assertFalse(result.path("explanation").asText().isBlank());
      assertFalse(result.path("solution").isEmpty());
      mvc.perform(
              body(post(attempt + "/answers"), input).header("Authorization", "Bearer " + learner))
          .andExpect(status().isConflict());
    }
    var result = ok(post(attempt + "/complete"), learner);
    mvc.perform(post(attempt + "/complete").header("Authorization", "Bearer " + learner))
        .andExpect(status().isConflict());
    return result;
  }

  @Test
  @Order(3)
  void gradingHistoryAndUniqueRewards() throws Exception {
    assertEquals(80, test(1, true).path("percent").asInt());
    assertEquals(60, ok(get("/api/users/me"), learner).path("points").asInt());
    for (int i = 1; i <= 3; i++) assertEquals(70, test(i, false).path("score").asInt());
    assertEquals(210, ok(get("/api/users/me"), learner).path("points").asInt());
    test(1, false);
    assertEquals(210, ok(get("/api/users/me"), learner).path("points").asInt());
    assertEquals(5, ok(get("/api/progress/me/history"), learner).path("total").asInt());
    assertEquals(0, ok(get("/api/certificates/me"), learner).size());
  }

  @Test
  @Order(4)
  void simulatorAndCertificate() throws Exception {
    var publicList = ok(get("/api/phishing/scenarios"), learner);
    assertTrue(publicList.findValues("phishing").isEmpty());
    for (var s : publicList) {
      long id = s.get("id").asLong();
      var input =
          Map.of(
              "phishing",
              db.queryForObject(
                  "select phishing from phishing_scenarios where id=?", Boolean.class, id),
              "signs",
              List.of());
      String path = "/api/phishing/scenarios/" + id + "/check";
      assertEquals(10, ok(body(post(path), input), learner).path("earned").asInt());
      mvc.perform(body(post(path), input).header("Authorization", "Bearer " + learner))
          .andExpect(status().isConflict());
    }
    assertEquals(10, ok(get("/api/phishing/history"), learner).path("total").asInt());
    assertEquals(6, ok(get("/api/achievements/me"), learner).size());
    assertEquals(
        310, ok(get("/api/leaderboard"), learner).path("items").get(0).path("points").asInt());
    ok(post("/api/lessons/9/complete"), learner);
    var cert = ok(get("/api/certificates/me"), learner);
    assertEquals(1, cert.size());
    assertEquals(
        "Лена",
        ok(get("/api/certificates/verify/" + cert.get(0).get("number").asText()), null)
            .path("name")
            .asText());
  }

  @Test
  @Order(5)
  void teacherAndRedis() throws Exception {
    var courses = ok(get("/api/courses"), learner);
    assertEquals(1, courses.size());
    String key = cache.keys("courses::*").iterator().next();
    assertTrue(cache.getExpire(key) > 1600);
    var form =
        Map.of(
            "title", "Новый курс", "description", "Знакомство", "position", 4, "published", true);
    long id = ok(body(post("/api/teacher/courses"), form), teacher).get("id").asLong();
    assertFalse(cache.hasKey(key));
    assertEquals(2, ok(get("/api/courses"), learner).size());
    ok(delete("/api/teacher/courses/" + id), teacher);
    assertEquals(1, ok(get("/api/courses"), learner).size());
    var q =
        Map.of(
            "sectionId",
            1,
            "kind",
            "SINGLE",
            "prompt",
            "Что выбрать?",
            "explanation",
            "Объяснение",
            "difficulty",
            "EASY",
            "points",
            4,
            "published",
            true,
            "options",
            List.of(
                Map.of("label", "Да", "correct", true), Map.of("label", "Нет", "correct", false)));
    long qid = ok(body(post("/api/teacher/questions"), q), teacher).get("id").asLong();
    var t =
        Map.of(
            "sectionId",
            1,
            "title",
            "Новый тест",
            "description",
            "Для группы",
            "maxAttempts",
            1,
            "available",
            true,
            "published",
            true,
            "questionIds",
            List.of(qid));
    long tid = ok(body(post("/api/teacher/tests"), t), teacher).get("id").asLong();
    assertEquals(1, ok(get("/api/tests/" + tid), learner).path("questions").size());
    var hidden = new HashMap<String, Object>(t);
    hidden.put("published", false);
    ok(body(put("/api/teacher/tests/" + tid), hidden), teacher);
    mvc.perform(get("/api/tests/" + tid).header("Authorization", "Bearer " + learner))
        .andExpect(status().isNotFound());
  }

  @Test
  @Order(6)
  void simultaneousAnswersAndRetryLimit() throws Exception {
    auth.create("Иван", "ivan@test.example", pass, "USER");
    var jwt = login("ivan@test.example");
    var payload =
        Map.of(
            "sectionId",
            1,
            "title",
            "Проверка",
            "description",
            "Один вопрос",
            "maxAttempts",
            1,
            "available",
            true,
            "published",
            true,
            "questionIds",
            List.of(1));
    long testId = ok(body(post("/api/teacher/tests"), payload), teacher).get("id").asLong();
    String start = "/api/tests/" + testId + "/attempts";
    long attempt = ok(post(start), jwt).get("id").asLong();
    String path = "/api/tests/attempts/" + attempt;
    long option =
        db.queryForObject(
            "select id from answer_options where question_id=1 and correct", Long.class);
    var data = Map.of("questionId", 1, "options", List.of(option));
    try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      java.util.concurrent.Callable<Integer> answer =
          () ->
              mvc.perform(
                      body(post(path + "/answers"), data).header("Authorization", "Bearer " + jwt))
                  .andReturn()
                  .getResponse()
                  .getStatus();
      var responses = pool.invokeAll(List.of(answer, answer));
      assertEquals(Set.of(200, 409), Set.of(responses.get(0).get(), responses.get(1).get()));
    }
    assertEquals(10, ok(get("/api/users/me"), jwt).get("points").asInt());
    ok(post(path + "/complete"), jwt);
    mvc.perform(post(start).header("Authorization", "Bearer " + jwt))
        .andExpect(status().isConflict());
  }

  @Test
  @Order(7)
  void postgresFallback() throws Exception {
    redis.stop();
    assertEquals(1, ok(get("/api/courses"), learner).size());
    assertEquals(5, ok(get("/api/tests/1"), learner).path("questions").size());
    assertEquals(9, ok(get("/api/cards"), learner).size());
    ok(post("/api/lessons/1/complete"), learner);
  }
}
