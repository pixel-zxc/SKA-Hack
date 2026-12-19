package com.cyberlearn.enums;

import com.cyberlearn.dto.request.Editorial.*;

public enum Material {
  courses(CourseForm.class),
  sections(SectionForm.class),
  lessons(LessonForm.class),
  tests(TestForm.class),
  questions(QuestionForm.class);
  public final Class<?> form;

  Material(Class<?> form) {
    this.form = form;
  }
}
