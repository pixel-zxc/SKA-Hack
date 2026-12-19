package com.cyberlearn.exception;

import java.util.Map;
import org.slf4j.*;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class Errors {
  private static final Logger log = LoggerFactory.getLogger(Errors.class);

  @ExceptionHandler(Exception.class)
  ResponseEntity<Map<String, String>> handle(Exception e) {
    Problem p =
        switch (e) {
          case Problem known -> known;
          case DataIntegrityViolationException ignored ->
              Problem.conflict("Запись уже существует или связана с другим материалом");
          case AccessDeniedException ignored -> new Problem(403, "Недостаточно прав");
          case NoResourceFoundException ignored -> Problem.missing();
          case org.springframework.web.ErrorResponse web ->
              new Problem(web.getStatusCode().value(), "Проверьте параметры запроса");
          case org.springframework.http.converter.HttpMessageNotReadableException ignored ->
              Problem.invalid("Проверьте формат данных");
          case org.springframework.beans.TypeMismatchException ignored ->
              Problem.invalid("Неверный формат параметра");
          default -> {
            log.error("Ошибка обработки запроса", e);
            yield new Problem(500, "Не удалось обработать запрос. Попробуйте позже");
          }
        };
    return ResponseEntity.status(p.status).body(Map.of("message", p.getMessage()));
  }
}
