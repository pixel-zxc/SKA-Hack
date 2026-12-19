package com.cyberlearn.controller;

import static com.cyberlearn.security.Principal.uid;

import com.cyberlearn.dto.request.Inputs.*;
import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.service.*;
import com.cyberlearn.validation.Paging;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class LearningController {
  private final ProgressService progress;
  private final PracticeService practice;

  public LearningController(ProgressService p, PracticeService q) {
    progress = p;
    practice = q;
  }

  @GetMapping("/users/me")
  Me me() {
    return progress.me(uid());
  }

  @PutMapping("/users/me")
  Me rename(@Valid @RequestBody Rename form) {
    return progress.rename(uid(), form.name());
  }

  @GetMapping("/lessons/{id}")
  JsonNode lesson(@PathVariable long id) {
    return progress.lesson(uid(), id, false);
  }

  @PostMapping("/lessons/{id}/complete")
  JsonNode complete(@PathVariable long id) {
    return progress.lesson(uid(), id, true);
  }

  @GetMapping("/progress/me")
  Map<String, Object> progress() {
    return progress.progress(uid());
  }

  @GetMapping("/progress/me/history")
  Page<?> history(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
    return progress.history(uid(), new Paging(page, size), false);
  }

  @GetMapping("/achievements/me")
  List<?> badges() {
    return progress.badges(uid());
  }

  @GetMapping("/certificates/me")
  List<?> certificates() {
    return progress.certificates(uid());
  }

  @GetMapping("/certificates/verify/{number}")
  Map<String, Object> verify(@PathVariable UUID number) {
    return progress.verify(number);
  }

  @PostMapping("/tests/{id}/attempts")
  Attempt start(@PathVariable long id) {
    return practice.start(uid(), id);
  }

  @GetMapping("/tests/attempts/{id}")
  Attempt attempt(@PathVariable long id) {
    return practice.attempt(uid(), id);
  }

  @PostMapping("/tests/attempts/{id}/answers")
  Feedback answer(@PathVariable long id, @Valid @RequestBody Answer answer) {
    return practice.answer(uid(), id, answer);
  }

  @PostMapping("/tests/attempts/{id}/complete")
  Attempt finish(@PathVariable long id) {
    return practice.complete(uid(), id);
  }

  @GetMapping("/phishing/scenarios")
  List<?> scenarios() {
    return practice.scenarios();
  }

  @PostMapping("/phishing/scenarios/{id}/check")
  Simulation check(@PathVariable long id, @Valid @RequestBody Check data) {
    return practice.check(uid(), id, data);
  }

  @GetMapping("/phishing/history")
  Page<?> phishing(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
    return progress.history(uid(), new Paging(page, size), true);
  }
}
