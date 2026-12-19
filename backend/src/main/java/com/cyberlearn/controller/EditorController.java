package com.cyberlearn.controller;

import com.cyberlearn.dto.response.Views.Page;
import com.cyberlearn.enums.Material;
import com.cyberlearn.service.EditorService;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/teacher")
public class EditorController {
  private final EditorService service;

  public EditorController(EditorService s) {
    service = s;
  }

  @GetMapping("/stats")
  Page<?> stats(
      @RequestParam(defaultValue = "") String search,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.stats(new Paging(page, size), search);
  }

  @GetMapping("/{type}")
  Page<?> list(
      @PathVariable Material type,
      @RequestParam(defaultValue = "") String search,
      @RequestParam(required = false) Long parent,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.list(type, new Paging(page, size), search, parent);
  }

  @GetMapping("/{type}/{id}")
  Map<String, Object> item(@PathVariable Material type, @PathVariable long id) {
    return service.get(type, id);
  }

  @PostMapping("/{type}")
  Map<String, Object> create(@PathVariable Material type, @RequestBody JsonNode form) {
    return service.save(type, null, form);
  }

  @PutMapping("/{type}/{id}")
  Map<String, Object> edit(
      @PathVariable Material type, @PathVariable long id, @RequestBody JsonNode form) {
    return service.save(type, id, form);
  }

  @DeleteMapping("/{type}/{id}")
  void delete(@PathVariable Material type, @PathVariable long id) {
    service.delete(type, id);
  }
}
