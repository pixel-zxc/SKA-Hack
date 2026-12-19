package com.cyberlearn.dto.request;

import com.cyberlearn.enums.Kind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public class Editorial {
  public record CourseForm(
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 2000) String description,
      @Min(0) @Max(9999) int position,
      boolean published) {}

  public record SectionForm(
      @Positive long courseId,
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 2000) String description,
      @Min(0) @Max(9999) int position,
      boolean published) {}

  public record LessonForm(
      @Positive long sectionId,
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 50000) String content,
      @Size(max = 500) String cardPrompt,
      @Size(max = 1500) String cardAnswer,
      @Min(1) @Max(600) int minutes,
      @Min(0) @Max(9999) int position,
      boolean published) {
    public LessonForm {
      if (cardPrompt == null) cardPrompt = "";
      if (cardAnswer == null) cardAnswer = "";
    }
  }

  public record OptionForm(@NotBlank @Size(max = 500) String label, boolean correct) {}

  public record QuestionForm(
      @Positive long sectionId,
      @NotBlank @Size(max = 2000) String prompt,
      @NotNull Kind kind,
      @NotBlank @Pattern(regexp = "EASY|MEDIUM|HARD") String difficulty,
      @NotBlank @Size(max = 3000) String explanation,
      @Min(1) @Max(100) int points,
      boolean published,
      @NotNull @Size(min = 2, max = 10) List<@NotNull @Valid OptionForm> options) {}

  public record TestForm(
      @Positive long sectionId,
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 2000) String description,
      @Min(0) @Max(100) int maxAttempts,
      boolean available,
      boolean published,
      @NotNull @Size(max = 100) List<@NotNull @Positive Long> questionIds) {}
}
