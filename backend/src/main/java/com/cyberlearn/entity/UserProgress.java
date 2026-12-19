package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_progress")
public class UserProgress {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long lessonId;
  public java.time.Instant completed;
}
