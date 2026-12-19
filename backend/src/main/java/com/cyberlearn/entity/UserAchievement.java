package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_achievements")
public class UserAchievement {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long achievementId;
  public java.time.Instant awarded;
}
