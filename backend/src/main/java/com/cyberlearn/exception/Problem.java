package com.cyberlearn.exception;

public class Problem extends RuntimeException {
  public final int status;

  public Problem(int status, String message) {
    super(message);
    this.status = status;
  }

  public static Problem missing() {
    return new Problem(404, "Материал не найден или недоступен");
  }

  public static Problem invalid(String message) {
    return new Problem(400, message);
  }

  public static Problem conflict(String message) {
    return new Problem(409, message);
  }

  public static Problem denied() {
    return new Problem(401, "Войдите в аккаунт заново");
  }
}
