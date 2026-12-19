package com.cyberlearn.config;

import com.cyberlearn.repository.Users;
import com.cyberlearn.service.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.demo", havingValue = "true")
public class DemoData implements ApplicationRunner {
  private final Users users;
  private final Environment env;
  private final AuthService auth;
  private final ProgressService progress;

  public DemoData(Users users, Environment env, AuthService auth, ProgressService progress) {
    this.users = users;
    this.env = env;
    this.auth = auth;
    this.progress = progress;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    for (String role : new String[] {"USER", "TEACHER", "ADMIN"}) {
      String prefix = "DEMO_" + role;
      String email = env.getRequiredProperty(prefix + "_EMAIL");
      String name =
          switch (role) {
            case "USER" -> "Алексей";
            case "TEACHER" -> "Анна";
            default -> "Ирина";
          };
      if (users.findByEmail(email).isEmpty()) {
        var u = auth.create(name, email, env.getRequiredProperty(prefix + "_PASSWORD"), role);
        if (role.equals("USER")) {
          progress.lesson(u.id, 1, true);
          progress.lesson(u.id, 2, true);
          progress.lesson(u.id, 3, false);
        }
      }
    }
  }
}
