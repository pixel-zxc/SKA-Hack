package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "test_questions")
public class TestQuestion {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long testId;
  public Long questionId;
  public int position;
}
