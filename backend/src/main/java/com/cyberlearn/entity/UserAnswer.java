package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_answers")
public class UserAnswer {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long attemptId;
  public Long questionId;
  public String selected;
  public boolean correct;
  public int earned;
  public java.time.Instant answered;
}
