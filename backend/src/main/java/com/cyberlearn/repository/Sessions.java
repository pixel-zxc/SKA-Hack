package com.cyberlearn.repository;

import com.cyberlearn.entity.RefreshToken;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;

public interface Sessions extends JpaRepository<RefreshToken, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  RefreshToken findByDigest(String digest);

  boolean existsByFamilyAndUserIdAndRevokedFalseAndExpiresAfter(
      UUID family, long userId, Instant now);

  @Modifying
  @Query("update RefreshToken t set t.revoked=true where t.family=:family")
  void revoke(UUID family);

  void deleteByExpiresBefore(Instant limit);
}
