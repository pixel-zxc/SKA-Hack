package com.cyberlearn.dto.request;

import jakarta.validation.constraints.*;
import java.util.Set;

public class Inputs {
  public record Register(
      @NotBlank @Size(max = 80) String name,
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(min = 10, max = 72) String password) {}

  public record Login(
      @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 72) String password) {}

  public record Rename(@NotBlank @Size(max = 80) String name) {}

  public record Answer(
      @Positive long questionId, @NotEmpty @Size(max = 10) Set<@NotNull @Positive Long> options) {}

  public record Check(
      @NotNull Boolean phishing,
      @NotNull @Size(max = 6) Set<@NotNull @Min(0) @Max(5) Integer> signs) {}
}
