package com.cyberlearn.validation;

import com.cyberlearn.exception.Problem;

public record Paging(int page, int size) {
  public Paging {
    if (page < 0 || page > 1000000 || size < 1 || size > 100)
      throw Problem.invalid("Некорректный диапазон страниц");
  }

  public int offset() {
    return page * size;
  }
}
