package com.cyberlearn.controller;

import com.cyberlearn.exception.Problem;
import com.cyberlearn.service.Catalog;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CatalogController {
  private final Catalog c;

  public CatalogController(Catalog c) {
    this.c = c;
  }

  @GetMapping("/courses")
  JsonNode courses() {
    return c.courses();
  }

  @GetMapping("/courses/{id}")
  JsonNode course(@PathVariable long id) {
    for (var v : c.courses()) if (v.get("id").asLong() == id) return v;
    throw Problem.missing();
  }

  @GetMapping("/courses/{id}/sections")
  JsonNode sections(@PathVariable long id) {
    return c.sections(id);
  }

  @GetMapping("/courses/{id}/lessons")
  JsonNode lessons(@PathVariable long id) {
    return c.lessons(id);
  }

  @GetMapping("/cards")
  JsonNode cards() {
    return c.cards();
  }

  @GetMapping("/tests")
  JsonNode tests() {
    return c.tests();
  }

  @GetMapping("/tests/{id}")
  JsonNode test(@PathVariable long id) {
    return c.test(id);
  }

  @GetMapping("/achievements")
  JsonNode achievements() {
    return c.achievements();
  }

  @GetMapping("/leaderboard")
  JsonNode rank(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
    return c.rank(new Paging(page, size));
  }
}
